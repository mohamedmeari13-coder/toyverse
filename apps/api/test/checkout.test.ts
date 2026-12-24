import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { sha256 } from "../src/lib/crypto";
import { expireOrders } from "../src/modules/orders/service";
import { refreshPayment } from "../src/modules/payments/service";
import { contact, freshToy, idem, ownerClient, pay, placeTestOrder, startApi, stockOf, testClock, type Api } from "./helpers";

let api: Api;
const clock = testClock();
beforeAll(async () => {
  api = await startApi({ now: clock.now });
});
afterAll(async () => {
  await api?.close();
});

describe("cart", () => {
  it("prices lines from the database and caps quantities at the stock", async () => {
    const toy = await freshToy(api, { stock: 3, priceMinor: 4990 });
    const v = api.visitor();
    const add = await v.post("/api/v1/cart/items", { variantId: toy.variantId, quantity: 10, priceMinor: 1 });
    expect([200, 201]).toContain(add.status);
    const cart = await v.get("/api/v1/cart");
    const line = cart.body.lines[0];
    expect(line.quantity).toBe(3);
    expect(line.unitMinor).toBe(4990);
    expect(cart.body.totals.subtotalMinor).toBe(3 * 4990);
    const set = await v.patch(`/api/v1/cart/items/${line.key}`, { quantity: 1 });
    expect(set.status).toBe(200);
    expect((await v.get("/api/v1/cart")).body.count).toBe(1);
  });

  it("applies a coupon only when it is valid for the cart", async () => {
    const toy = await freshToy(api, { priceMinor: 5000 });
    const v = api.visitor();
    await v.post("/api/v1/cart/items", { variantId: toy.variantId, quantity: 1 });
    const below = await v.post("/api/v1/cart/coupon", { code: "welcome10" });
    // WELCOME10 needs ₪100 in the cart.
    expect(below.status).toBe(200);
    expect((await v.get("/api/v1/cart")).body.totals.discountMinor).toBe(0);
    await v.patch(`/api/v1/cart/items/${(await v.get("/api/v1/cart")).body.lines[0].key}`, { quantity: 3 });
    const cart = await v.get("/api/v1/cart");
    expect(cart.body.totals.discountMinor).toBe(1500);
    const bad = await v.post("/api/v1/cart/coupon", { code: "NOPE-NOT-REAL" });
    expect(bad.status).toBe(400);
  });
});

describe("checkout quote", () => {
  it("adds the zone's fee, waives it over the free amount, and offers cash on delivery where allowed", async () => {
    const toy = await freshToy(api, { priceMinor: 5000, stock: 20 });
    const v = api.visitor();
    await v.post("/api/v1/cart/items", { variantId: toy.variantId, quantity: 1 });
    const haifa = await v.post("/api/v1/checkout/quote", { fulfilment: "DELIVERY", address: { city: "חיפה" }, paymentMethod: "COD" });
    expect(haifa.status).toBe(200);
    expect(haifa.body.totals.deliveryMinor).toBe(2500);
    expect(haifa.body.methods).toContain("COD");
    expect(haifa.body.methods).toContain("ONLINE");
    // No WhatsApp number in the demo settings: WhatsApp ordering is not offered.
    expect(haifa.body.methods).not.toContain("WHATSAPP");
    const far = await v.post("/api/v1/checkout/quote", { fulfilment: "DELIVERY", address: { city: "Eilat" }, paymentMethod: "COD" });
    expect(far.body.totals.deliveryMinor).toBe(4500);
    expect(far.body.methods).not.toContain("COD");
    expect(far.body.issues).toContain("payment_method_unavailable");
    await v.patch(`/api/v1/cart/items/${(await v.get("/api/v1/cart")).body.lines[0].key}`, { quantity: 6 });
    const free = await v.post("/api/v1/checkout/quote", { fulfilment: "DELIVERY", address: { city: "Haifa" } });
    expect(free.body.totals.deliveryMinor).toBe(0);
  });
});

