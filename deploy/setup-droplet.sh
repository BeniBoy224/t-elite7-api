#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu DigitalOcean Droplet for the T-Elite7 API.
# Run as root on the Droplet:
#
#   curl -fsSL https://raw.githubusercontent.com/BeniBoy224/t-elite7-api/main/deploy/setup-droplet.sh -o setup-droplet.sh
#   sudo DB=local bash setup-droplet.sh
#
# Settings (all optional, as environment variables):
#   DB=local       install PostgreSQL on this Droplet (default)
#   DB=managed     use DigitalOcean Managed PostgreSQL; fill in DB_* in the .env afterwards
#   VOLUME_PATH    where the Volume is mounted (found automatically if there is one /mnt/volume_*)
#   DOMAIN         e.g. api.elite7group.com: installs Caddy for HTTPS with a free certificate.
#                  Point the domain's DNS A record at the Droplet first.
#
# Safe to run again: it keeps an existing .env, database password and deploy key.
set -euo pipefail

DB="${DB:-local}"
DOMAIN="${DOMAIN:-}"
APP_DIR=/srv/elite7-api
SERVICE=elite7-api
DEPLOY_USER=deploy

[ "$(id -u)" = 0 ] || { echo "Run this as root (sudo)." >&2; exit 1; }
case "$DB" in local|managed) ;; *) echo "DB must be local or managed" >&2; exit 1 ;; esac

if [ -z "${VOLUME_PATH:-}" ]; then
  mapfile -t vols < <(ls -1d /mnt/volume_* 2>/dev/null || true)
  if [ "${#vols[@]}" -eq 1 ]; then
    VOLUME_PATH="${vols[0]}"
  else
    echo "Could not find the Volume. Run again with VOLUME_PATH=/mnt/your_volume" >&2
    exit 1
  fi
fi
mountpoint -q "$VOLUME_PATH" || { echo "$VOLUME_PATH is not a mounted volume" >&2; exit 1; }
UPLOADS="$VOLUME_PATH/elite7-uploads"

echo "==> Installing packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -yq ca-certificates curl gnupg openssl ufw
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 24 ]; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -yq nodejs
fi
echo "    Node $(node -v)"

echo "==> Deploy user and folders"
id "$DEPLOY_USER" >/dev/null 2>&1 || useradd --create-home --shell /bin/bash "$DEPLOY_USER"
install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" -m 755 "$APP_DIR" "$APP_DIR/releases" "$APP_DIR/incoming"
install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" -m 700 "$APP_DIR/shared"
install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" -m 750 "$UPLOADS"

# Key that GitHub Actions uses to log in as the deploy user
HOME_DIR="$(getent passwd "$DEPLOY_USER" | cut -d: -f6)"
install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" -m 700 "$HOME_DIR/.ssh"
KEY="$HOME_DIR/.ssh/github_actions"
NEW_KEY=0
if [ ! -f "$KEY" ]; then
  ssh-keygen -q -t ed25519 -N '' -C 'github-actions-deploy' -f "$KEY"
  NEW_KEY=1
fi
touch "$HOME_DIR/.ssh/authorized_keys"
grep -qF "$(cut -d' ' -f2 "$KEY.pub")" "$HOME_DIR/.ssh/authorized_keys" || cat "$KEY.pub" >> "$HOME_DIR/.ssh/authorized_keys"
chown -R "$DEPLOY_USER:$DEPLOY_USER" "$HOME_DIR/.ssh"
chmod 600 "$HOME_DIR/.ssh/authorized_keys" "$KEY"

# The deploy user may restart the API and read its log, nothing else
cat > /etc/sudoers.d/elite7-deploy <<EOF
$DEPLOY_USER ALL=(root) NOPASSWD: /usr/bin/systemctl restart $SERVICE, /usr/bin/journalctl -u $SERVICE *
EOF
chmod 440 /etc/sudoers.d/elite7-deploy
visudo -cf /etc/sudoers.d/elite7-deploy >/dev/null

DB_PASSWORD="change-me"
if [ "$DB" = local ]; then
  echo "==> PostgreSQL on this Droplet"
  apt-get install -yq postgresql
  systemctl enable --now postgresql
  if [ "$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='elite7'")" != 1 ]; then
    DB_PASSWORD="$(openssl rand -hex 24)"
    sudo -u postgres psql -qc "CREATE USER elite7 WITH PASSWORD '$DB_PASSWORD';"
  fi
  if [ "$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='elite7'")" != 1 ]; then
    sudo -u postgres psql -qc "CREATE DATABASE elite7 OWNER elite7;"
  fi
