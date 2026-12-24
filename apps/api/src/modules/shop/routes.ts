import { Router } from "express";
import { z } from "zod";
import { addressSchema, AGE_BANDS, emailSchema, INTEREST_KEYS, OCCASION_KEYS, phoneSchema, pickText, PUBLIC_SETTING_KEYS, resolveTheme, SKILL_KEYS, type LocalizedText, type ThemeKey } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { badRequest, notFound } from "../../lib/errors";
import { ok, route, slugParams } from "../../lib/http";
import { ensureGuestToken } from "../../lib/sessions";
import { getSetting } from "../../lib/settings";
import { bumpMetric, METRICS, type Metric } from "../analytics/service";
import { findCart, ownerOf } from "../cart/service";
import { listingQuery, findProducts, suggest } from "../catalog/listing";
import { loadCards } from "../catalog/serialize";
import { bundles, categories, categoryBySlug, home, productDetail } from "../catalog/service";
import { giftCardBalance, placeOrder, quote } from "../checkout/service";
import { withIdempotency } from "../../lib/idempotency";
import { findGifts } from "../giftfinder/service";
import { findTrackable, orderView, trackingKey } from "../orders/service";
import { startPayment } from "../payments/service";

/** Public storefront endpoints: catalogue, gift finder, wishlist, reviews, checkout, tracking. */
export function shopRoutes(svc: Services) {
  const r = Router();

  route(r, svc, { method: "get", path: "/api/v1/settings/public", summary: "Store name, theme, 3D experiences and SEO", tags: ["Store"] }, async () => {
    const entries = await Promise.all(PUBLIC_SETTING_KEYS.map(async (k) => [k, await getSetting(svc.db, k)] as const));
    const s = Object.fromEntries(entries) as Record<string, unknown>;
    const theme = s.theme as { preset: ThemeKey; primary: string; accent: string; background: string; ink: string; logoMediaId: string };
    const checkout = await getSetting(svc.db, "checkout");
    const logo = theme.logoMediaId ? await svc.db.media.findUnique({ where: { id: theme.logoMediaId } }) : null;
    return {
      ...s,
      resolvedTheme: resolveTheme(theme.preset, { primary: theme.primary || undefined, accent: theme.accent || undefined, background: theme.background || undefined, ink: theme.ink || undefined }),
      logoUrl: logo ? svc.storage.publicUrl(logo.storageKey) : null,
      checkout: { delivery: checkout.delivery, pickup: checkout.pickup, cashOnDelivery: checkout.cashOnDelivery, whatsappOrdering: checkout.whatsappOrdering, returnDays: checkout.returnDays, giftWrap: checkout.giftWrap },
    };
  });

  route(r, svc, { method: "get", path: "/api/v1/home", summary: "The homepage sections with their products", tags: ["Catalogue"] }, async ({ req }) => home(svc, req.ctx.locale));
  route(r, svc, { method: "get", path: "/api/v1/categories", summary: "Categories with product counts", tags: ["Catalogue"] }, async ({ req }) => categories(svc, req.ctx.locale));
  route(r, svc, { method: "get", path: "/api/v1/categories/:slug", summary: "One category", tags: ["Catalogue"], params: slugParams }, async ({ req, params }) => categoryBySlug(svc, params.slug, req.ctx.locale));
  route(r, svc, { method: "get", path: "/api/v1/products", summary: "List, filter, sort and search products", tags: ["Catalogue"], limit: "search", query: listingQuery }, async ({ req, query }) => {
    if (query.q) void bumpMetric(svc, "search");
    return findProducts(svc, query, req.ctx.locale);
  });
  route(r, svc, { method: "get", path: "/api/v1/products/:slug", summary: "One product with variants, media, 3D model, reviews and related toys", tags: ["Catalogue"], params: slugParams }, async ({ req, params }) => {
    const p = await productDetail(svc, params.slug, req.ctx.locale);
    void bumpMetric(svc, "product_view", p.id);
    return p;
  });
  route(r, svc, { method: "get", path: "/api/v1/search/suggest", summary: "Autocomplete while typing", tags: ["Catalogue"], limit: "search", query: z.object({ q: z.string().max(100).default("") }) }, async ({ req, query }) => suggest(svc, query.q, req.ctx.locale));
  route(r, svc, { method: "get", path: "/api/v1/bundles", summary: "Sets sold together", tags: ["Catalogue"] }, async ({ req }) => bundles(svc, req.ctx.locale));
  route(r, svc, { method: "post", path: "/api/v1/products/by-ids", summary: "Cards for a list of products (recently viewed, comparisons)", tags: ["Catalogue"], body: z.object({ ids: z.array(z.string().max(64)).max(40) }) }, async ({ req, body }) => loadCards(svc, body.ids, req.ctx.locale));

  route(
    r,
    svc,
    {
      method: "post",
      path: "/api/v1/gift-finder",
      summary: "Gift suggestions for a child's age, budget and interests",
      tags: ["Gift finder"],
      limit: "giftFinder",
      body: z.object({
        age: z.enum(AGE_BANDS.map((b) => b.key) as [string, ...string[]]).optional(),
        budgetMinMinor: z.number().int().min(0).optional(),
        budgetMaxMinor: z.number().int().min(0).optional(),
        interests: z.array(z.enum(INTEREST_KEYS as [string, ...string[]])).max(14).optional(),
        skills: z.array(z.enum(SKILL_KEYS as [string, ...string[]])).max(11).optional(),
        setting: z.enum(["indoor", "outdoor", "any"]).optional(),
        occasion: z.enum(OCCASION_KEYS as [string, ...string[]]).optional(),
        category: z.string().max(80).optional(),
      }),
    },
    async ({ req, body }) => findGifts(svc, { ...body, categoryId: body.category } as never, req.ctx.locale),
  );

  // ── Wishlist ──
  const wishOwner = (req: Parameters<typeof ownerOf>[0]) => (req.ctx.customer ? { customerId: req.ctx.customer.customerId } : req.ctx.guestToken ? { guestToken: req.ctx.guestToken } : null);
  route(r, svc, { method: "get", path: "/api/v1/wishlist", summary: "Saved toys", tags: ["Wishlist"] }, async ({ req }) => {
    const owner = wishOwner(req);
    if (!owner) return { products: [] };
    const items = await svc.db.wishlistItem.findMany({ where: owner, orderBy: { createdAt: "desc" }, take: 100 });
    return { products: await loadCards(svc, items.map((i) => i.productId), req.ctx.locale) };
  });
  route(r, svc, { method: "post", path: "/api/v1/wishlist", summary: "Save a toy", tags: ["Wishlist"], limit: "cart", body: z.object({ productId: z.string().max(64) }) }, async ({ req, res, body }) => {
    if (!req.ctx.customer) ensureGuestToken(svc, req, res);
    const p = await svc.db.product.findUnique({ where: { id: body.productId }, select: { status: true } });
    if (!p || p.status !== "ACTIVE") throw notFound("product_not_found", "This toy is not available");
    if (req.ctx.customer) await svc.db.wishlistItem.upsert({ where: { customerId_productId: { customerId: req.ctx.customer.customerId, productId: body.productId } }, create: { customerId: req.ctx.customer.customerId, productId: body.productId }, update: {} });
    else await svc.db.wishlistItem.upsert({ where: { guestToken_productId: { guestToken: req.ctx.guestToken!, productId: body.productId } }, create: { guestToken: req.ctx.guestToken!, productId: body.productId }, update: {} });
    return ok;
  });
  route(r, svc, { method: "delete", path: "/api/v1/wishlist/:id", summary: "Remove a saved toy (by product id)", tags: ["Wishlist"], params: z.object({ id: z.string().max(64) }) }, async ({ req, params }) => {
    const owner = wishOwner(req);
    if (owner) await svc.db.wishlistItem.deleteMany({ where: { ...owner, productId: params.id } });
    return ok;
  });

  // ── Reviews ── (published after staff approve them)
  route(
    r,
    svc,
    {
      method: "post",
      path: "/api/v1/products/:slug/reviews",
      summary: "Write a review",
      tags: ["Reviews"],
      limit: "review",
      params: slugParams,
      body: z.object({ name: z.string().trim().min(2).max(60), rating: z.number().int().min(1).max(5), title: z.string().trim().max(120).optional(), body: z.string().trim().max(2000).optional() }),
      status: 201,
    },
    async ({ req, params, body }) => {
      const p = await svc.db.product.findUnique({ where: { slug: params.slug }, select: { id: true, status: true } });
      if (!p || p.status !== "ACTIVE") throw notFound("product_not_found", "This toy is not available");
      const customerId = req.ctx.customer?.customerId ?? null;
      const verified = customerId ? (await svc.db.orderItem.count({ where: { productId: p.id, order: { customerId, status: { in: ["COMPLETED", "CONFIRMED", "PREPARING", "OUT_FOR_DELIVERY", "READY_FOR_PICKUP"] } } } })) > 0 : false;
      await svc.db.review.create({ data: { productId: p.id, customerId, name: body.name, rating: body.rating, title: body.title, body: body.body, locale: req.ctx.locale, verified } });
      return { ok: true, pending: true };
    },
  );

  // ── Delivery and pickup ──
  route(r, svc, { method: "get", path: "/api/v1/delivery", summary: "Where the shop delivers and where to pick up", tags: ["Checkout"] }, async ({ req }) => {
    const [zones, pickups] = await Promise.all([
      svc.db.deliveryZone.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
      svc.db.pickupLocation.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    ]);
    const l = req.ctx.locale;
    return {
      zones: zones.map((z) => ({ id: z.id, name: pickText(z.name as LocalizedText, l), cities: z.cities.filter((c) => c !== "*"), anywhere: z.cities.includes("*"), feeMinor: z.feeMinor, freeOverMinor: z.freeOverMinor, etaDaysMin: z.etaDaysMin, etaDaysMax: z.etaDaysMax, codAllowed: z.codAllowed })),
      pickups: pickups.map((p) => ({ id: p.id, name: pickText(p.name as LocalizedText, l), address: pickText(p.address as LocalizedText, l), hours: pickText(p.hours as LocalizedText, l), phone: p.phone, mapUrl: p.mapUrl })),
    };
  });

  // ── Checkout ──
  const checkoutBody = z.object({
    fulfilment: z.enum(["DELIVERY", "PICKUP"]),
    address: addressSchema.optional(),
    pickupLocationId: z.string().max(64).optional(),
    paymentMethod: z.enum(["ONLINE", "COD", "WHATSAPP", "IN_STORE"]),
    provider: z.string().max(20).optional(),
    giftCardCode: z.string().trim().max(40).optional(),
    giftWrap: z.boolean().optional(),
    giftMessage: z.string().trim().max(300).optional(),
    notes: z.string().trim().max(500).optional(),
    contact: z.object({ name: z.string().trim().min(2).max(100), phone: phoneSchema, email: emailSchema.optional() }),
    marketingOptIn: z.boolean().optional(),
  });

  route(r, svc, { method: "post", path: "/api/v1/checkout/quote", summary: "Totals for the cart with delivery, payment method and gift card", tags: ["Checkout"], limit: "quote", body: checkoutBody.partial().extend({ address: addressSchema.partial().optional(), contact: z.object({ name: z.string().max(100), phone: z.string().max(30), email: z.string().max(200) }).partial().optional() }) }, async ({ req, body }) => {
    const cart = await findCart(svc.db, ownerOf(req));
    const q = await quote(svc, svc.db, cart, body as never, req.ctx.locale);
    return q.view;
  });

  route(r, svc, { method: "post", path: "/api/v1/checkout", summary: "Place the order (send an Idempotency-Key header)", tags: ["Checkout"], limit: "checkout", body: checkoutBody, status: 201 }, async ({ req, body }) => {
    void bumpMetric(svc, "checkout_start");
    return withIdempotency(svc, req, "checkout", () => placeOrder(svc, ownerOf(req), body, req.ctx.locale));
  });

  route(r, svc, { method: "post", path: "/api/v1/gift-cards/balance", summary: "Check a gift card's balance", tags: ["Checkout"], limit: "giftCard", body: z.object({ code: z.string().trim().min(8).max(40) }) }, async ({ body }) => giftCardBalance(svc, body.code));

  // ── Orders: tracking for guests and customers ──
  const numberParams = z.object({ number: z.string().regex(/^[A-Z]{2}-\d{4,9}$/) });
  route(r, svc, { method: "get", path: "/api/v1/orders/:number", summary: "An order (own order, or with the key from the tracking link)", tags: ["Orders"], limit: "tracking", params: numberParams, query: z.object({ key: z.string().max(64).optional() }) }, async ({ req, params, query }) => {
    const o = await findTrackable(svc, params.number, { key: query.key, customerId: req.ctx.customer?.customerId });
    return orderView(svc, o.id, req.ctx.locale);
  });
  route(r, svc, { method: "post", path: "/api/v1/orders/lookup", summary: "Find an order by its number and the phone it was placed with", tags: ["Orders"], limit: "tracking", body: z.object({ number: z.string().trim().toUpperCase().regex(/^[A-Z]{2}-\d{4,9}$/), phone: phoneSchema }) }, async ({ req, body }) => {
    const o = await findTrackable(svc, body.number, { phone: body.phone });
    return { ...(await orderView(svc, o.id, req.ctx.locale)), key: trackingKey(svc, o.number) };
  });
  route(r, svc, { method: "get", path: "/api/v1/orders/:number/invoice", summary: "The order's invoice-receipt", tags: ["Orders"], limit: "tracking", params: numberParams, query: z.object({ key: z.string().max(64).optional() }) }, async ({ req, params, query }) => {
    const o = await findTrackable(svc, params.number, { key: query.key, customerId: req.ctx.customer?.customerId });
    const invoices = await svc.db.invoice.findMany({ where: { orderId: o.id }, orderBy: { issuedAt: "asc" } });
    if (invoices.length === 0) throw notFound("no_invoice", "The invoice is issued once the order is paid");
    return invoices.map((i) => ({ number: i.number, kind: i.kind, issuedAt: i.issuedAt, data: i.data }));
  });
  route(r, svc, { method: "post", path: "/api/v1/orders/:number/pay", summary: "Pay an order that is waiting for payment", tags: ["Orders"], limit: "checkout", params: numberParams, body: z.object({ key: z.string().max(64).optional(), provider: z.string().max(20).optional() }) }, async ({ req, params, body }) => {
    const o = await findTrackable(svc, params.number, { key: body.key, customerId: req.ctx.customer?.customerId });
    const provider = body.provider ?? svc.payments.available()[0]?.code;
    if (!provider) throw badRequest("provider_unavailable", "Online payment is not available");
    const pay = await startPayment(svc, { orderId: o.id, provider, locale: req.ctx.locale });
    return pay.kind === "redirect" ? { kind: "redirect", url: pay.url } : { kind: "post", url: pay.url, fields: pay.fields };
  });

  // ── Pages ──
  route(r, svc, { method: "get", path: "/api/v1/pages/:slug", summary: "An information page (delivery, returns, privacy, about)", tags: ["Store"], params: slugParams }, async ({ req, params }) => {
    const p = await svc.db.page.findUnique({ where: { slug: params.slug } });
    if (!p || !p.isPublished) throw notFound("page_not_found", "No such page");
    return { slug: p.slug, title: pickText(p.title as LocalizedText, req.ctx.locale), body: pickText(p.body as LocalizedText, req.ctx.locale), updatedAt: p.updatedAt };
  });

  // ── Anonymous measurements (3D quality, frame rate, Web Vitals, fallbacks) ──
  const CLIENT_METRICS: Metric[] = ["model_open", "ar_open", "quality", "webgl_fallback", "scene_view", "playground", "fps", "lcp", "cls", "inp", "page_view"];
  route(
    r,
    svc,
    {
      method: "post",
      path: "/api/v1/analytics",
      summary: "Record anonymous counters (no personal data)",
      tags: ["Store"],
      limit: "analytics",
      body: z.object({ events: z.array(z.object({ metric: z.enum(METRICS), dim: z.string().max(80).default(""), value: z.number().min(0).max(100_000).default(0) })).max(20) }),
    },
    async ({ body }) => {
      const cfg = await getSetting(svc.db, "analytics");
      if (!cfg.enabled) return ok;
      for (const e of body.events) if (CLIENT_METRICS.includes(e.metric)) await bumpMetric(svc, e.metric, e.dim.replace(/[^\w.-]/g, "").slice(0, 80), 1, e.value);
      return ok;
    },
  );

  return r;
}
