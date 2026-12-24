import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { inspectGlb } from "../src/lib/glb";
import { freshToy, OWNER_EMAIL, ownerClient, pay, placeTestOrder, startApi, stockOf, type Api, type Client } from "./helpers";

let api: Api;
let owner: Client;
beforeAll(async () => {
  api = await startApi();
  owner = await ownerClient(api);
  const ok = await owner.post("/api/v1/admin/auth/confirm", { password: inject("ownerPassword") });
  expect(ok.status).toBe(200);
});
afterAll(async () => {
  await api?.close();
});

/** An owner signed in more than 10 minutes ago: the password must be typed again for sensitive actions. */
async function staleOwner() {
  const c = await ownerClient(api);
  const user = await api.svc.db.user.findFirstOrThrow({ where: { email: OWNER_EMAIL, kind: "STAFF" } });
  const latest = await api.svc.db.session.findFirstOrThrow({ where: { userId: user.id, kind: "STAFF" }, orderBy: { createdAt: "desc" } });
  await api.svc.db.session.update({ where: { id: latest.id }, data: { elevatedUntil: new Date(Date.now() - 1000) } });
  return c;
}

/** A real, tiny GLB: one named triangle, 10 cm on a side. */
function tinyGlb(gltf: Record<string, unknown> = {}) {
  const bin = Buffer.from(new Float32Array([0, 0, 0, 0.1, 0, 0, 0, 0.1, 0]).buffer);
  const json = {
    asset: { version: "2.0" },
    buffers: [{ byteLength: bin.length }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: bin.length }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [0, 0, 0], max: [0.1, 0.1, 0] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    nodes: [{ mesh: 0, name: "wheel" }],
    scenes: [{ nodes: [0] }],
    scene: 0,
    animations: [],
    ...gltf,
  };
  let text = Buffer.from(JSON.stringify(json));
  if (text.length % 4) text = Buffer.concat([text, Buffer.alloc(4 - (text.length % 4), 0x20)]);
  const chunk = (data: Buffer, type: string) => {
    const head = Buffer.alloc(8);
    head.writeUInt32LE(data.length, 0);
    head.write(type, 4, "latin1");
    return Buffer.concat([head, data]);
  };
  const body = Buffer.concat([chunk(text, "JSON"), chunk(bin, "BIN\0")]);
  const header = Buffer.alloc(12);
  header.write("glTF", 0, "latin1");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + body.length, 8);
  return Buffer.concat([header, body]);
}