fi

ENV_FILE="$APP_DIR/shared/.env"
if [ -f "$ENV_FILE" ]; then
  echo "==> Keeping existing $ENV_FILE"
else
  echo "==> Writing $ENV_FILE"
  if [ -n "$DOMAIN" ]; then HOST=127.0.0.1; APP_URL="https://$DOMAIN"; PROXIES=127.0.0.1
  else HOST=0.0.0.0; APP_URL="http://$(curl -fsS http://169.254.169.254/metadata/v1/interfaces/public/0/ipv4/address 2>/dev/null || hostname -I | cut -d' ' -f1):3333"; PROXIES=
  fi
  if [ "$DB" = local ]; then DB_HOST=127.0.0.1; DB_PORT=5432; DB_SSL=false
  else DB_HOST=your-cluster.db.ondigitalocean.com; DB_PORT=25060; DB_SSL=true
  fi
  cat > "$ENV_FILE" <<EOF
TZ=UTC
PORT=3333
HOST=$HOST
NODE_ENV=production
LOG_LEVEL=info
APP_KEY=$(openssl rand -hex 32)
APP_URL=$APP_URL
SESSION_DRIVER=memory

DB_HOST=$DB_HOST
DB_PORT=$DB_PORT
DB_USER=elite7
DB_PASSWORD=$DB_PASSWORD
DB_DATABASE=elite7
DB_SSL=$DB_SSL
# For Managed PostgreSQL: download the CA certificate from the database page and set its path
DB_SSL_CA=

LIMITER_STORE=database
TOKEN_EXPIRES_IN=12 hours
CORS_ORIGIN=
TRUSTED_PROXIES=$PROXIES

# Pictures and signatures live on the Volume, so they survive deploys and Droplet rebuilds
UPLOADS_PATH=$UPLOADS
EOF
  chown "$DEPLOY_USER:$DEPLOY_USER" "$ENV_FILE"
  chmod 600 "$ENV_FILE"
fi

echo "==> systemd service"
cat > "/etc/systemd/system/$SERVICE.service" <<EOF
[Unit]
Description=T-Elite7 API
After=network-online.target postgresql.service
Wants=network-online.target

[Service]
User=$DEPLOY_USER
Group=$DEPLOY_USER
WorkingDirectory=$APP_DIR/current
ExecStart=/usr/bin/node bin/server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable "$SERVICE" >/dev/null 2>&1
[ -e "$APP_DIR/current" ] && systemctl restart "$SERVICE" || true

if [ -n "$DOMAIN" ]; then
  echo "==> Caddy (HTTPS) for $DOMAIN"
  if ! command -v caddy >/dev/null; then
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
    apt-get update -q && apt-get install -yq caddy
  fi
  cat > /etc/caddy/Caddyfile <<EOF
$DOMAIN {
	request_body {
		max_size 30MB
	}
	reverse_proxy 127.0.0.1:3333
}
EOF
  systemctl reload caddy || systemctl restart caddy
fi

echo "==> Firewall"
ufw allow OpenSSH >/dev/null
if [ -n "$DOMAIN" ]; then ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
else ufw allow 3333/tcp >/dev/null
fi
ufw --force enable >/dev/null

PUBLIC_IP="$(curl -fsS http://169.254.169.254/metadata/v1/interfaces/public/0/ipv4/address 2>/dev/null || hostname -I | cut -d' ' -f1)"
echo
echo "================= Done. Add these GitHub secrets ================="
echo "Repo t-elite7-api > Settings > Secrets and variables > Actions > New repository secret"
echo
echo "DROPLET_HOST:"
echo "$PUBLIC_IP"
echo
echo "DROPLET_KNOWN_HOSTS:"
ssh-keyscan -t ed25519 localhost 2>/dev/null | sed "s/^localhost/$PUBLIC_IP/"
echo
if [ "$NEW_KEY" = 1 ]; then
  echo "DROPLET_SSH_KEY (copy everything including the BEGIN and END lines):"
  cat "$KEY"
else
  echo "DROPLET_SSH_KEY: unchanged. To show it again: sudo cat $KEY"
fi
echo "=================================================================="
[ "$DB" = managed ] && echo "Now edit $ENV_FILE and fill in the DB_* settings from the Managed PostgreSQL page."
echo "Uploads folder: $UPLOADS"
