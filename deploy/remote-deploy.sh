#!/usr/bin/env bash
# Runs on the Droplet as the deploy user, called by the GitHub Actions workflow
# after it has unpacked a new build into /srv/elite7-api/releases/<release>.
#
# Installs packages, runs database migrations, switches "current" to the new
# release and restarts the API. If the API does not come back up, it switches
# back to the previous release.
set -euo pipefail

RELEASE="${1:?usage: remote-deploy.sh <release-name>}"
APP_DIR="${APP_DIR:-/srv/elite7-api}"
SERVICE="${SERVICE:-elite7-api}"
KEEP_RELEASES="${KEEP_RELEASES:-5}"

DIR="$APP_DIR/releases/$RELEASE"
ENV_FILE="$APP_DIR/shared/.env"

[ -d "$DIR" ] || { echo "Release folder $DIR not found" >&2; exit 1; }
[ -f "$ENV_FILE" ] || { echo "$ENV_FILE is missing, run deploy/setup-droplet.sh first" >&2; exit 1; }

rm -f "$APP_DIR/incoming/$RELEASE.tgz"
ln -sfn "$ENV_FILE" "$DIR/.env"

cd "$DIR"
echo "==> Installing packages"
npm ci --omit=dev --no-audit --no-fund

echo "==> Running database migrations"
node ace migration:run --force

PREVIOUS="$(readlink -f "$APP_DIR/current" 2>/dev/null || true)"

echo "==> Switching to $RELEASE"
ln -sfn "$DIR" "$APP_DIR/current.new"
mv -T "$APP_DIR/current.new" "$APP_DIR/current"
sudo /usr/bin/systemctl restart "$SERVICE"

# The health route needs a token, so 401 also means "up and answering".
PORT="$(grep -E '^PORT=' "$ENV_FILE" | cut -d= -f2 | tr -d '[:space:]"')"
PORT="${PORT:-3333}"
echo "==> Waiting for the API on port $PORT"
for _ in $(seq 1 30); do
  code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/api/v1/health" || true)"
  if [ "$code" = "200" ] || [ "$code" = "401" ]; then
    echo "==> API is up ($RELEASE)"
    # Keep the newest few releases for rolling back by hand
    ls -1dt "$APP_DIR"/releases/*/ | tail -n +"$((KEEP_RELEASES + 1))" | xargs -r rm -rf
    exit 0
  fi
  sleep 2
done

echo "!! The API did not start. Recent log:" >&2
sudo /usr/bin/journalctl -u "$SERVICE" -n 40 --no-pager >&2 || true
if [ -n "$PREVIOUS" ] && [ -d "$PREVIOUS" ] && [ "$PREVIOUS" != "$DIR" ]; then
  echo "!! Rolling back to $(basename "$PREVIOUS")" >&2
  ln -sfn "$PREVIOUS" "$APP_DIR/current.new"
  mv -T "$APP_DIR/current.new" "$APP_DIR/current"
  sudo /usr/bin/systemctl restart "$SERVICE"
fi
exit 1