describe("staff sign-in and roles", () => {
  it("refuses a wrong password and tells nothing about the account", async () => {
    const r = await api.visitor().post("/api/v1/admin/auth/login", { email: OWNER_EMAIL, password: "not-the-password" });
    expect(r.status).toBe(401);
    expect(r.body.error.code).toBe("bad_credentials");
    const none = await api.visitor().post("/api/v1/admin/auth/login", { email: "nobody@toyverse.test", password: "whatever-123" });
    expect(none.body.error.code).toBe("bad_credentials");
  });

  it("a clerk can work orders and stock but not refund, publish or change prices", async () => {
    const roles = await owner.get("/api/v1/admin/roles");
    const clerk = roles.body.roles.find((x: { key: string }) => x.key === "clerk");
    const made = await owner.post("/api/v1/admin/staff", { name: "Test Clerk", email: "clerk@toyverse.test", roleId: clerk.id, password: "clerk-pass-2026" });
    expect(made.status).toBe(201);
    const c = api.visitor();
    expect((await c.post("/api/v1/admin/auth/login", { email: "clerk@toyverse.test", password: "clerk-pass-2026" })).status).toBe(200);
    const me = await c.get("/api/v1/admin/auth/me");
    expect(me.body.staff.permissions).toContain("orders.manage");
    expect(me.body.staff.permissions).not.toContain("orders.refund");

    expect((await c.get("/api/v1/admin/orders")).status).toBe(200);
    expect((await c.get("/api/v1/admin/reports")).status).toBe(403);
    const toy = await freshToy(api, { status: "DRAFT" });
    const detail = await owner.get(`/api/v1/admin/products/${toy.productId}`);
    const body = { ...productBody(detail.body), status: "ACTIVE" };
    expect((await c.put(`/api/v1/admin/products/${toy.productId}`, body)).status).toBe(403);
    const pricier = { ...productBody(detail.body), variants: detail.body.variants.map((v: { id: string; sku: string }) => ({ id: v.id, sku: v.sku, priceMinor: 99_900 })) };
    expect((await c.put(`/api/v1/admin/products/${toy.productId}`, pricier)).status).toBe(403);
    const o = await placeTestOrder(api, "clerk", { fulfilment: "PICKUP" });
    expect((await c.post(`/api/v1/admin/orders/${o.orderId}/status`, { status: "PREPARING" })).status).toBe(200);
    const pay0 = await api.svc.db.payment.findFirstOrThrow({ where: { orderId: o.orderId } });
    expect((await c.post(`/api/v1/admin/orders/${o.orderId}/refund`, { paymentId: pay0.id, reason: "test" })).status).toBe(403);
  });

  it("sensitive actions need the password again once 10 minutes have passed", async () => {
    const fresh = await staleOwner();
    const r = await fresh.post("/api/v1/admin/gift-cards", { amountMinor: 5000 });
    expect(r.status).toBe(403);
    // 400, not 401: a wrong password here must not sign the person out.
    const wrong = await fresh.post("/api/v1/admin/auth/confirm", { password: "wrong-password-1" });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.code).toBe("wrong_password");
    expect((await fresh.post("/api/v1/admin/auth/confirm", { password: inject("ownerPassword") })).status).toBe(200);
    expect((await fresh.post("/api/v1/admin/gift-cards", { amountMinor: 5000 })).status).toBe(201);
  });
});

/** What the product editor sends back, built from what it loaded. */
function productBody(p: Record<string, any>) {
  return {
    slug: p.slug,
    status: p.status,
    name: p.name,
    categoryId: p.categoryId,
    ageMinMonths: p.ageMinMonths,
    interests: p.interests,
    modelToyId: p.modelToyId,
    variants: p.variants.map((v: Record<string, any>) => ({ id: v.id, sku: v.sku, priceMinor: v.priceMinor, toyVariant: v.toyVariant, isDefault: v.isDefault })),
  };
}

