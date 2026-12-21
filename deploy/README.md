# Deploying the API to the DigitalOcean Droplet

Every push (or merged pull request) to `main` runs `.github/workflows/deploy.yml`:

1. **Test**: type check and the full test suite against a throwaway PostgreSQL. If anything fails, nothing is deployed.
2. **Deploy**: builds the API, copies it to the Droplet over SSH into `/srv/elite7-api/releases/<date>-<commit>`, installs packages, runs database migrations, points `/srv/elite7-api/current` at the new release and restarts the `elite7-api` service. If the API does not come back up within a minute, it switches back to the previous release.

You can also deploy by hand: GitHub > **Actions** > **Deploy API** > **Run workflow**.

## Layout on the Droplet

| Path | What |
| --- | --- |
| `/srv/elite7-api/current` | The running release (a link to one of `releases/`) |
| `/srv/elite7-api/releases/` | The last 5 releases |
| `/srv/elite7-api/shared/.env` | Settings and secrets. Never in git, kept between deploys |
| `/mnt/volume_.../elite7-uploads` | Product pictures and signatures, on the Volume (`UPLOADS_PATH`) |

## One-time setup

### 1. Prepare the Droplet

Log in to the Droplet as root (DigitalOcean console or `ssh root@<droplet-ip>`) and run:

```bash
curl -fsSL https://raw.githubusercontent.com/BeniBoy224/t-elite7-api/main/deploy/setup-droplet.sh -o setup-droplet.sh
sudo DB=local bash setup-droplet.sh
```

Options, put in front of `bash`:

- `DB=local` installs PostgreSQL on the Droplet (a random password goes into `.env`).
  `DB=managed` skips that; afterwards edit `/srv/elite7-api/shared/.env` and fill in `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE` from the database's page in DigitalOcean, download its CA certificate to e.g. `/srv/elite7-api/shared/ca-certificate.crt` and set `DB_SSL_CA` to that path. Add the Droplet to the database's trusted sources.
- `VOLUME_PATH=/mnt/volume_lon1_01` if the Volume isn't found by itself.
- `DOMAIN=api.elite7group.com` sets up HTTPS (Caddy, free certificate). Point the domain's DNS A record at the Droplet first. Without it, the API is plain HTTP on port 3333.

The script creates a `deploy` user that may only restart the API, the folders above, the `.env`, the systemd service and the firewall, and prints three values at the end.

### 2. Add the GitHub secrets

GitHub > `t-elite7-api` > **Settings** > **Secrets and variables** > **Actions** > **New repository secret**, using the values the script printed:

| Secret | Value |
| --- | --- |
| `DROPLET_HOST` | The Droplet's IP address (or domain) |
| `DROPLET_SSH_KEY` | The private key, including the `-----BEGIN` and `-----END` lines |
| `DROPLET_KNOWN_HOSTS` | The host key line, so GitHub can be sure it is talking to your Droplet |

Optional: `DROPLET_USER` if you log in as someone other than `deploy`.

### 3. First deploy

Run the workflow (Actions > Deploy API > Run workflow) or merge to `main`. Then create the first user on the Droplet:

```bash
sudo -iu deploy
cd /srv/elite7-api/current
node ace user:create --email=you@yourcompany.com --name="Your Name" --group=Owner
```

Point the desktop and mobile apps' Server box at `https://<domain>` (or `http://<droplet-ip>:3333`).

## Handy commands on the Droplet

```bash
sudo systemctl status elite7-api           # running?
sudo journalctl -u elite7-api -f           # live log
cat /srv/elite7-api/current/REVISION       # which commit is live
```

Rolling back by hand: `sudo -iu deploy`, then `ln -sfn /srv/elite7-api/releases/<older> /srv/elite7-api/current && sudo systemctl restart elite7-api`. Database migrations are not undone by this.
