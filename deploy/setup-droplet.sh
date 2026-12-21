#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu DigitalOcean Droplet as the T-Elite7 API web server.
# Run as root on the Droplet:
#
#   curl -fsSL https://raw.githubusercontent.com/BeniBoy224/t-elite7-api/main/deploy/setup-droplet.sh -o setup-droplet.sh
#   sudo bash setup-droplet.sh
#
# What it sets up:
#   - Node.js 24, a "deploy" user for GitHub Actions, the elite7-api systemd service
#   - nginx in front of the API, with a free Let's Encrypt HTTPS certificate for DOMAIN
#   - firewall: only SSH, HTTP and HTTPS open
#   - a 2 GB swap file if there is none (1 GB Droplets run out of memory installing packages),
#     and working DNS (1.1.1.1 / 8.8.8.8) if the Droplet can't look up names
#   - /srv/elite7-api/shared/.env with the database settings, uploads on the Volume
#
# Settings (all optional, as environment variables):
#   DOMAIN         the API's address (default t-elite7-api.bltlabs.co.uk). Its DNS A record must
#                  point at the Droplet. DOMAIN= (empty) serves plain HTTP on the Droplet's IP.
#   EMAIL          for Let's Encrypt expiry notices
#   DB=managed     DigitalOcean Managed PostgreSQL (default). Asks for the connection details
#                  unless DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME are given, and for the
#                  CA certificate unless DB_CA_FILE points at it.
#   DB=local       install PostgreSQL on this Droplet instead
#   VOLUME_PATH    where the Volume is mounted (found automatically if there is one /mnt/volume_*)
#
# Safe to run again: it keeps an existing .env and deploy key.
set -euo pipefail

# Keep a log, and say exactly where it stopped if anything fails
exec > >(tee -a /var/log/elite7-setup.log) 2>&1
trap 'echo "!! Setup stopped at line $LINENO: $BASH_COMMAND (full log: /var/log/elite7-setup.log)" >&2' ERR

DB="${DB:-managed}"
DOMAIN="${DOMAIN-t-elite7-api.bltlabs.co.uk}"
EMAIL="${EMAIL:-}"
APP_DIR=/srv/elite7-api
SERVICE=elite7-api
DEPLOY_USER=deploy
API_PORT=3333

[ "$(id -u)" = 0 ] || { echo "Run this as root (sudo)." >&2; exit 1; }
case "$DB" in local|managed) ;; *) echo "DB must be managed or local" >&2; exit 1 ;; esac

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
ENV_FILE="$APP_DIR/shared/.env"
CA_FILE="$APP_DIR/shared/ca-certificate.crt"

ask() { # ask VAR "Question" [default] [secret]
  local var="$1" q="$2" def="${3:-}" secret="${4:-}" val
  [ -n "${!var:-}" ] && return
  [ -t 0 ] || { echo "Set $var (no terminal to ask on)" >&2; exit 1; }
  if [ -n "$secret" ]; then read -rsp "$q: " val; echo; else read -rp "$q${def:+ [$def]}: " val; fi
  printf -v "$var" '%s' "${val:-$def}"
}

# Ask everything up front so the rest runs unattended
if [ "$DB" = managed ] && [ ! -f "$ENV_FILE" ]; then
  echo "Managed PostgreSQL details (DigitalOcean > Databases > your cluster > Connection details):"
  ask DB_HOST "Host"
  ask DB_PORT "Port" 25060
  ask DB_USER "User" doadmin
  ask DB_PASSWORD "Password" "" secret
  ask DB_NAME "Database" defaultdb
  if [ -z "${DB_CA_FILE:-}" ] && [ ! -f "$CA_FILE" ]; then
    [ -t 0 ] || { echo "Set DB_CA_FILE to the CA certificate file" >&2; exit 1; }
    echo "Paste the CA certificate (Connection details > Download CA certificate, open it in Notepad),"
    echo "including the BEGIN and END lines, then press Enter and Ctrl-D:"
    CA_TEXT="$(cat)"
  fi
fi

echo "==> Checking DNS"
if ! getent hosts deb.nodesource.com >/dev/null; then
  echo "    Can't look up names, pointing DNS at 1.1.1.1 and 8.8.8.8"
  mkdir -p /etc/systemd/resolved.conf.d
  printf '[Resolve]\nDNS=1.1.1.1 8.8.8.8\nFallbackDNS=1.0.0.1 8.8.4.4\n' > /etc/systemd/resolved.conf.d/elite7-dns.conf
  systemctl restart systemd-resolved || true
  sleep 2
  getent hosts deb.nodesource.com >/dev/null || { echo "DNS still not working, check the Droplet's network" >&2; exit 1; }
fi

# A 1 GB Droplet can run out of memory during npm ci; add 2 GB of swap once
if [ "$(swapon --show --noheadings | wc -l)" -eq 0 ]; then
  echo "==> Adding a 2 GB swap file"
  rm -f /swapfile
  fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  sysctl -q vm.swappiness=10
  echo 'vm.swappiness=10' > /etc/sysctl.d/99-elite7-swap.conf
fi

echo "==> Installing packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -yq ca-certificates curl gnupg openssl ufw nginx postgresql-client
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

