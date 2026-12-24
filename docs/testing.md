# Tests and measurements

## What is tested

| Command | What | Where |
|---|---|---|
| `npm test` | Shared rules (money and VAT, cart and discount maths, phone numbers, gift-finder scoring, permissions, settings), the 3D toy library (every toy builds, sizes, variants, clips, exploded parts, GLB export) and the API end to end against a real PostgreSQL (in-memory PGlite): catalogue, search in three languages, gift finder, cart, checkout with each way of paying, stock held and given back, two shoppers and one last toy, one order per Idempotency-Key, coupons, gift cards, tracking, orders and refunds, imports and exports, staff roles and re-asking the password, security (requests from other sites, security headers, unknown fields refused, accounts and password reset, signed payment messages applied once, rate limits) | `packages/*/src/*.test.ts`, `apps/api/test/` |
| `npm run test:e2e` | Real browsers (installed Chrome) against a throwaway shop built for production: see below | `e2e/` |
| `npm run measure` | Core Web Vitals and 3D frame rate on a running shop | `scripts/measure.mjs` |
| `npm run typecheck`, `npm run lint` | TypeScript and ESLint over every workspace | |

### Browser tests (Playwright)

`npm run test:e2e` builds the storefront into `apps/web/.next-e2e`, starts a fresh in-memory
database (port 5540) with the demo shop, the API on 4095 and the storefront on 3095, and runs:

* **desktop** – shopping: every language with the right direction, categories and toy pages
  (with structured data), search with and without results, a not-found page; guest checkout with
  pickup and paying at the shop; a coupon and a card payment through the test payment page; order
  tracking by number and phone. Admin: sign-in, a refused wrong password, moving an order along
  (the customer message switched off), creating a coupon, saving a toy, opening every admin screen
  without errors.
* **accessibility** – axe-core (WCAG 2.2 A and AA rules) on 14 storefront pages in the three
  languages, the cart and checkout with a toy in it, the admin sign-in and 8 admin screens.
* **phone** (Pixel 7) – no page scrolls sideways, the menu, the cart drawer, tap targets of at
  least 24 px on the toy page.
* **no-webgl** – Chrome with WebGL switched off: no 3D canvas anywhere, pictures instead, the
  play area explains itself, and a whole order still goes through.
* **3d** – the 3D scenes with Chrome's software renderer: the toy town draws and moves and stops
  when paused, the toy viewer zooms and turns when dragged, the play area throws balls and builds a
  tower with physics running, and choosing "Off (pictures)" removes the 3D.

One browser runs at a time by default (`E2E_WORKERS=3` for more): each 3D page needs a lot of
memory, and on a computer that also runs other dev servers several at once ran out of memory.

## Latest results

Measured on 2026-12-24 on a Windows 11 desktop (NVIDIA GTX 1650), against the production build of
the demo shop served locally (`npm run serve:test`), so without real network distance: real
visitors on a hosted shop add their connection's latency. Field numbers from real visitors appear in
Admin > Reports > Page speed.

**Core Web Vitals** (`npm run measure -- --url http://localhost:3095`, median of 3 loads; phone =
Pixel 7 screen with throttled 4G and a 4× slower CPU):

| Page | Phone LCP | Phone CLS | Phone INP | Desktop LCP | Desktop CLS | Desktop INP | Transferred |
|---|---|---|---|---|---|---|---|
| Home (/he) | 1328 ms | 0.001 | 160 ms | 224 ms | 0.002 | 40 ms | 1475 KB |
| Category | 1208 ms | 0.009 | 112 ms | 184 ms | 0.006 | 32 ms | 1232 KB |
| Toy page | 1200 ms | 0.071 | 104 ms | 196 ms | 0.007 | 32 ms | 1004 KB |
| Search | 1152 ms | 0.048 | 96 ms | 196 ms | 0.026 | 32 ms | 657 KB |
| All toys (/ar) | 1264 ms | 0.062 | 120 ms | 220 ms | 0.053 | 32 ms | 700 KB |
| Gift finder | 1052 ms | 0.002 | 64 ms | 156 ms | 0.009 | 32 ms | 811 KB |
| Cart | 1012 ms | 0.001 | 56 ms | 144 ms | 0.002 | 16 ms | 494 KB |

All 14 within the targets (LCP < 2500 ms, CLS < 0.1, INP < 200 ms). The first measurement found
three pages over target, now fixed: the home page moved when the 3D city started (CLS 0.63 on the
phone: the first screen now has the same size with and without 3D), and the cart appeared only after
the page (phone LCP 3.4 s, CLS 0.28: the cart is now read on the server and sent with the page).
The transfer sizes include the 3D engine and models, which load after the page is shown.

**3D frame rate**, headless Chrome on the GTX 1650 (Direct3D 11), quality on automatic:
home toy town 131 frames/s; play area 132 idle, 131 with 8 balls thrown, 132 while a block tower
falls. The balls fly, bounce and come to rest (the picture stops changing about 6 s later).
With Chrome's software renderer (no graphics card) the shop chooses pictures by itself.

**Browser tests**: 43 of 43 passed (desktop 31, of them 17 accessibility scans; phone 4;
no-WebGL 4; 3D 4) in about 3 minutes plus the build. Along the way they found and led to fixes for:
a search with no results crashing the page; text below the WCAG contrast minimum (the "in stock"
line, category tile counts, the selected order filter, hidden homepage blocks); the 3D frame
labelled as an image while holding buttons; the cart summary list markup and an unnamed picture link.
