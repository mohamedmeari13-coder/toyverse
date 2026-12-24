import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { freshToy, startApi, type Api } from "./helpers";

let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(async () => {
  await api?.close();
});

describe("store front", () => {
  it("serves the public settings with a readable theme and no private settings", async () => {
    const r = await api.visitor().get("/api/v1/settings/public", { "X-Locale": "ar" });
    expect(r.status).toBe(200);
    expect(r.body.store.name.ar).toBeTruthy();
    expect(r.body.resolvedTheme.colors.bg).toMatch(/^#[0-9a-f]{6}$/i);
    expect(r.body.experiences.hero3d).toBe(true);
    expect(r.body.notifications).toBeUndefined();
    expect(r.body.tax).toBeUndefined();
  });

  it("lists the 8 categories, each with its 3D scene", async () => {
    const r = await api.visitor().get("/api/v1/categories", { "X-Locale": "he" });
    expect(r.status).toBe(200);
    const slugs = r.body.map((c: { slug: string }) => c.slug);
    expect(slugs).toEqual(expect.arrayContaining(["vehicles", "educational", "baby", "dolls", "robots", "outdoor", "building", "dinosaurs"]));
    const vehicles = r.body.find((c: { slug: string }) => c.slug === "vehicles");
    expect(vehicles.scene).toBe("race-track");
    expect(vehicles.name).toBe("מכוניות וכלי רכב");
  });

  it("builds the homepage sections", async () => {
    const r = await api.visitor().get("/api/v1/home");
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).toContain("featured");
  });

  it("serves the information pages and delivery options", async () => {
    const v = api.visitor();
    const page = await v.get("/api/v1/pages/returns", { "X-Locale": "en" });
    expect(page.status).toBe(200);
    expect(page.body.title).toBe("Returns and cancellations");
    expect((await v.get("/api/v1/pages/no-such-page")).status).toBe(404);
    const d = await v.get("/api/v1/delivery");
    expect(d.body.zones.length).toBeGreaterThan(0);
    expect(d.body.pickups.length).toBeGreaterThan(0);
  });
});

describe("catalogue", () => {
  it("filters by category, age, price, 3D model and stock", async () => {
    const v = api.visitor();
    const vehicles = await v.get("/api/v1/products?category=vehicles&pageSize=48");
    expect(vehicles.status).toBe(200);
    expect(vehicles.body.total).toBeGreaterThan(5);
    for (const p of vehicles.body.products) expect(p.category.slug).toBe("vehicles");

    const babies = await v.get("/api/v1/products?age=0-1&pageSize=48");
    for (const p of babies.body.products) expect(p.age.min).toBeLessThan(12);

    const cheap = await v.get("/api/v1/products?priceMax=5000&pageSize=48");
    expect(cheap.body.products.length).toBeGreaterThan(0);
    for (const p of cheap.body.products) expect(p.priceMinor).toBeLessThanOrEqual(5000);

    const sorted = await v.get("/api/v1/products?sort=price_asc&pageSize=48");
    const prices = sorted.body.products.map((p: { priceMinor: number }) => p.priceMinor);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));

    const threeD = await v.get("/api/v1/products?has3d=true&pageSize=10");
    for (const p of threeD.body.products) expect(p.hasModel).toBe(true);
  });

  it("hides drafts and shows sold-out toys as not in stock", async () => {
    const draft = await freshToy(api, { status: "DRAFT" });
    const v = api.visitor();
    expect((await v.get(`/api/v1/products/${draft.slug}`)).status).toBe(404);
    const empty = await freshToy(api, { stock: 0 });
    const r = await v.get(`/api/v1/products/${empty.slug}`);
    expect(r.status).toBe(200);
    expect(r.body.inStock).toBe(false);
    const inStockOnly = await v.get(`/api/v1/products?inStock=true&q=${encodeURIComponent(r.body.name)}`);
    expect(inStockOnly.body.products.find((p: { slug: string }) => p.slug === empty.slug)).toBeUndefined();
  });

  it("gives a product page with variants, the library 3D model, safety notes and related toys", async () => {
    const r = await api.visitor().get("/api/v1/products/train-engine", { "X-Locale": "ar" });
    expect(r.status).toBe(200);
    expect(r.body.name).toBeTruthy();
    expect(r.body.variants.length).toBeGreaterThan(0);
    expect(r.body.model.kind).toBe("library");
    expect(r.body.model.toyId).toBe("train-engine");
    expect(r.body.safety.length).toBeGreaterThan(0);
    expect(r.body.related.length + r.body.accessories.length).toBeGreaterThan(0);
    expect(r.body.variants[0].costMinor).toBeUndefined();
  });
});