if [ "$DB" = local ]; then
  echo "==> PostgreSQL on this Droplet"
  apt-get install -yq postgresql
  systemctl enable --now postgresql
  DB_HOST=127.0.0.1; DB_PORT=5432; DB_USER=elite7; DB_NAME=elite7; DB_SSL=false
  if [ "$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='elite7'")" != 1 ]; then
    DB_PASSWORD="$(openssl rand -hex 24)"
    sudo -u postgres psql -qc "CREATE USER elite7 WITH PASSWORD '$DB_PASSWORD';"
  fi
  if [ "$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='elite7'")" != 1 ]; then
    sudo -u postgres psql -qc "CREATE DATABASE elite7 OWNER elite7;"
  fi
  DB_PASSWORD="${DB_PASSWORD:-change-me}"
  SSL_CA_PATH=
else
  DB_SSL=true
  SSL_CA_PATH="$CA_FILE"
  if [ -n "${DB_CA_FILE:-}" ]; then
    cp "$DB_CA_FILE" "$CA_FILE"
  elif [ -n "${CA_TEXT:-}" ]; then
    printf '%s\n' "$CA_TEXT" > "$CA_FILE"
  fi
  if [ -f "$CA_FILE" ]; then
    chown "$DEPLOY_USER:$DEPLOY_USER" "$CA_FILE"
    chmod 644 "$CA_FILE"
  fi
fi

if [ -f "$ENV_FILE" ]; then
  echo "==> Keeping existing $ENV_FILE"
else
  echo "==> Writing $ENV_FILE"
  if [ -n "$DOMAIN" ]; then APP_URL="https://$DOMAIN"; else APP_URL="http://$(hostname -I | cut -d' ' -f1)"; fi
  cat > "$ENV_FILE" <<EOF
TZ=UTC
PORT=$API_PORT
# Only nginx talks to the API directly
HOST=127.0.0.1
NODE_ENV=production
LOG_LEVEL=info
APP_KEY=$(openssl rand -hex 32)
APP_URL=$APP_URL
SESSION_DRIVER=memory

DB_HOST=$DB_HOST
DB_PORT=$DB_PORT
DB_USER=$DB_USER
DB_PASSWORD=$DB_PASSWORD
DB_DATABASE=$DB_NAME
DB_SSL=$DB_SSL
DB_SSL_CA=$SSL_CA_PATH

LIMITER_STORE=database
TOKEN_EXPIRES_IN=12 hours
CORS_ORIGIN=
# nginx on this machine passes on the real client IP
TRUSTED_PROXIES=127.0.0.1

# Pictures and signatures live on the Volume, so they survive deploys and Droplet rebuilds
UPLOADS_PATH=$UPLOADS
EOF
  chown "$DEPLOY_USER:$DEPLOY_USER" "$ENV_FILE"
  chmod 600 "$ENV_FILE"
fi

if [ "$DB" = managed ]; then
  echo "==> Checking the database connection"
  db_get() { grep -E "^$1=" "$ENV_FILE" | cut -d= -f2-; }
  if PGPASSWORD="$(db_get DB_PASSWORD)" PGSSLMODE=verify-full PGSSLROOTCERT="$(db_get DB_SSL_CA)" PGCONNECT_TIMEOUT=10 \
      psql -h "$(db_get DB_HOST)" -p "$(db_get DB_PORT)" -U "$(db_get DB_USER)" -d "$(db_get DB_DATABASE)" -tAc 'select 1' >/dev/null; then
    echo "    Connected"
  else
    echo "!! Could not connect to the database. Check the settings in $ENV_FILE, the CA certificate,"
    echo "!! and that this Droplet is in the database's Trusted sources. Setup carries on."
  fi
fi

echo "==> systemd service"
cat > "/etc/systemd/system/$SERVICE.service" <<EOF
[Unit]
Description=T-Elite7 API
After=network-online.target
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
if [ -e "$APP_DIR/current" ]; then systemctl restart "$SERVICE"; fi

echo "==> nginx"
cat > /etc/nginx/sites-available/elite7-api <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN:-_};

    # Pictures and bulk uploads; the API itself limits each picture to 5 MB
    client_max_body_size 30m;
    server_tokens off;

    location / {
        proxy_pass http://127.0.0.1:$API_PORT;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
    }
}
EOF
ln -sfn /etc/nginx/sites-available/elite7-api /etc/nginx/sites-enabled/elite7-api
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable nginx >/dev/null 2>&1
systemctl reload nginx || systemctl restart nginx

echo "==> Firewall"
ufw allow OpenSSH >/dev/null
ufw allow 'Nginx Full' >/dev/null
ufw --force enable >/dev/null

if [ -n "$DOMAIN" ]; then
  echo "==> HTTPS certificate for $DOMAIN"
  if [ -n "$EMAIL" ]; then contact=(-m "$EMAIL"); else contact=(--register-unsafely-without-email); fi
  # Never stops the setup: everything else works over HTTP until the certificate is sorted
  if apt-get install -yq certbot python3-certbot-nginx && certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --redirect "${contact[@]}"; then
    echo "    HTTPS is on and renews by itself"
  else
    echo "!! Could not get a certificate. Check that $DOMAIN points at this Droplet"
    echo "!! (in Cloudflare set it to DNS only, grey cloud, while doing this), then run:"
    echo "!!   sudo certbot --nginx -d $DOMAIN --redirect"
  fi
fi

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
if [ -n "$DOMAIN" ]; then echo "API address for the apps: https://$DOMAIN"; else echo "API address for the apps: http://$PUBLIC_IP"; fi
echo "Uploads folder: $UPLOADS"