describe("products", () => {
  it("creates a draft with variants and opening stock, publishes it, and it appears in the shop", async () => {
    const cats = await owner.get("/api/v1/admin/categories");
    const robots = cats.body.find((c: { slug: string }) => c.slug === "robots");
    const body = {
      slug: "test-space-robot",
      status: "DRAFT",
      name: { en: "Space robot", ar: "روبوت فضائي", he: "רובוט חלל" },
      categoryId: robots.id,
      ageMinMonths: 60,
      interests: ["robots", "space"],
      skills: ["stem"],
      safety: ["batteries"],
      modelToyId: "toy-robot",
      viewer: { autoRotate: true, hotspots: [{ part: "head", label: { en: "Light-up eyes" } }] },
      variants: [
        { sku: "TEST-SPACE-BLUE", priceMinor: 14_900, compareAtMinor: 17_900, toyVariant: "blue", initialStock: 7, name: { en: "Blue" } },
        { sku: "TEST-SPACE-RED", priceMinor: 13_900, toyVariant: "red", initialStock: 0, name: { en: "Red" } },
      ],
    };
    const made = await owner.post("/api/v1/admin/products", body);
    expect(made.status).toBe(201);
    expect((await api.visitor().get("/api/v1/products/test-space-robot")).status).toBe(404);
    expect((await owner.post("/api/v1/admin/products", body)).status).toBe(409);
    expect((await owner.put(`/api/v1/admin/products/${made.body.id}`, { ...body, status: "ACTIVE", variants: (await owner.get(`/api/v1/admin/products/${made.body.id}`)).body.variants.map((v: Record<string, unknown>) => ({ id: v.id, sku: v.sku, priceMinor: v.priceMinor, compareAtMinor: v.compareAtMinor, toyVariant: v.toyVariant })) })).status).toBe(200);
    const page = await api.visitor().get("/api/v1/products/test-space-robot", { "X-Locale": "he" });
    expect(page.status).toBe(200);
    expect(page.body.name).toBe("רובוט חלל");
    expect(page.body.priceMinor ?? page.body.variants[0].priceMinor).toBeDefined();
    expect(page.body.model.hotspots[0].part).toBe("head");
    const listed = await api.visitor().get("/api/v1/products?category=robots&pageSize=48");
    const card = listed.body.products.find((p: { slug: string }) => p.slug === "test-space-robot");
    expect(card.priceMinor).toBe(13_900);
    expect(card.priceFrom).toBe(true);
    expect(card.inStock).toBe(true);
  });

  it("duplicates a product as a draft with new SKUs and no stock", async () => {
    const toy = await freshToy(api, { stock: 9 });
    const copy = await owner.post(`/api/v1/admin/products/${toy.productId}/duplicate`);
    expect(copy.status).toBe(201);
    const p = await api.svc.db.product.findUniqueOrThrow({ where: { id: copy.body.id }, include: { variants: true } });
    expect(p.status).toBe("DRAFT");
    expect(p.variants[0]!.stock).toBe(0);
    expect(p.variants[0]!.sku).not.toBe(toy.sku);
  });

  it("gives a variant a barcode, finds it by scanning, and prints labels", async () => {
    const toy = await freshToy(api);
    const b = await owner.post(`/api/v1/admin/variants/${toy.variantId}/barcode`);
    expect(b.body.barcode).toMatch(/^29\d{11}$/);
    const found = await owner.get(`/api/v1/admin/barcode/${b.body.barcode}`);
    expect(found.body.variantId).toBe(toy.variantId);
    const labels = await owner.get(`/api/v1/admin/labels?ids=${toy.variantId}&copies=2`);
    expect(labels.status).toBe(200);
    expect(String(labels.body).match(/<svg/g)?.length).toBe(2);
  });
});

describe("3D model uploads", () => {
  it("reads a GLB's size, parts and triangles", () => {
    const info = inspectGlb(tinyGlb());
    expect(info.triangles).toBe(1);
    expect(info.parts).toEqual(["wheel"]);
    expect(info.sizeM).toEqual([0.1, 0.1, 0]);
  });

  it("keeps a valid GLB with its numbers, and refuses broken or unsafe ones", async () => {
    const ok = await owner.upload("/api/v1/admin/media", { name: "car.glb", type: "model/gltf-binary", bytes: tinyGlb() });
    expect(ok.status).toBe(201);
    expect(ok.body.kind).toBe("MODEL");
    expect(ok.body.meta.triangles).toBe(1);
    const truncated = tinyGlb().subarray(0, 60);
    expect((await owner.upload("/api/v1/admin/media", { name: "bad.glb", type: "model/gltf-binary", bytes: truncated })).status).toBe(400);
    const external = tinyGlb({ buffers: [{ byteLength: 36, uri: "https://example.com/data.bin" }] });
    const ext = await owner.upload("/api/v1/admin/media", { name: "ext.glb", type: "model/gltf-binary", bytes: external });
    expect(ext.status).toBe(400);
    expect(ext.body.error.code).toBe("glb_external");
    const needs = tinyGlb({ extensionsRequired: ["EXT_unknown_magic"], extensionsUsed: ["EXT_unknown_magic"] });
    expect((await owner.upload("/api/v1/admin/media", { name: "x.glb", type: "model/gltf-binary", bytes: needs })).body.error.code).toBe("glb_extension");
    const text = await owner.upload("/api/v1/admin/media", { name: "notes.glb", type: "model/gltf-binary", bytes: new TextEncoder().encode("hello, this is not a model at all") });
    expect(text.status).toBe(400);
  });

  it("a product can use the uploaded model instead of a library toy", async () => {
    const up = await owner.upload("/api/v1/admin/media", { name: "own.glb", type: "model/gltf-binary", bytes: tinyGlb() });
    const toy = await freshToy(api);
    const detail = (await owner.get(`/api/v1/admin/products/${toy.productId}`)).body;
    expect((await owner.put(`/api/v1/admin/products/${toy.productId}`, { ...productBody(detail), modelMediaId: up.body.id, arEnabled: true })).status).toBe(200);
    const page = await api.visitor().get(`/api/v1/products/${toy.slug}`);
    expect(page.body.model.kind).toBe("upload");
    expect(page.body.model.url).toContain(".glb");
  });
});

