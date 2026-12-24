# TOYVERSE images, built from the repository folder:
#   docker build -f deploy/Dockerfile --target api    -t toyverse-api .
#   docker build -f deploy/Dockerfile --target web    -t toyverse-web .
#   docker build -f deploy/Dockerfile --target build  -t toyverse-tools .   (migrations, seed, staff)
#   docker build -f deploy/Dockerfile --target backup -t toyverse-backup .
# deploy/docker-compose.yml builds and runs them together.

# ── 1. Every dependency, for building ──────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY packages/toys3d/package.json packages/toys3d/
COPY scripts/postinstall.mjs scripts/
# The database client is generated in the next stage, once the schema is there.
RUN SKIP_PRISMA_GENERATE=1 npm ci --no-audit --no-fund

# ── 2. Build: database client, 3D toy models, API bundle, storefront ─────────────────────────
FROM deps AS build
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_OUTPUT=standalone
# The toy models are generated from code (packages/toys3d); the posters (apps/web/public/library)
# are rendered on a computer with Chrome (npm run posters) and come with the repository.
RUN npm run db:generate \
 && npm run models \
 && npm run build --workspace @toyverse/api \
 && npm run build --workspace @toyverse/web

# ── 3. API: the bundled server and only the packages it needs at run time ─────────────────────
FROM node:22-bookworm-slim AS api
WORKDIR /app
ENV NODE_ENV=production PORT=4090 TOYVERSE_ROOT=/app LOCAL_STORAGE_DIR=/app/.data/uploads
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY packages/toys3d/package.json packages/toys3d/
RUN npm ci --omit=dev --no-audit --no-fund --ignore-scripts --workspace @toyverse/api \
 && npm cache clean --force
COPY --from=build /app/apps/api/dist apps/api/dist
RUN mkdir -p /app/.data/uploads && chown -R node:node /app/.data
USER node
EXPOSE 4090
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD node -e "fetch('http://127.0.0.1:4090/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/api/dist/server.js"]

# ── 4. Storefront and admin: Next.js standalone server ────────────────────────────────────────
FROM node:22-bookworm-slim AS web
WORKDIR /app
ENV NODE_ENV=production PORT=3090 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static apps/web/.next/static
COPY --from=build --chown=node:node /app/apps/web/public apps/web/public
USER node
EXPOSE 3090
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD node -e "fetch('http://127.0.0.1:3090/robots.txt').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/web/server.js"]

# ── 5. Backups: Node and the PostgreSQL 17 client tools (pg_dump, pg_restore) ────────────────
FROM node:22-bookworm-slim AS backup
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates postgresql-common gnupg \
 && /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y \
 && apt-get install -y --no-install-recommends postgresql-client-17 \
 && apt-get purge -y gnupg && apt-get autoremove -y && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json ./
COPY scripts/backup.mjs scripts/restore.mjs scripts/backup-crypto.mjs scripts/
ENV TOYVERSE_ROOT=/app BACKUP_DIR=/backups
CMD ["node", "scripts/backup.mjs", "--every", "24h"]
