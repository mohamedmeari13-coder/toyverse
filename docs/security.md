# Security

What protects the shop, its customers and its money, and what the merchant must do.

## Payments

* Customers pay on the payment company's own hosted page (PayPlus, Cardcom, Tranzila, Grow).
  Card numbers never reach this server or its database, so the shop stays out of most PCI scope.
* A payment counts only from a signed message (PayPlus) or from the server asking the payment
  company directly (Cardcom, Tranzila, Grow), and only when amount, currency and order reference
  match. A redirect back from the payment page proves nothing by itself.
* Provider keys live only in the API's environment (`deploy/.env` or `.env.local`), never in the
  storefront's code: the browser bundle contains no key. Refunds write their row before asking the
  provider, so a lost answer never refunds twice.
* `PAYMENT_ENV=test` until the "Before taking real orders" checklist in deployment.md is done. The
  development test page ("sandbox") refuses to run in production unless explicitly allowed.

## Accounts and staff

* Passwords: scrypt with a random salt; staff passwords need 10+ characters with letters and a digit.
* Staff sign-in locks for 15 minutes after 6 wrong passwords; two-step sign-in with an authenticator
  app (TOTP) is available to every staff member and should be on for the owner and managers.
* Sensitive admin actions (refunds, gift cards, staff and roles, tax settings, data export) ask for
  the password again. Roles limit each staff member to what they need; only an owner can make an owner.
* Every admin change is written to the audit log (Admin > Audit): who, what, when, from where.
* Customer and staff sessions are separate httpOnly cookies (Secure in production; SameSite=Lax
  for customers, Strict for staff) holding a random token that the database keeps only as a hash;
  signing out or a password reset ends them everywhere.

## The web application

* Every changing API request needs the `x-toyverse` header and an Origin of the shop itself
  (cross-site request forgery protection), plus rate limits per visitor on sign-in, sign-up,
  checkout, tracking, reviews, uploads, search and more (Redis-backed when Redis is configured).
* Input is validated on the server with zod schemas; prices, stock, discounts, delivery fees and
  totals are always computed on the server, never taken from the browser.
* Content-Security-Policy with a per-request nonce and `strict-dynamic`, no inline scripts; plus
  HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy and COOP headers.
* Uploads: images are re-encoded with sharp; GLB files are parsed and checked (size, structure)
  before they are stored; nothing uploaded is ever served as HTML.
* The database is reachable only inside the Docker network; the API runs as a non-root user.
* Production start refuses unsafe settings: a short `APP_SECRET`, the development database, a
  non-https address, the test payment page.

## Personal data (Israeli Privacy Protection Law, Amendment 13)

* The shop collects only what an order needs (name, phone, address for delivery, optional email).
  Marketing messages need the customer's own opt-in at checkout or in their account.
* Visit counting is cookie-free: only daily totals are kept (no IP address, no visitor id), and it
  can be turned off in Admin > Settings > Visit counts. No third-party trackers are loaded.
* Backups contain customer data: keep `BACKUP_PASSPHRASE` set, copy backups only to storage you
  control, and keep 14 days, not forever.
* Staff can export customers only with the export permission, and every export is in the audit log.

## The merchant's part

1. Strong, unique passwords for the server, the domain registrar, Cloudflare, the payment company
   and the admin; two-step sign-in on all of them.
2. Keep the server updated (`unattended-upgrades` on Ubuntu) and the shop updated (deployment.md).
3. Never send keys by email or chat; type them into `deploy/.env` on the server.
4. Remove staff who leave (Admin > Team > turn off), and review the audit log now and then.
5. Restore a backup once in a while, to know it works.

Report a security problem privately to the shop's technical contact, not in a public issue.
