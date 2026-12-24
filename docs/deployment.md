# Putting a shop online

One shop runs on one small server (a VPS) with Docker. More shops can share that server, each with
its own database, secret, uploads, backups and domain (see "More shops on one server").

> Status: written and checked on a Windows computer without Docker. Checked: the Compose files
> parse, the bundled API (`apps/api/dist/server.js`) starts and serves the shop, the standalone
> storefront server starts with the same file layout as the `web` image and serves its pages and
> files, and the backup encryption round-trips and detects tampering. Not yet run here: building
> the images, `pg_dump`/`pg_restore`, Caddy. The CI workflow (`.github/workflows/ci.yml`) builds
> the images on Linux. Do the first install on a staging domain and go through "Before taking real orders".

## What you need

* A VPS with 2 vCPU, 4 GB RAM and 40 GB disk (Ubuntu 24.04 LTS or Debian 12). Building the
  storefront image needs about 3 GB of memory; on a 2 GB server add swap or build elsewhere.
* Docker Engine 24+ with the Compose plugin.
* A domain whose DNS you control. Ports 80 and 443 open to the internet.
* Optional: Cloudflare in front (notes below), an R2 or S3 bucket for pictures and 3D files, an
  SMTP account for emails, Twilio for SMS, a WhatsApp Business number, and a merchant account at
  one Israeli payment company (PayPlus, Cardcom, Tranzila or Grow).

## First install

```sh
git clone <your copy of the repository> toyverse && cd toyverse
cp deploy/env.example deploy/.env
nano deploy/.env        # STORE_DOMAIN, ACME_EMAIL, and three secrets:
openssl rand -hex 32    # once each for POSTGRES_PASSWORD, APP_SECRET, BACKUP_PASSPHRASE
```

Point the domain's A (and AAAA) record at the server, then:

```sh
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build
```

This builds four images (tools, api, web, backup), starts PostgreSQL and Redis, applies the
database migrations (the `migrate` service runs and exits), then starts the API, the storefront,
the nightly backup and Caddy, which fetches the HTTPS certificate by itself.

Prepare the shop (roles, settings, the 8 categories, delivery zones, information pages) and make
the owner's admin sign-in. The password is written to `deploy/secrets/owner-login.txt`, never shown:

```sh
docker compose -f deploy/docker-compose.yml --env-file deploy/.env run --rm \
  -v ./secrets:/app/.data -e SEED_OWNER_EMAIL=owner@your-shop.co.il \
  migrate npm run db:seed -- --no-demo
cat deploy/secrets/owner-login.txt    # sign in at https://<domain>/admin, change it, then:
rm deploy/secrets/owner-login.txt
```

Without `--no-demo` the seed adds the demonstration catalogue and a month of demo orders: right for
a staging copy, wrong for a real shop. The admin's welcome wizard then walks through the shop's
details, look and checkout choices. In Admin > My account, turn on two-step sign-in.

More staff: Admin > Team, or `… run --rm -v ./secrets:/app/.data migrate npm run staff -- add <email> manager`.
A forgotten password: `… npm run staff -- reset <email>`.

## Updating

```sh
git pull
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build
```

The `migrate` service applies new migrations before the new API starts. A backup is made every
night; make one by hand before a large update (below).

## Before taking real orders

1. Place a test order for each way of paying that is switched on (Admin > Settings > Checkout),
   with `PAYMENT_ENV=test` and the payment company's test terminal. Check the order in Admin >
   Orders, the email or SMS the customer got, and a refund from the order page.
2. Admin > System must show no warning, the payment company as connected, and the message channels
   you expect. The test payment page ("sandbox") is never offered in production.
3. Switch to `PAYMENT_ENV=live` with the live keys, restart the API
   (`… up -d api`), and place one real order with a real card, then refund it.
4. Restore last night's backup into a spare database once (below), so you know it works.

## Backups

The `backup` service runs `pg_dump` every 24 hours into the `backups` volume, plus an archive of the
uploads folder when pictures are stored on the server. With `BACKUP_PASSPHRASE` set the files are
encrypted (AES-256-GCM); keep the passphrase outside the server, since without it nothing can be
restored. The newest `BACKUP_KEEP` (default 14) are kept.

