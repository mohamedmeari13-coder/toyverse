# TOYVERSE — architecture

TOYVERSE is an online toy store for small and medium local toy shops. Each shop runs its own copy
(its own database, settings, photos and domain) on an inexpensive VPS. The store opens as plain,
fast HTML; the 3D toy world starts afterwards, only on devices that can run it, and every shopping
action (search, filters, cart, checkout, account, tracking) works without it.

## Repository

```
packages/shared    Code used everywhere: languages and text direction, shekel money and VAT,
                   cart and discount maths, gift-finder scoring, validators, permissions,
                   store settings, theme presets, phone numbers, categories.
packages/toys3d    The original 3D toy library: 59 procedural toy models (geometry, PBR
                   materials, animation clips, colour variants, exploded-view parts), the
                   motion maths (springs, pendulums, Bezier/Catmull-Rom splines, noise,
                   ballistic arcs, two-bone IK) and the GLB exporter. Runs in the browser
                   and in Node.
apps/api           Express 5 REST API + Prisma 7 + PostgreSQL. Optional Redis (rate limits,
                   cache, BullMQ jobs); without it everything runs in-process.
apps/web           Next.js 16 storefront (/ar, /he, /en) and the merchant admin (/admin),
                   React Three Fiber 3D engine, Tailwind CSS 4, GSAP ScrollTrigger, Motion,
                   Zustand.
scripts/           Local database (PGlite), dev runner, GLB model builder, poster renderer,
                   backup/restore, new-store generator, speed measurement.
deploy/            Dockerfile, docker-compose.yml (Postgres, Redis, API, web, backups, Caddy),
                   Caddyfile, Cloudflare notes.
e2e/               Playwright browser tests (installed Chrome).
docs/              This file, the asset plan, the merchant guide, deployment, security,
                   testing and performance reports.
```

## Request flow

```
Browser ──► Caddy (TLS, compression, static cache) ──► Next.js web (port 3090)
                                                         │  /api/v1/*, /media/* rewritten
                                                         ▼
                                                      Express API (port 4090) ──► PostgreSQL
                                                         │                      └► Redis (optional)
                                                         └► local disk or S3/R2 (photos, GLB models)
```

The browser only ever talks to the store's own origin, so session cookies stay first-party and
the API address is never exposed. Server components call the API directly (API_INTERNAL_URL).

## Data model (main tables)

| Area | Tables |
|---|---|
| Catalogue | Category, Collection, Product, ProductVariant, ProductImage, ProductModel (GLB + settings), Bundle, BundleItem, Review |
| Stock | StockMovement (every change, with reason and actor), variant `stock` / `reserved` |
| Customers | User, Customer, Session, Address, WishlistItem |
| Shopping | Cart, CartItem, Order, OrderItem, OrderEvent, Payment, Coupon, CouponRedemption, GiftCard, GiftCardTransaction |
| Delivery | DeliveryZone (cities, fee, free-over threshold, days), pickup and cash-on-delivery in settings |
| Content | HomeSection (order, on/off, texts), Page, Setting (typed JSON: store, theme, checkout, experiences, gift finder rules…) |
| Staff | Role, RolePermission, staff users with authenticator-app sign-in, AuditLog |
| System | Outbox (emails/WhatsApp), IdempotencyKey, Counter (order numbers), PageView (cookie-free analytics), ErrorLog |

Money is stored as integers in agorot. Prices shown include VAT (18%, editable).

## Shopping rules that are enforced on the server

* **Prices are always recomputed** from the database at checkout; the cart sent by the browser
  only carries ids and quantities.
* **Stock is protected by conditional updates** inside one transaction
  (`UPDATE … SET stock = stock - n WHERE id = … AND stock - reserved >= n`); two shoppers cannot
  buy the last item twice. Unpaid online orders hold stock for a set time and release it.
* **Coupons and gift cards** are checked and redeemed in the same transaction as the order.
* **Payment results** are accepted only from signed provider messages (webhook signature check) or
  a server-to-server status query; the browser's return page is never trusted.
* **Idempotency keys** on checkout stop double orders from double clicks or retries.

## 3D engine (apps/web/src/three)

| Component | Job |
|---|---|
| `DeviceCapabilityDetector` | WebGL 2, GPU name, cores, memory, touch, screen, reduced motion, data saver → starting quality profile |
| `PerformanceManager` | Watches real frame times; steps the profile down (or once up); adaptive pixel ratio |
| `AssetManager` | One GLTFLoader with Meshopt, Draco and KTX2 decoders; caches models; progressive loading; disposal |
| `MaterialManager` | Shared PBR materials (soft plastic, glossy plastic, wood, plush, rubber, metal, clay) per theme palette |
| `ToyScene` | The canvas: render-on-demand when idle, pauses when hidden or off-screen, context-loss recovery, static poster fallback |
| `ToyModel` | Builds a toy from the library (or loads a GLB) at the detail the profile allows |
| `InteractiveToy` | Hover, click, touch and drag behaviour with spring responses |
| `CinematicCamera` | Scroll-driven camera along Catmull-Rom spline paths (GSAP ScrollTrigger) with pointer parallax |
| `PhysicsWorld` | Rapier world, loaded only for the play area |
| `ParticleEngine` | GPU particles (smoke, confetti, stars, bubbles) in one draw call per system |
| `AnimationController` | Clips from the library plus procedural motion (breathing, bobbing, wheels, rotors) |

Quality profiles:

| Profile | For | Pixel ratio | Shadows | Post-processing | Particles | Model detail |
|---|---|---|---|---|---|---|
| Ultra | strong desktop GPUs | up to 2 | soft 2048 px | bloom + SMAA | 100% | high |
| High | normal desktops / laptops | up to 1.5 | soft 1024 px | bloom | 70% | high |
| Medium | modern phones | up to 1.25 | contact shadows only | none | 40% | medium |
| Low | weak phones, old hardware | 1 | none | none | 15% | low |
| Off | no WebGL 2, reduced motion, data saver, merchant switched 3D off | — | — | — | — | static images |

## Multi-store model

One code base, one deployment per shop: each shop has its own database (a separate database on
the same PostgreSQL server is fine), its own `.env`, upload folder or bucket, and domain.
`npm run new-store -- <slug> <domain>` writes the env file and Caddy block for another shop.
Branding (theme preset, logo, colours, fonts, homepage sections, which 3D experiences are on) lives
in the database and is changed in the admin without rebuilding.

## Local development

* `npm run dev` starts PGlite (PostgreSQL in WebAssembly, port 5520), applies migrations, seeds a
  demo shop on first run, and starts the API (4090) and the web app (3090).
* Tests use their own in-memory database (port 5530).
