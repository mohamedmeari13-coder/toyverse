# TOYVERSE

An online toy store for small and medium local toy shops, with an animated 3D toy world on top of a
fast, ordinary shop. Arabic, Hebrew (right to left) and English; prices in shekels with VAT; cash on
delivery, pickup at the shop, WhatsApp orders and Israeli card payment companies.

* **Storefront** (`/ar`, `/he`, `/en`): a 3D toy town on the home page, a 3D world per category,
  a 3D toy viewer (turn, zoom, take apart, see it in your room), a gift finder with an animated gift
  opening, and a physics play area. Every shopping action (search, filters, cart, checkout, account,
  order tracking) works without 3D, and devices that cannot run it get pictures.
* **Admin** (`/admin`): dashboard, orders, customers, toys and their versions, stock with barcodes,
  categories, sets, reviews, coupons, gift cards, delivery zones and pickup, pages, homepage blocks,
  look (8 themes or own colours), 3D on/off per part, gift-finder rules, reports, Excel import and
  export, staff and roles, audit log.
* **59 original 3D toys**, modelled in code (`packages/toys3d`): no third-party or copied models.

## Start on your computer

Needs Node.js 22.12 or newer. Nothing else: the development database (PGlite) runs inside Node.

```sh
npm install
npm run models     # builds the 3D toy files (about 10 seconds)
npm run dev        # database, API on http://localhost:4090, shop on http://localhost:3090
```

The first `npm run dev` fills the shop with a demonstration catalogue and a month of demo orders.
The admin sign-in for this local copy is written to `.data/owner-login.txt` (never shown on screen).
The test payment page stands in for a payment company during development; no money moves.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | The shop for development (database, API, storefront) |
| `npm run build` / `npm start` | Production build, and running it without Docker (needs `DATABASE_URL`) |
| `npm test` | Unit and API tests (Vitest, own in-memory database) |
| `npm run test:e2e` | Browser tests (Playwright with the installed Chrome) against a throwaway shop: shopping, admin, accessibility (axe), phone layout, no-WebGL, 3D scenes and physics |
| `npm run measure -- --url <shop>` | Core Web Vitals (LCP, CLS, INP) as a phone and a desktop, and 3D frame rate → `web-vitals.json` |
| `npm run check` | Type checks, lint and unit tests |
| `npm run models` / `npm run posters` | Rebuild the 3D toy files / their pictures (pictures need Chrome) |
| `npm run staff -- add <email> manager` | Staff sign-ins from the command line (password written to `.data/`) |
| `npm run backup` / `npm run restore -- <file>` | Database (and uploads) backup, encrypted with `BACKUP_PASSPHRASE` |
| `npm run new-store -- <slug> <domain>` | Another shop on the same server (own database, secret, domain) |

## Documents

* [docs/architecture.md](docs/architecture.md): how it is built (apps, data model, 3D engine, quality levels)
* [docs/assets.md](docs/assets.md): the 3D toy library, toy by toy
* [docs/merchant-guide.md](docs/merchant-guide.md): running the shop from the admin
* [docs/deployment.md](docs/deployment.md): putting a shop online with Docker and Caddy, backups, more shops, Cloudflare, R2
* [docs/security.md](docs/security.md): what protects payments, accounts and personal data
* [docs/testing.md](docs/testing.md): the tests and the latest measurements

## Settings

`.env.example` lists the settings for running on a computer (copy to `.env.local`);
`deploy/env.example` those for a server (copy to `deploy/.env`). Neither real file is ever committed.
Payment, email, SMS and WhatsApp providers are optional: one without keys is simply not offered.