describe("stock", () => {
  it("adjusts by a change or a counted total, and keeps the history", async () => {
    const toy = await freshToy(api, { stock: 5 });
    expect((await owner.post("/api/v1/admin/inventory/adjust", { lines: [{ variantId: toy.variantId, delta: 3 }], reason: "RECEIVED", note: "delivery" })).status).toBe(200);
    expect(await stockOf(api, toy.variantId)).toBe(8);
    expect((await owner.post("/api/v1/admin/inventory/adjust", { lines: [{ variantId: toy.variantId, count: 2 }], reason: "COUNTED" })).status).toBe(200);
    expect(await stockOf(api, toy.variantId)).toBe(2);
    expect((await owner.post("/api/v1/admin/inventory/adjust", { lines: [{ variantId: toy.variantId, delta: -5 }], reason: "DAMAGED" })).status).toBe(409);
    const hist = await owner.get(`/api/v1/admin/inventory/history?variantId=${toy.variantId}`);
    expect(hist.body.rows.map((r: { reason: string }) => r.reason)).toEqual(["COUNTED", "RECEIVED"]);
    const low = await owner.get("/api/v1/admin/inventory?filter=low");
    expect(low.body.rows.map((r: { variantId: string }) => r.variantId)).toContain(toy.variantId);
    // The shop's listing follows: a sold-out toy is not "in stock".
    await owner.post("/api/v1/admin/inventory/adjust", { lines: [{ variantId: toy.variantId, count: 0 }], reason: "COUNTED" });
    expect((await api.svc.db.product.findUniqueOrThrow({ where: { id: toy.productId } })).inStock).toBe(false);
  });
});

describe("orders", () => {
  it("moves a delivery order to completed, collects the cash and issues the invoice", async () => {
    const o = await placeTestOrder(api, "flow", { paymentMethod: "COD" });
    expect((await owner.post(`/api/v1/admin/orders/${o.orderId}/status`, { status: "READY_FOR_PICKUP" })).status).toBe(409);
    for (const status of ["PREPARING", "OUT_FOR_DELIVERY", "COMPLETED"]) expect((await owner.post(`/api/v1/admin/orders/${o.orderId}/status`, { status, courier: "Test courier", trackingCode: "TC-1" })).status, status).toBe(200);
    const order = await api.svc.db.order.findUniqueOrThrow({ where: { id: o.orderId }, include: { payments: true, invoices: true } });
    expect(order.status).toBe("COMPLETED");
    expect(order.payments[0]!.status).toBe("CAPTURED");
    expect(order.invoices).toHaveLength(1);
    expect((await owner.post(`/api/v1/admin/orders/${o.orderId}/status`, { status: "PREPARING" })).status).toBe(409);
    const view = await owner.get(`/api/v1/admin/orders/${o.orderId}`);
    expect(view.body.trackingKeyHash).toBeUndefined();
    expect(view.body.events.length).toBeGreaterThanOrEqual(4);
    const slip = await owner.get(`/api/v1/admin/orders/${o.orderId}/slip`);
    expect(String(slip.body)).toContain(o.number);
  });

  it("cancelling gives the toys back", async () => {
    const toy = await freshToy(api, { stock: 4 });
    const o = await placeTestOrder(api, "cancel", { variantId: toy.variantId, quantity: 3, paymentMethod: "COD" });
    expect(await stockOf(api, toy.variantId)).toBe(1);
    expect((await owner.post(`/api/v1/admin/orders/${o.orderId}/status`, { status: "CANCELLED", note: "customer asked" })).status).toBe(200);
    expect(await stockOf(api, toy.variantId)).toBe(4);
  });

  it("a full refund of a paid order returns the money and the toys, with a credit note", async () => {
    const toy = await freshToy(api, { stock: 3 });
    const o = await placeTestOrder(api, "refund", { variantId: toy.variantId });
    await pay(o.c, o.paymentId!);
    expect(await stockOf(api, toy.variantId)).toBe(2);
    const payment = await api.svc.db.payment.findFirstOrThrow({ where: { orderId: o.orderId, provider: "SANDBOX", status: "CAPTURED" } });
    const r = await owner.post(`/api/v1/admin/orders/${o.orderId}/refund`, { paymentId: payment.id, reason: "changed mind" });
    expect(r.status).toBe(200);
    expect(r.body.status).toBe("SUCCEEDED");
    const order = await api.svc.db.order.findUniqueOrThrow({ where: { id: o.orderId }, include: { invoices: true } });
    expect(order.status).toBe("REFUNDED");
    expect(order.invoices.map((i) => i.kind).sort()).toEqual(["CREDIT_NOTE", "INVOICE_RECEIPT"]);
    expect(await stockOf(api, toy.variantId)).toBe(3);
    expect((await owner.post(`/api/v1/admin/orders/${o.orderId}/refund`, { paymentId: payment.id, reason: "again" })).status).toBe(409);
  });
});

