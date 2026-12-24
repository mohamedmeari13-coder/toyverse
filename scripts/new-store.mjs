// npm run new-store -- <slug> <domain>
// Adds another shop to a server that already runs deploy/docker-compose.yml. Each shop gets its
// own database on the same PostgreSQL server, its own API and storefront containers, its own
// uploads and backups, its own secret and its own domain. It writes, in deploy/stores/:
//   <slug>.env           the shop's settings (secrets: never commit it; fill in its providers)
//   <slug>.compose.yml   its containers, added to the main file with -f
//   <slug>.caddy         its domain, picked up by deploy/Caddyfile
// and prints the commands that create its database and start it. --out <dir> writes elsewhere.
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const outIdx = args.indexOf("--out");
const out = outIdx >= 0 ? resolve(args[outIdx + 1]) : join(root, "deploy/stores");
const [slug, domainIn] = args.filter((a, i) => !a.startsWith("--") && i !== outIdx + 1);

if (!slug || !domainIn || !/^[a-z][a-z0-9-]{1,30}$/.test(slug)) {
  console.error("Usage: npm run new-store -- <slug> <domain>\n  slug: lower-case letters, digits and -, e.g. haifa-toys\n  domain: e.g. haifa-toys.co.il");
  process.exit(1);
}
const domain = domainIn.replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) {
  console.error(`"${domainIn}" does not look like a domain.`);
  process.exit(1);
}
const db = `toyverse_${slug.replace(/-/g, "_")}`;
const files = { env: join(out, `${slug}.env`), compose: join(out, `${slug}.compose.yml`), caddy: join(out, `${slug}.caddy`) };
for (const f of Object.values(files)) {
  if (existsSync(f)) {
    console.error(`${f} already exists: this shop was added before. Edit its files instead.`);
    process.exit(1);
  }
}
mkdirSync(out, { recursive: true });
// Each shop has its own Redis database number (rate limits, job queues): 0 is the main shop.
const redisDb = readdirSync(out).filter((f) => f.endsWith(".compose.yml")).length + 1;
if (redisDb > 15) {
  console.error("This server already runs 16 shops on one Redis (its limit). Give the next shops a Redis of their own.");
  process.exit(1);
}

// The shop's settings: the main template with this shop's values and a fresh secret filled in.
const template = readFileSync(join(root, "deploy/env.example"), "utf8");
const env = template
  .replace(/^# Settings for deploy\/docker-compose\.yml\..*$/m, `# Settings for the shop "${slug}" (written by npm run new-store). Never commit this file.`)
  .replace(/^STORE_DOMAIN=.*$/m, `STORE_DOMAIN=${domain}`)
  .replace(/^STORE_DB=.*$/m, `STORE_DB=${db}`)
  .replace(/^APP_SECRET=.*$/m, `APP_SECRET=${randomBytes(32).toString("hex")}`)
  .replace(/^BACKUP_PASSPHRASE=.*$/m, `BACKUP_PASSPHRASE=${randomBytes(24).toString("base64url")}`)
  // The database server and its password are shared: they stay in deploy/.env.
  .replace(/^POSTGRES_PASSWORD=.*\n/m, "")
  .replace(/^ACME_EMAIL=.*\n/m, "");
writeFileSync(files.env, env, { mode: 0o600 });

const s = slug;
const compose = `# The shop "${s}" (${domain}), added by npm run new-store. Start it with the main file:
#   docker compose -f deploy/docker-compose.yml -f deploy/stores/${s}.compose.yml --env-file deploy/.env up -d

x-${s}-env: &${s}-env
  NODE_ENV: production
  DATABASE_URL: postgresql://toyverse:\${POSTGRES_PASSWORD}@db:5432/${db}
  REDIS_URL: redis://redis:6379/${redisDb}
  PUBLIC_WEB_URL: https://${domain}
  API_PUBLIC_URL: https://${domain}
  COOKIE_SECURE: "true"
  TRUST_PROXY: "1"

services:
  migrate-${s}:
    image: toyverse-tools
    env_file: stores/${s}.env
    environment: *${s}-env
    working_dir: /app/apps/api
    command: ["npx", "prisma", "migrate", "deploy"]
    depends_on:
      db: { condition: service_healthy }
      migrate: { condition: service_completed_successfully }
    restart: "no"

  api-${s}:
    image: toyverse-api
    restart: unless-stopped
    env_file: stores/${s}.env
    environment: *${s}-env
    volumes:
      - uploads-${s}:/app/.data/uploads
    depends_on:
      db: { condition: service_healthy }
      redis: { condition: service_healthy }
      migrate-${s}: { condition: service_completed_successfully }

  web-${s}:
    image: toyverse-web
    restart: unless-stopped
    environment:
      API_INTERNAL_URL: http://api-${s}:4090
      PUBLIC_WEB_URL: https://${domain}
    depends_on:
      api-${s}: { condition: service_healthy }

  backup-${s}:
    image: toyverse-backup
    restart: unless-stopped
    env_file: stores/${s}.env
    environment:
      DATABASE_URL: postgresql://toyverse:\${POSTGRES_PASSWORD}@db:5432/${db}
      BACKUP_NAME: ${db}
      BACKUP_UPLOADS_DIR: /uploads
    volumes:
      - backups-${s}:/backups
      - uploads-${s}:/uploads:ro
    depends_on:
      db: { condition: service_healthy }

volumes:
  uploads-${s}:
  backups-${s}:
`;
writeFileSync(files.compose, compose);
writeFileSync(files.caddy, `# The shop "${s}", added by npm run new-store.\n${domain} {\n\timport toyverse web-${s}:3090 api-${s}:4090\n}\n\nwww.${domain} {\n\tredir https://${domain}{uri} permanent\n}\n`);

const dc = `docker compose -f deploy/docker-compose.yml -f deploy/stores/${s}.compose.yml --env-file deploy/.env`;
console.log(`Added the shop "${s}" for https://${domain}:
  ${files.env}
  ${files.compose}
  ${files.caddy}

Next, on the server (the main shop already running):
  1. Point ${domain} (and www.${domain}) at this server in DNS.
  2. Fill in its providers in deploy/stores/${s}.env (email, SMS, payments, R2), and keep a copy
     of its BACKUP_PASSPHRASE somewhere safe.
  3. Create its database:
       docker compose -f deploy/docker-compose.yml --env-file deploy/.env exec db createdb -U toyverse ${db}
  4. Start it:
       ${dc} up -d
  5. Prepare it and make the owner's sign-in (written to deploy/secrets/owner-login.txt):
       ${dc} run --rm -v ./secrets:/app/.data -e SEED_OWNER_EMAIL=<owner email> migrate-${s} npm run db:seed -- --no-demo
  6. Reload Caddy so it fetches the HTTPS certificate:
       docker compose -f deploy/docker-compose.yml --env-file deploy/.env exec caddy caddy reload --config /etc/caddy/Caddyfile`);
