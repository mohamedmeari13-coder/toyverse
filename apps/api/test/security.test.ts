import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { memoryLimiter } from "../src/lib/rate-limit";
import { newsletterToken, unsubscribeToken } from "../src/modules/newsletter/routes";
import { signSandbox } from "../src/modules/payments/sandbox";
import { Client, freshToy, placeTestOrder, startApi, WEB, type Api } from "./helpers";

let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(async () => {
  await api?.close();
});

describe("requests from other sites", () => {
  it("refuses a change without the shop's header or from another site", async () => {
    const toy = await freshToy(api);
    const noHeader = new Client(api.base);
    noHeader.headers = { Origin: WEB };
    expect((await noHeader.post("/api/v1/cart/items", { variantId: toy.variantId, quantity: 1 })).status).toBe(403);
    const evil = new Client(api.base);
    evil.headers = { "X-Toyverse": "1", Origin: "https://evil.example" };
    expect((await evil.post("/api/v1/cart/items", { variantId: toy.variantId, quantity: 1 })).status).toBe(403);
    // Reading is fine from anywhere: the catalogue is public.
    expect((await evil.get("/api/v1/categories")).status).toBe(200);
  });

  it("takes analytics beacons only from the shop's own pages", async () => {
    const send = (origin?: string) =>
      fetch(`${api.base}/api/v1/analytics`, { method: "POST", headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}) }, body: JSON.stringify({ events: [{ metric: "page_view", dim: "home" }] }) });
    expect((await send(WEB)).status).toBe(200);
    expect((await send("https://evil.example")).status).toBe(403);
    expect((await send()).status).toBe(403);
  });

  it("sends strict security headers and no server banner", async () => {
    const r = await api.visitor().get("/api/v1/categories");
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(r.headers.get("x-powered-by")).toBeNull();
    expect(r.headers.get("referrer-policy")).toBeTruthy();
  });

  it("keeps the admin closed to visitors and customers", async () => {
    const v = api.visitor();
    expect((await v.get("/api/v1/admin/orders")).status).toBe(401);
    expect((await v.get("/api/v1/admin/export/customers")).status).toBe(401);
    const shopper = api.visitor();
    await shopper.post("/api/v1/account/register", { name: "Shopper One", email: "shopper1@example.com", password: "a-good-pass-2026" });
    expect((await shopper.get("/api/v1/admin/orders")).status).toBe(401);
  });

  it("rejects unknown fields that try to set prices or roles", async () => {
    const v = api.visitor();
    const r = await v.post("/api/v1/account/register", { name: "Sneaky", email: "sneaky@example.com", password: "a-good-pass-2026", kind: "STAFF", roleKey: "owner" });
    expect(r.status).toBe(201);
    const u = await api.svc.db.user.findUniqueOrThrow({ where: { email: "sneaky@example.com" } });
    expect(u.kind).toBe("CUSTOMER");
  });
});

describe("customer accounts", () => {
  it("registers, signs in, sees only its own orders, and signs out", async () => {
    const c = api.visitor();
    const reg = await c.post("/api/v1/account/register", { name: "Rana Test", email: "rana@example.com", phone: "054-000-1111", password: "rana-pass-2026" });
    expect(reg.status).toBe(201);
    expect((await c.post("/api/v1/account/register", { name: "Again", email: "RANA@example.com", password: "rana-pass-2026" })).status).toBe(409);
    const mine = await placeTestOrder(api, "rana", { client: c, paymentMethod: "COD", phone: "054-000-1111" });
    await placeTestOrder(api, "someone-else", { paymentMethod: "COD" });
    const list = await c.get("/api/v1/account/orders");
    expect(list.body.map((o: { number: string }) => o.number)).toEqual([mine.number]);
    expect((await c.get(`/api/v1/orders/${mine.number}`)).status).toBe(200);
    await c.post("/api/v1/account/logout");
    expect((await c.get("/api/v1/account/orders")).status).toBe(401);
    const bad = await c.post("/api/v1/account/login", { email: "rana@example.com", password: "wrong-pass-0000" });
    expect(bad.status).toBe(401);
    expect((await c.post("/api/v1/account/login", { email: "rana@example.com", password: "rana-pass-2026" })).status).toBe(200);
  });

  it("refuses a weak password", async () => {
    const r = await api.visitor().post("/api/v1/account/register", { name: "Weak", email: "weak@example.com", password: "12345" });
    expect(r.status).toBe(400);
  });

  it("a password reset link works once and gives the same answer for unknown emails", async () => {
    const v = api.visitor();
    await v.post("/api/v1/account/register", { name: "Reset Me", email: "reset@example.com", password: "reset-pass-2026" });
    const known = await v.post("/api/v1/account/password/forgot", { email: "reset@example.com" });
    const unknown = await v.post("/api/v1/account/password/forgot", { email: "nobody-here@example.com" });
    expect(known.status).toBe(200);
    expect(unknown.body).toEqual(known.body);
    const msg = await api.svc.db.outboxMessage.findFirstOrThrow({ where: { to: "reset@example.com", template: "password_reset" }, orderBy: { createdAt: "desc" } });
    const token = String((msg.payload as { url: string }).url).split("token=")[1]!;
    expect((await v.post("/api/v1/account/password/reset", { token, password: "brand-new-pass-1" })).status).toBe(200);
    expect((await v.post("/api/v1/account/password/reset", { token, password: "another-pass-22" })).status).toBe(400);
    expect((await v.post("/api/v1/account/login", { email: "reset@example.com", password: "brand-new-pass-1" })).status).toBe(200);
  });
});

