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

Before you start:

- Point the DNS A record of `t-elite7-api.bltlabs.co.uk` at the Droplet's IP, so the HTTPS certificate can be issued.
- In DigitalOcean > Databases > your cluster > **Settings** > **Trusted sources**, add the Droplet.
- Optional: on the cluster's **Users & Databases** tab, add a database `elite7` and a user for the app. Otherwise use `defaultdb` and `doadmin`.

Log in to the Droplet as root (DigitalOcean console or `ssh root@<droplet-ip>`) and run:

```bash
curl -fsSL https://raw.githubusercontent.com/BeniBoy224/t-elite7-api/main/deploy/setup-droplet.sh -o setup-droplet.sh
sudo bash setup-droplet.sh
```

It asks for the Managed PostgreSQL host, port, user, password and database (from the cluster's **Connection details**), then for the CA certificate: click **Download CA certificate**, open the file in Notepad and paste it in, then press Enter and Ctrl-D. It checks it can connect.

Then it sets up, with no more questions:

- **nginx** as the web server in front of the API, with a free **Let's Encrypt HTTPS certificate** for `t-elite7-api.bltlabs.co.uk` that renews by itself. Plain HTTP redirects to HTTPS. The API only listens on 127.0.0.1, so everything goes through nginx.
- **Node.js 24**, the `elite7-api` systemd service (starts on boot, restarts if it crashes).
- A `deploy` user for GitHub Actions that may only restart the API.
- The **firewall**: only SSH, HTTP and HTTPS are open.
- `/srv/elite7-api/shared/.env` with a new APP_KEY, the database settings and `UPLOADS_PATH` on the Volume.

Options, put in front of `bash`: `DOMAIN=other.example.com` for another address (`DOMAIN=` for plain HTTP on the IP), `EMAIL=you@example.com` for certificate expiry emails, `VOLUME_PATH=/mnt/volume_lon1_01` if the Volume isn't found by itself, `DB=local` to run PostgreSQL on the Droplet instead.

### 2. Add the GitHub secrets

GitHub > `t-elite7-api` > **Settings** > **Secrets and variables** > **Actions** > **New repository secret**, using the values the script printed:

| Secret | Value |
| --- | --- |
| `DROPLET_HOST` | The Droplet's IP address (or domain) |
| `DROPLET_SSH_KEY` | The private key, including the `-----BEGIN` and `-----END` lines |
| `DROPLET_KNOWN_HOSTS` | The host key line, so GitHub can be sure it is talking to your Droplet |

Optional: `DROPLET_SSH_PORT` if SSH runs on a port other than 22, and `DROPLET_USER` if you log in as someone other than `deploy`.

Use the Droplet's **IP address** for `DROPLET_HOST`, not a Cloudflare-proxied name: Cloudflare's proxy doesn't pass SSH. If SSH runs on another port, the `DROPLET_KNOWN_HOSTS` line must be written as `[IP]:PORT ssh-ed25519 ...`.

### 3. First deploy

Run the workflow (Actions > Deploy API > Run workflow) or merge to `main`. Then create the first user on the Droplet:

```bash
sudo -iu deploy
cd /srv/elite7-api/current
node ace user:create --email=you@yourcompany.com --name="Your Name" --group=Owner
```

Point the desktop and mobile apps' Server box at `https://t-elite7-api.bltlabs.co.uk`.

## Handy commands on the Droplet

```bash
sudo systemctl status elite7-api           # running?
sudo journalctl -u elite7-api -f           # live log
cat /srv/elite7-api/current/REVISION       # which commit is live
```

Rolling back by hand: `sudo -iu deploy`, then `ln -sfn /srv/elite7-api/releases/<older> /srv/elite7-api/current && sudo systemctl restart elite7-api`. Database migrations are not undone by this.
