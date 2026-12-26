# T-Elite7 API

AdonisJS 7 + PostgreSQL. Node.js 24 or newer is required.

## First time setup (Windows)

1. Install [Node.js 24 LTS](https://nodejs.org) and [PostgreSQL](https://www.postgresql.org/download/windows/).
2. Create a database and a user for the app. In `psql` (or pgAdmin):
   ```sql
   CREATE USER elite7 WITH PASSWORD 'pick-a-long-random-password';
   CREATE DATABASE elite7 OWNER elite7;
   ```
3. In this folder:
   ```powershell
   npm install
   copy .env.example .env
   node ace generate:key
   ```
   Then edit `.env` and set `DB_PASSWORD` (and anything else you need to change).
4. Create the tables:
   ```powershell
   node ace migration:run
   ```
5. Create the first user, in the Owner group (you will be asked for the password):
   ```powershell
   node ace user:create --email=you@yourcompany.com --name="Your Name" --group=Owner
   ```
   Further users can be added from the Users screen in the desktop app.
6. Start it:
   - Development: `npm run dev`
   - Production: `node ace build`, then `cd build`, `npm ci --omit=dev`, copy your `.env` into `build`, and run `node bin/server.js` (for example as a Windows service with NSSM or under PM2).

The API listens on `http://HOST:PORT` from `.env` (port 3333 by default). Point the desktop app's "Server" box at it.

## Deploying to the server

Pushing to `main` tests the API and deploys it to the DigitalOcean Droplet with GitHub Actions. One-time setup and how it works: [deploy/README.md](deploy/README.md).

## App downloads

Anyone with the link can download the apps, so they can be put on a new PC or phone:

- Windows: `https://t-elite7-api.bltlabs.co.uk/download/windows` (`downloads/T-Elite7.exe`)
- Android: `https://t-elite7-api.bltlabs.co.uk/download/android` (`downloads/T-Elite7.apk`)

To publish a new version, replace the file in `downloads/` and merge to `main`. Keep the file names.

The Windows app updates itself: it asks `GET /download/windows/version` (version, size and SHA-256 of `downloads/T-Elite7.exe`, read from the file) and installs the download if the version is higher than its own. So **every new `.exe` needs a higher version** (`src-tauri/tauri.conf.json` in the desktop app repo), or PCs will not pick it up.

Downloads are limited to 30 downloads per 10 minutes per IP.

## Switching features on and off

`config/features.ts` has the switches. `serviceSheet` is off: both apps hide the
service sheet and jobs complete without one. The code, database columns and any
saved sheets stay. To bring it back, set it to `true` and deploy the API. Demo
mode has its own copy in the phone app's `src/demo/server.ts`.

## Running tests

```powershell
# needs a separate database called elite7_test that the elite7 user owns
node ace test
```

## Security features

- **Authentication on every route** apart from signing in, the public `/privacy` and `/support` pages, and the app downloads. Opaque bearer tokens are stored hashed in the database and expire (`TOKEN_EXPIRES_IN`, default 12 hours). Signing out deletes the token.
- **No public sign-up.** Only users with the "Users: Add" permission create accounts.
- **Permissions on every route.** Each section (stock, check in/out, tracker, customers, assets, jobs, maintenance, reports, exports, users, groups, audit log) has its own permissions such as `stock.view`, `stock.edit`, `stock.prices`, `stock.delete`. The full list is in `app/services/permission_service.ts` (also `GET permissions/catalogue`). Users get permissions from their **groups** (a user can be in several; they get everything those groups give) plus **individual settings** that allow or deny one permission for that user. Groups marked *full access* can do everything. Default groups: Owner and Admin (full access), Sales, Engineer and Staff (what the old staff role could do). The API refuses any change that would leave no active user in a full access group, so nobody gets locked out.
- **Passwords** hashed with scrypt. Minimum 12 characters with a letter and a number.
- **Brute force protection:** 5 failed logins for an email from one IP locks that pair out for 15 minutes, plus 20 login attempts per minute per IP.
- **Rate limiting** on everything: 600 requests a minute per IP before the token is checked, 300 a minute per signed-in user, 10 CSV exports a minute per user. Limits are stored in Postgres so they survive restarts.
- **Disabled accounts** are rejected immediately, and disabling a user or resetting their password signs out all of their sessions. Changing your own password signs out your other sessions.
- **Generic login errors** ("Invalid email or password") so accounts cannot be discovered.
- **Validation** of every input with VineJS (lengths, types, number ranges), with query results capped at 200 per page.
- **Image uploads** limited to 5 MB, checked by their actual file contents (JPEG, PNG or WebP only), saved under random names outside any public folder, and only served to signed-in users.
- **CSV injection protection:** cells starting with `=`, `+`, `-`, `@` are escaped so Excel will not run them as formulas.
- **Security headers:** HSTS, `X-Frame-Options: DENY`, `nosniff`, a locked-down Content Security Policy, `Referrer-Policy: no-referrer`, and `Cache-Control: no-store` so data is not cached.
- **CORS** closed by default in production. The desktop app does not need it.
- **Audit log** of sign-ins, failed sign-ins, lockouts, and every change and export, with user and IP (`GET /api/v1/audit-logs`).
- **Row locking** on stock changes, so two people scanning the same item at once cannot lose an update, and stock can never go negative.
- **No internal error details** (SQL, file paths, stack traces) in production responses.
- **Proxy aware:** set `TRUSTED_PROXIES` only if you put a reverse proxy in front, so clients cannot fake their IP to dodge rate limits.

**Use HTTPS** if the API is reached over anything other than a trusted local network. The simplest route is to put it behind a reverse proxy such as Caddy or IIS with a certificate, and point the desktop app at the `https://` address. The app warns at sign in when a remote server is plain HTTP.

## API overview

All routes are under `/api/v1` and return JSON, except the public web pages `/privacy` and `/support` (text in `app/services/privacy_policy.ts` and `support_page.ts`, name and contact email in `public_page.ts`). Send `Authorization: Bearer <token>`.

| Method | Path | Notes |
| --- | --- | --- |
| POST | `auth/login` | `{ email, password }` → `{ data: { user, token, expiresAt } }` |
| GET | `auth/me` | Signed-in user |
| POST | `auth/logout` | Revokes the token |
| PUT | `auth/password` | `{ currentPassword, newPassword, newPasswordConfirmation }` |
| POST | `auth/delete-account` | `{ password }`. Deletes your own account; the last person with full access is refused (409) |
| GET/POST | `users`, PUT/DELETE `users/:id` | users.view / create / edit / delete |
| PUT | `users/:id/permissions` | Set a user's groups and individual settings `{ groupIds, overrides: { "stock.delete": true, "stock.prices": false } }` (users.permissions) |
| GET/POST | `groups`, PUT/DELETE `groups/:id` | Permission groups `{ name, description, allAccess, permissions: [...], userIds? }` |
| GET | `permissions/catalogue` | Every section and permission, for drawing the tick boxes |
| GET | `audit-logs` | audit.view |
| GET | `scan/:code` | Finds a product barcode or unit serial |
| GET/POST | `products` | `?q=&lowStock=true&page=&perPage=` |
| GET | `products/summary` | Totals for the dashboard |
| GET/PUT/DELETE | `products/:id` | Delete needs stock.delete |
| POST | `products/:id/adjust` | Stock take `{ quantity, notes }` |
| POST | `products/:id/order` | Mark as ordered `{ quantity, leadTimeDays? }` |
| POST | `products/:id/receive` | Book in a delivery `{ quantity }` |
| GET | `products/:id/movements` | Stock history |
| POST | `products/:id/images` | Add a picture (multipart field `image`). Up to 20 per product |
| GET/DELETE | `products/:id/images/:imageId` | One picture. `GET products/:id` lists them as `imageIds` |
| GET/POST/DELETE | `products/:id/image` | Older apps: first picture / add / remove first |
| POST | `stock/check-out`, `stock/check-in` | `{ productId \| barcode \| serialNumber, quantity?, personName, customerId?, machineId?, notes? }` |
| GET | `stock/movements` | `?q=person name` |
| GET | `stock/checked-out` | Who has what |
| GET | `reminders/low-stock` | Re-order list with delivery estimates |
| GET/POST | `units` | Tracker list `?q=&status=&customerId=` / add a serial |
| GET/DELETE | `units/:id` | |
| POST | `units/:id/status` | `{ status, personName?, notes? }` |
| POST | `units/:id/assign` | `{ customerId, machineId? }` |
| POST | `units/:id/notes` | Add a note to the timeline |
| GET | `units/serial/:serial/timeline` | Full history by serial number |
| GET/POST | `customers`, GET/PUT/DELETE `customers/:id` | |
| POST | `customers/:id/machines`, PUT/DELETE `customers/:id/machines/:machineId` | |
| GET | `jobs/meta` | Service sheet questions and job types (both apps build the sheet from this) |
| GET/POST | `jobs` | `?q=&status=open\|in_progress\|completed\|active&jobType=&customerId=&userId=` / `{ title, jobType: service\|fix\|new_install, customerId, machineId?, description?, scheduledFor?, visibleFrom?, userIds[] }` |
| GET/PUT/DELETE | `jobs/:id` | Delete (jobs.delete) needs the parts removed first |
| POST | `jobs/:id/parts` | `{ barcode \| serialNumber \| productId, quantity? }`, takes it out of stock |
| DELETE | `jobs/:id/parts/:partId` | Puts the stock back |
| PUT | `jobs/:id/sheet` | `{ answers, signature? (PNG data URL), signedByName?, complete? }` |
| GET | `jobs/:id/signature` | The signature PNG |
| POST | `jobs/:id/complete` | Locks the job. Needs a finished, signed sheet when the service sheet is switched on |
| POST | `jobs/:id/reopen` | Admin only |
| GET/POST | `assets` | Asset register (all customer machines) `?q=&customerId=&status=active\|out_of_service\|retired` / `{ customerId, name, manufacturer?, model?, serialNumber?, assetTag?, location?, installDate?, warrantyExpires?, status?, notes? }` |
| GET/PUT/DELETE | `assets/:id` | GET has the full service history (jobs, people, parts, signed sheets), fitted items and plans. Delete needs assets.delete |
| GET/POST | `maintenance` | Planned maintenance plans `?show=active\|paused\|all&q=&customerId=&machineId=` / `{ machineId, title, jobType?, intervalValue, intervalUnit: day\|week\|month\|year, nextDue, leadDays?, userIds[], description?, isActive? }` |
| GET/PUT/DELETE | `maintenance/:id` | Delete needs maintenance.delete (jobs it made are kept) |
| POST | `maintenance/:id/generate` | Make the next visit's job now |
| POST | `maintenance/run` | Make every job that is due soon now (the API also does this every hour) |
| GET | `maintenance/upcoming?days=90` | Visits coming up, for a forecast |
| GET | `reports/overview?from=&to=` | Everything the Reports screens show |
| GET | `exports/stock.csv`, `exports/low-stock.csv`, `exports/movements.csv?from=&to=`, `exports/units.csv`, `exports/units/:serial/history.csv`, `exports/customers.csv`, `exports/assets.csv`, `exports/maintenance.csv`, `exports/jobs.csv?from=&to=` | |

**Show a job from a date:** a job can have a `visibleFrom` day (`YYYY-MM-DD`, empty = straight away). Until then (midnight UK time) it is hidden everywhere from the people on it: job lists, the job itself, machine history, maintenance and the jobs CSV. The person who created it and anyone with full access always see it, and only they can change the date. Completed jobs are never hidden. The rule is in `app/services/job_visibility.ts`; anything new that lists or sends out jobs must use it.

**Planned maintenance:** while the API is running it checks the plans 15 seconds after it starts and then every hour. For each active plan on an in-service machine, when the next visit is within the plan's lead time (default 14 days) and the plan has no open job, it makes the job (title, type, people and description from the plan, dated for the visit) and moves the plan on by its interval. Visits missed while nothing ran are skipped rather than piled up. `node ace maintenance:run` does the same check by hand.

Prices are sent and received as decimals (e.g. `12.50`) and stored as whole pence.