A backup that stays on the same server is lost with the server: copy them away every day, e.g.
with rclone to an R2 bucket (one line in the server's crontab):

```sh
15 4 * * * docker run --rm -v toyverse_backups:/backups:ro -v /root/.config/rclone:/config/rclone rclone/rclone copy /backups r2:toyverse-backups
```

A backup by hand, and a restore (stop the API first; `--yes` confirms):

```sh
docker compose -f deploy/docker-compose.yml --env-file deploy/.env run --rm backup node scripts/backup.mjs
docker compose -f deploy/docker-compose.yml --env-file deploy/.env stop api web
docker compose -f deploy/docker-compose.yml --env-file deploy/.env run --rm backup \
  node scripts/restore.mjs /backups/toyverse-20270101-020000Z.dump.enc --yes
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d
```

Uploads archives (`….uploads.tar.gz.enc`) restore the same way into the uploads volume (the
backup service mounts it read-only, so mount it writable for that one run:
`run --rm -v toyverse_uploads:/uploads backup node scripts/restore.mjs <file> --yes`).
Without Docker, `npm run backup` and `npm run restore -- <file>` do the same with the PostgreSQL 17
client tools installed (or `PG_DUMP` / `PG_RESTORE` pointing at them).

## More shops on one server

```sh
npm run new-store -- haifa-toys haifa-toys.co.il
```

writes `deploy/stores/haifa-toys.env` (with its own secret and backup passphrase),
`haifa-toys.compose.yml` (its API, storefront, migrations and backups) and `haifa-toys.caddy`
(its domain), then prints the five commands that create its database, start it, prepare it and
reload Caddy. The shops share PostgreSQL (one database each), Redis (one database number each, up
to 15 extra shops) and Caddy; the images are built once and used by all of them. Each shop's
branding, catalogue and staff are its own, in its own database.

## Pictures and 3D files on R2 (or S3)

With `STORAGE_DRIVER=s3`, uploads go to the bucket instead of the server's disk:

* Create two buckets: a public one (`S3_BUCKET`, pictures and GLB models) and a private one
  (`S3_PRIVATE_BUCKET`, import sheets and invoices). R2's endpoint is
  `https://<account id>.r2.cloudflarestorage.com`, region `auto`.
* Give the public bucket a custom domain (e.g. `media.your-shop.co.il`) and set `MEDIA_PUBLIC_URL`
  to it; the storefront's security policy allows that origin.
* Add a CORS rule on the public bucket allowing `GET` from `https://<your domain>`: the 3D viewer
  downloads GLB files with `fetch`, which needs it.
* An API token limited to these two buckets (Object Read & Write), never an account-wide key.

## Cloudflare in front (optional)

* DNS: create the record as "DNS only" (grey cloud) first, start the shop so Caddy gets its
  certificate, then switch it to "Proxied". Renewals work through Cloudflare afterwards.
* SSL/TLS mode: **Full (strict)**. Never "Flexible" (it would send customers' data unencrypted
  between Cloudflare and the server).
* The visitor's real address: in `deploy/Caddyfile`, replace `trusted_proxies static private_ranges`
  with Cloudflare's ranges (https://www.cloudflare.com/ips/) and add `client_ip_headers
  CF-Connecting-IP`. Otherwise every visitor looks like Cloudflare to the sign-in and order limits.
* Caching: a Cache Rule "eligible for cache" for `/_next/static/*`, `/three/*`, `/models/*` and
  `/library/*`; everything else follows the shop's own headers. Never cache `/api/*`, `/admin*`,
  `/*/cart`, `/*/checkout*` or `/*/account*` (they already send `no-store` or private headers).
* Leave Rocket Loader off (it breaks the storefront's scripts). Brotli, HTTP/3 and Early Hints can
  stay on. "Bot Fight Mode" can block payment companies' callbacks: if you turn it on, add a WAF
  skip rule for `/api/v1/payments/*/callback`.
* A WAF rate-limit rule on `/api/v1/auth/*` and `/api/v1/admin/auth/*` adds to the shop's own limits.

## Speed checks

`npm run measure -- --url https://<domain>` measures LCP, CLS and INP on the main pages as a
throttled phone and as a desktop, and the 3D frame rate, and writes `web-vitals.json`. The shop
also records real visitors' numbers (Admin > Reports > Page speed). Targets: LCP under 2.5 s,
CLS under 0.1, INP under 200 ms.