describe("payment messages", () => {
  it("refuses a message with a bad signature", async () => {
    const raw = JSON.stringify({ id: "evt_forged", paymentId: "nope", outcome: "captured", amountMinor: 1, currency: "ILS" });
    const r = await fetch(`${api.base}/api/v1/payments/webhooks/sandbox`, { method: "POST", headers: { "Content-Type": "application/json", "x-sandbox-signature": "0".repeat(64) }, body: raw });
    expect(r.status).toBe(401);
  });

  it("applies a genuine message once, however often it arrives, and refuses a wrong amount", async () => {
    const o = await placeTestOrder(api, "webhook");
    const send = (body: Record<string, unknown>) => {
      const raw = JSON.stringify(body);
      return fetch(`${api.base}/api/v1/payments/webhooks/sandbox`, { method: "POST", headers: { "Content-Type": "application/json", "x-sandbox-signature": signSandbox(api.svc.env.appSecret, raw) }, body: raw });
    };
    const wrong = await send({ id: `evt_short_${o.paymentId}`, paymentId: o.paymentId, outcome: "captured", amountMinor: 1, currency: "ILS" });
    expect(wrong.status).toBeLessThan(500);
    expect((await api.svc.db.order.findUniqueOrThrow({ where: { id: o.orderId } })).status).toBe("PENDING_PAYMENT");
    const body = { id: `evt_ok_${o.paymentId}`, paymentId: o.paymentId, outcome: "captured", amountMinor: o.totalMinor, currency: "ILS" };
    const results = await Promise.all([send(body), send(body), send(body)]);
    for (const r of results) expect(r.status).toBe(200);
    const order = await api.svc.db.order.findUniqueOrThrow({ where: { id: o.orderId }, include: { invoices: true } });
    expect(order.status).toBe("CONFIRMED");
    expect(order.invoices).toHaveLength(1);
    expect(await api.svc.db.paymentEvent.count({ where: { eventKey: `sandbox:evt_ok_${o.paymentId}` } })).toBe(1);
  });
});

describe("newsletter", () => {
  it("needs the emailed confirmation, and the signed unsubscribe link works without signing in", async () => {
    const v = api.visitor();
    expect((await v.post("/api/v1/newsletter", { email: "news@example.com", consent: true })).status).toBe(200);
    expect(await api.svc.db.newsletterSubscriber.findUnique({ where: { email: "news@example.com" } })).toBeNull();
    const token = newsletterToken(api.svc.env.appSecret, "news@example.com", "ar", api.svc.now());
    const confirm = await fetch(`${api.base}/api/v1/newsletter/confirm/${token}`, { method: "POST" });
    expect(confirm.status).toBeLessThan(400);
    expect((await api.svc.db.newsletterSubscriber.findUniqueOrThrow({ where: { email: "news@example.com" } })).unsubscribedAt).toBeNull();
    const forged = `${Buffer.from("news@example.com").toString("base64url")}.AAAAAAAAAAAAAAAAAAAAAAAA`;
    expect((await fetch(`${api.base}/api/v1/unsubscribe/${forged}`, { method: "POST" })).status).toBe(404);
    const unsub = await fetch(`${api.base}/api/v1/unsubscribe/${unsubscribeToken(api.svc.env.appSecret, "news@example.com")}`, { method: "POST" });
    expect(unsub.status).toBeLessThan(400);
    expect((await api.svc.db.newsletterSubscriber.findUniqueOrThrow({ where: { email: "news@example.com" } })).unsubscribedAt).not.toBeNull();
  });
});

describe("rate limits", () => {
  it("stops guessing passwords after 10 tries", async () => {
    const limited = await startApi({ limiter: memoryLimiter() });
    try {
      const v = limited.visitor();
      const codes: number[] = [];
      // An address with no account: the per-address limit, not the account lock (6 tries), is what stops it.
      for (let i = 0; i < 12; i++) codes.push((await v.post("/api/v1/admin/auth/login", { email: "guesser@toyverse.test", password: `guess-${i}-xx` })).status);
      expect(codes.slice(0, 10).every((c) => c === 401)).toBe(true);
      expect(codes.slice(10)).toEqual([429, 429]);
    } finally {
      await limited.close();
    }
  });
});