describe("placing orders", () => {
  it("cash on delivery: confirmed at once, stock taken, a pending cash payment", async () => {
    const toy = await freshToy(api, { stock: 5 });
    const o = await placeTestOrder(api, "cod", { variantId: toy.variantId, quantity: 2, paymentMethod: "COD" });
    expect(o.status).toBe("CONFIRMED");
    expect(o.next.kind).toBe("done");
    expect(await stockOf(api, toy.variantId)).toBe(3);
    const payments = await api.svc.db.payment.findMany({ where: { orderId: o.orderId } });
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({ provider: "CASH", status: "PENDING", amountMinor: o.totalMinor });
    const order = await api.svc.db.order.findUniqueOrThrow({ where: { id: o.orderId } });
    // The tracking key is never stored, only its hash.
    expect(order.trackingKeyHash).toBe(sha256(o.key));
    expect(order.vatMinor).toBeGreaterThan(0);
  });

  it("pickup, paid in the shop", async () => {
    const o = await placeTestOrder(api, "pickup", { fulfilment: "PICKUP" });
    expect(o.status).toBe("CONFIRMED");
    const order = await api.svc.db.order.findUniqueOrThrow({ where: { id: o.orderId } });
    expect(order.deliveryMinor).toBe(0);
    expect(order.paymentMethod).toBe("IN_STORE");
  });

  it("online: held until paid, then confirmed with an invoice; a decline keeps it waiting", async () => {
    const toy = await freshToy(api, { stock: 4 });
    const o = await placeTestOrder(api, "online", { variantId: toy.variantId });
    expect(o.status).toBe("PENDING_PAYMENT");
    expect(o.next.kind).toBe("redirect");
    expect(o.paymentId).toBeTruthy();
    expect(await stockOf(api, toy.variantId)).toBe(3);
    const declined = await pay(o.c, o.paymentId!, "failed");
    expect(declined.status).toBe(200);
    expect((await api.svc.db.order.findUniqueOrThrow({ where: { id: o.orderId } })).status).toBe("PENDING_PAYMENT");
    // A second try from the tracking page.
    const again = await o.c.post(`/api/v1/orders/${o.number}/pay`, { key: o.key, provider: "sandbox" });
    expect(again.status).toBe(200);
    const paymentId = String(again.body.url).split("/sandbox-pay/")[1]!;
    const paid = await pay(o.c, paymentId);
    expect(paid.body.status).toBe("captured");
    const order = await api.svc.db.order.findUniqueOrThrow({ where: { id: o.orderId }, include: { invoices: true } });
    expect(order.status).toBe("CONFIRMED");
    expect(order.paidAt).not.toBeNull();
    expect(order.invoices).toHaveLength(1);
    const track = await o.c.get(o.track);
    expect(track.body.status).toBe("CONFIRMED");
    expect((await o.c.get(`/api/v1/orders/${o.number}/invoice?key=${encodeURIComponent(o.key)}`)).status).toBe(200);
  });

  it("an unpaid online order gives its toys back when its time runs out", async () => {
    const toy = await freshToy(api, { stock: 2 });
    const o = await placeTestOrder(api, "expire", { variantId: toy.variantId, quantity: 2 });
    expect(await stockOf(api, toy.variantId)).toBe(0);
    clock.advance(31);
    await expireOrders(api.svc, (id) => refreshPayment(api.svc, id));
    expect(await stockOf(api, toy.variantId)).toBe(2);
    expect((await api.svc.db.order.findUniqueOrThrow({ where: { id: o.orderId } })).status).toBe("CANCELLED");
  });

  it("the same Idempotency-Key places one order, however often it is sent", async () => {
    const toy = await freshToy(api, { stock: 5 });
    const v = api.visitor();
    await v.post("/api/v1/cart/items", { variantId: toy.variantId, quantity: 1 });
    const key = idem();
    const body = { contact: contact("twice"), fulfilment: "DELIVERY", address: { city: "Haifa", street: "Test", building: "1" }, paymentMethod: "COD" };
    const [a, b] = [await v.post("/api/v1/checkout", body, key), await v.post("/api/v1/checkout", body, key)];
    expect(a.status).toBe(201);
    expect(b.body.number).toBe(a.body.number);
    expect(await api.svc.db.order.count({ where: { items: { some: { variantId: toy.variantId } } } })).toBe(1);
    expect(await stockOf(api, toy.variantId)).toBe(4);
  });

  it("two shoppers and one last toy: exactly one gets it", async () => {
    const toy = await freshToy(api, { stock: 1 });
    const a = api.visitor();
    const b = api.visitor();
    await a.post("/api/v1/cart/items", { variantId: toy.variantId, quantity: 1 });
    await b.post("/api/v1/cart/items", { variantId: toy.variantId, quantity: 1 });
    const body = (tag: string) => ({ contact: contact(tag), fulfilment: "DELIVERY", address: { city: "Haifa", street: "Test", building: "2" }, paymentMethod: "COD" });
    const results = await Promise.all([a.post("/api/v1/checkout", body("race-a"), idem()), b.post("/api/v1/checkout", body("race-b"), idem())]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await stockOf(api, toy.variantId)).toBe(0);
  });

  it("refuses a cart whose toy sold out, and says which", async () => {
    const toy = await freshToy(api, { stock: 1 });
    const v = api.visitor();
    await v.post("/api/v1/cart/items", { variantId: toy.variantId, quantity: 1 });
    await api.svc.db.productVariant.update({ where: { id: toy.variantId }, data: { stock: 0 } });
    const r = await v.post("/api/v1/checkout", { contact: contact("gone"), fulfilment: "PICKUP", pickupLocationId: (await api.svc.db.pickupLocation.findFirstOrThrow()).id, paymentMethod: "IN_STORE" }, idem());
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe("stock_changed");
  });

  it("a coupon is counted once per use, and a one-per-customer coupon cannot be used twice", async () => {
    const toy = await freshToy(api, { priceMinor: 12_000, stock: 10 });
    const before = (await api.svc.db.coupon.findUniqueOrThrow({ where: { code: "WELCOME10" } })).usedCount;
    const first = await placeTestOrder(api, "coupon1", { variantId: toy.variantId, coupon: "WELCOME10", paymentMethod: "COD", phone: "050-000-7777" });
    const order = await api.svc.db.order.findUniqueOrThrow({ where: { id: first.orderId } });
    expect(order.discountMinor).toBe(1200);
    expect((await api.svc.db.coupon.findUniqueOrThrow({ where: { code: "WELCOME10" } })).usedCount).toBe(before + 1);
    await expect(placeTestOrder(api, "coupon2", { variantId: toy.variantId, coupon: "WELCOME10", paymentMethod: "COD", phone: "050-000-7777" })).rejects.toThrow(/coupon/);
  });

  it("a gift card pays all or part, and its balance goes down", async () => {
    const owner = await ownerClient(api);
    await owner.post("/api/v1/admin/auth/confirm", { password: inject("ownerPassword") });
    const issued = await owner.post("/api/v1/admin/gift-cards", { amountMinor: 15_000 });
    expect(issued.status).toBe(201);
    const code = issued.body.code as string;
    const balance = await api.visitor().post("/api/v1/gift-cards/balance", { code });
    expect(balance.body.balanceMinor).toBe(15_000);

    const cheap = await freshToy(api, { priceMinor: 10_000 });
    const full = await placeTestOrder(api, "gift-full", { variantId: cheap.variantId, fulfilment: "PICKUP", giftCardCode: code });
    expect(full.totalMinor).toBe(0);
    expect(full.status).toBe("CONFIRMED");
    expect((await api.visitor().post("/api/v1/gift-cards/balance", { code })).body.balanceMinor).toBe(5_000);

    const dear = await freshToy(api, { priceMinor: 20_000 });
    const part = await placeTestOrder(api, "gift-part", { variantId: dear.variantId, fulfilment: "PICKUP", giftCardCode: code });
    expect(part.totalMinor).toBe(15_000);
    expect((await api.visitor().post("/api/v1/gift-cards/balance", { code })).body.balanceMinor).toBe(0);
    expect((await api.visitor().post("/api/v1/gift-cards/balance", { code: "AAAA-BBBB-CCCC-DDDD" })).status).toBe(400);
  });
});

describe("tracking", () => {
  it("opens with the key or with the phone, and not otherwise", async () => {
    const o = await placeTestOrder(api, "track", { paymentMethod: "COD", phone: "052-000-3333" });
    const stranger = api.visitor();
    expect((await stranger.get(o.track)).status).toBe(200);
    expect((await stranger.get(`/api/v1/orders/${o.number}?key=wrong-key-123`)).status).toBe(404);
    expect((await stranger.get(`/api/v1/orders/${o.number}`)).status).toBe(404);
    const byPhone = await stranger.post("/api/v1/orders/lookup", { number: o.number, phone: "0520003333" });
    expect(byPhone.status).toBe(200);
    expect(byPhone.body.timeline.length).toBeGreaterThan(2);
    expect((await stranger.post("/api/v1/orders/lookup", { number: o.number, phone: "0529999999" })).status).toBe(404);
  });
});