describe("import and export", () => {
  it("previews an import with the rows that need fixing, and changes nothing", async () => {
    const csv = "slug,name_en,category,price,sku,stock\ngood-toy-a,Good toy,vehicles,49.90,IMP-A,5\n,,,abc,,\nbad-cat,Bad,nowhere,10,IMP-B,1\n";
    const r = await owner.upload("/api/v1/admin/import/products", { name: "toys.csv", type: "text/csv", bytes: new TextEncoder().encode(csv) });
    expect(r.status).toBe(201);
    expect(r.body.status).toBe("HAS_ERRORS");
    expect(r.body.errors.map((e: { row: number }) => e.row)).toEqual([3, 4]);
    expect((await owner.post(`/api/v1/admin/import/${r.body.id}/apply`)).status).toBe(409);
    expect(await api.svc.db.product.findUnique({ where: { slug: "good-toy-a" } })).toBeNull();
  });

  it("applies a clean import: new toys with stock, and price updates by SKU", async () => {
    const toy = await freshToy(api, { priceMinor: 5000, stock: 1 });
    const csv = `slug,status,name_ar,name_he,name_en,category,age_min_months,interests,toy,sku,price,stock\nimported-kite,ACTIVE,طائرة ورقية,עפיפון,Kite,outdoor,48,sports|nature,toy-airplane,IMP-KITE,39.90,12\n${toy.slug},,,,,,,,,${toy.sku},55.00,4\n`;
    const pre = await owner.upload("/api/v1/admin/import/products", { name: "toys.csv", type: "text/csv", bytes: new TextEncoder().encode(csv) });
    expect(pre.body.status).toBe("PREVIEW");
    expect(pre.body.summary).toMatchObject({ newProducts: 1, updatedProducts: 1 });
    const applied = await owner.post(`/api/v1/admin/import/${pre.body.id}/apply`);
    expect(applied.status).toBe(200);
    const kite = await api.visitor().get("/api/v1/products/imported-kite", { "X-Locale": "he" });
    expect(kite.status).toBe(200);
    expect(kite.body.name).toBe("עפיפון");
    expect(await stockOf(api, (await api.svc.db.productVariant.findUniqueOrThrow({ where: { sku: "IMP-KITE" } })).id)).toBe(12);
    const updated = await api.svc.db.productVariant.findUniqueOrThrow({ where: { id: toy.variantId } });
    expect(updated.priceMinor).toBe(5500);
    expect(updated.stock).toBe(4);
    expect((await owner.post(`/api/v1/admin/import/${pre.body.id}/apply`)).status).toBe(409);
  });

  it("exports CSV that Excel opens in Arabic and Hebrew, with formulas made harmless", async () => {
    await api.svc.db.customer.create({ data: { name: "=HYPERLINK(\"http://evil\")", phone: "+972500009999" } });
    const r = await fetch(`${api.base}/api/v1/admin/export/customers`, { headers: { Cookie: [...owner.cookies].map(([k, v]) => `${k}=${v}`).join("; ") } });
    expect(r.status).toBe(200);
    const bytes = new Uint8Array(await r.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain("'=HYPERLINK");
    const xlsx = await fetch(`${api.base}/api/v1/admin/export/products?format=xlsx`, { headers: { Cookie: [...owner.cookies].map(([k, v]) => `${k}=${v}`).join("; ") } });
    expect(xlsx.headers.get("content-type")).toContain("spreadsheetml");
  });
});

describe("marketing, store settings and reports", () => {
  it("creates coupons and refuses a duplicate code", async () => {
    const c = await owner.post("/api/v1/admin/coupons", { code: "summer25", kind: "PERCENT", value: 25 });
    expect(c.status).toBe(201);
    expect((await owner.post("/api/v1/admin/coupons", { code: "SUMMER25", kind: "FIXED", value: 1000 })).status).toBe(409);
    expect((await owner.post("/api/v1/admin/coupons", { code: "BAD", kind: "PERCENT", value: 150 })).status).toBe(400);
  });

  it("saves the theme and the 3D switches; tax needs the password", async () => {
    const theme = await owner.put("/api/v1/admin/settings/theme", { preset: "dino" });
    expect(theme.status).toBe(200);
    expect((await api.visitor().get("/api/v1/settings/public")).body.theme.preset).toBe("dino");
    expect((await owner.put("/api/v1/admin/settings/experiences", { hero3d: false, maxQuality: "medium" })).status).toBe(200);
    expect((await api.visitor().get("/api/v1/settings/public")).body.experiences).toMatchObject({ hero3d: false, maxQuality: "medium" });
    const fresh = await staleOwner();
    expect((await fresh.put("/api/v1/admin/settings/tax", { vatPercent: 17 })).status).toBe(403);
    expect((await owner.put("/api/v1/admin/settings/experiences", { hero3d: true, maxQuality: "ultra" })).status).toBe(200);
    expect((await owner.put("/api/v1/admin/settings/theme", { preset: "magical" })).status).toBe(200);
    expect((await api.visitor().get("/api/v1/settings/public")).body.experiences.hero3d).toBe(true);
  });

  it("adds a delivery zone that checkout uses at once", async () => {
    const z = await owner.post("/api/v1/admin/delivery-zones", { name: { en: "Test zone" }, cities: ["Testville", "טסטוויל"], feeMinor: 6000, etaDaysMin: 3, etaDaysMax: 6, codAllowed: false });
    expect(z.status).toBe(201);
    const toy = await freshToy(api);
    const v = api.visitor();
    await v.post("/api/v1/cart/items", { variantId: toy.variantId, quantity: 1 });
    const q = await v.post("/api/v1/checkout/quote", { fulfilment: "DELIVERY", address: { city: "טסטוויל" } });
    expect(q.body.totals.deliveryMinor).toBe(6000);
  });

  it("shows the dashboard and the sales report", async () => {
    const d = await owner.get("/api/v1/admin/dashboard?days=30");
    expect(d.status).toBe(200);
    expect(d.body.series).toHaveLength(30);
    expect(d.body.sales.orders).toBeGreaterThan(0);
    const rep = await owner.get("/api/v1/admin/reports?days=30");
    expect(rep.status).toBe(200);
    expect(rep.body.bestSellers.length).toBeGreaterThan(0);
    expect(rep.body.funnel).toHaveProperty("addToCart");
  });

  it("writes who did what to the audit log", async () => {
    const r = await owner.get("/api/v1/admin/audit");
    const actions = r.body.rows.map((x: { action: string }) => x.action);
    expect(actions).toEqual(expect.arrayContaining(["staff.login", "product.create", "order.refund", "settings.update"]));
  });
});