describe("search", () => {
  it("finds toys by words in Arabic, Hebrew and English", async () => {
    const v = api.visitor();
    for (const [q, slug] of [["dinosaur", "dino-rex"], ["ديناصور", "dino-rex"], ["רכבת", "train-engine"], ["قطار", "train-engine"]] as const) {
      const r = await v.get(`/api/v1/products?q=${encodeURIComponent(q)}`);
      expect(r.status, q).toBe(200);
      expect(r.body.products.map((p: { slug: string }) => p.slug), q).toContain(slug);
    }
  });

  it("forgives a typo", async () => {
    const r = await api.visitor().get(`/api/v1/products?q=${encodeURIComponent("excavatr")}`);
    expect(r.body.products.map((p: { slug: string }) => p.slug)).toContain("excavator");
  });

  it("understands an age and a budget in the words", async () => {
    const r = await api.visitor().get(`/api/v1/products?q=${encodeURIComponent("gift for 2 year old under 100 shekels")}&pageSize=48`);
    expect(r.status).toBe(200);
    expect(r.body.understood.length).toBeGreaterThan(0);
    for (const p of r.body.products) {
      expect(p.priceMinor).toBeLessThanOrEqual(10_000);
      expect(p.age.min).toBeLessThanOrEqual(24);
    }
  });

  it("suggests while typing", async () => {
    const r = await api.visitor().get(`/api/v1/search/suggest?q=${encodeURIComponent("tedd")}`);
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).toContain("teddy-bear");
  });
});

describe("gift finder", () => {
  it("never suggests small parts for a baby, and keeps to the budget", async () => {
    const small = await freshToy(api, { ageMin: 0, safety: ["small-parts"], interests: ["animals"], priceMinor: 3000 });
    const r = await api.visitor().post("/api/v1/gift-finder", { age: "0-1", budgetMaxMinor: 10_000, interests: ["animals"] });
    expect(r.status).toBe(200);
    expect(r.body.results.length).toBeGreaterThan(0);
    const slugs = r.body.results.map((x: { product: { slug: string } }) => x.product.slug);
    expect(slugs).not.toContain(small.slug);
    for (const x of r.body.results) {
      expect(x.product.priceMinor).toBeLessThanOrEqual(11_000);
      expect(x.product.age.min).toBeLessThan(12);
      expect(x.reasons.length).toBeGreaterThan(0);
    }
  });

  it("leans towards the interests chosen", async () => {
    const r = await api.visitor().post("/api/v1/gift-finder", { age: "6-8", interests: ["space"] }, { "X-Locale": "en" });
    const top = r.body.results.slice(0, 3).map((x: { product: { slug: string } }) => x.product.slug);
    expect(top.some((s: string) => ["rocket", "flying-saucer", "rover-bot"].includes(s))).toBe(true);
    expect(r.body.results[0].reasons.join(" ")).toMatch(/space/i);
  });
});

describe("wishlist", () => {
  it("keeps saved toys for a guest", async () => {
    const v = api.visitor();
    const toy = await freshToy(api);
    expect((await v.post("/api/v1/wishlist", { productId: toy.productId })).status).toBe(200);
    const list = await v.get("/api/v1/wishlist");
    expect(list.body.products.map((p: { id: string }) => p.id)).toContain(toy.productId);
    await v.del(`/api/v1/wishlist/${toy.productId}`);
    expect((await v.get("/api/v1/wishlist")).body.products).toHaveLength(0);
  });
});
