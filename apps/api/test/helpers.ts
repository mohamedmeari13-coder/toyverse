import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { inject } from "vitest";
import { createApp } from "../src/app";
import { loadEnv } from "../src/config/env";
import type { RateLimiter } from "../src/lib/rate-limit";
import { registerJobs } from "../src/jobs";
import { syncProduct } from "../src/modules/catalog/serialize";
import { createServices } from "../src/services";

export const WEB = "http://localhost:3090";
export const OWNER_EMAIL = "owner@toyverse.test";

/** Never limits: most tests make many requests from one address. One test checks the real limiter. */
export const openLimiter: RateLimiter = {
  async hit() {
    return { ok: true, remaining: 999, retryAfterSeconds: 0 };
  },
  async reset() {},
};

/** A clock tests can move forward (elevation windows, payment holds, lead times). */
export function testClock(start = new Date()) {
  let t = start.getTime();
  return {
    now: () => new Date(t),
    advance(minutes: number) {
      t += minutes * 60_000;
    },
  };
}

/** The API on a random port, against the test database prepared in global-setup.ts. */
export async function startApi(opts: { now?: () => Date; limiter?: RateLimiter } = {}) {
  const env = loadEnv({
    ...process.env,
    NODE_ENV: "test",
    DATABASE_URL: inject("databaseUrl"),
    // PGlite runs a single Postgres session: one connection keeps requests from interleaving
    // (the API does the same for the development database). A real server gets a normal pool.
    DATABASE_POOL_MAX: inject("realPostgres") ? "10" : "1",
    LOCAL_STORAGE_DIR: inject("storageDir"),
    LOG_LEVEL: process.env.TEST_LOG_LEVEL ?? "silent",
    PAYMENT_PROVIDERS: "sandbox",
    RUN_WORKER: "false",
    PUBLIC_WEB_URL: WEB,
    API_PUBLIC_URL: "http://localhost:4090",
  });
  const svc = await createServices(env, { limiter: opts.limiter ?? openLimiter, ...(opts.now ? { now: opts.now } : {}) });
  registerJobs(svc);
  const app = createApp(svc);
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    svc,
    base,
    /** A browser-like visitor with its own cookies. */
    visitor: () => new Client(base),
    async close() {
      await new Promise((r) => server.close(r));
      await svc.close();
    },
  };
}

export interface Res<T = any> {
  status: number;
  body: T;
  headers: Headers;
}

/** Sends what the storefront sends: JSON, the X-Toyverse header and the shop's Origin, with a cookie jar. */
export class Client {
  cookies = new Map<string, string>();
  headers: Record<string, string> = { "X-Toyverse": "1", Origin: WEB };
  constructor(readonly base: string) {}

  async req<T = any>(method: string, path: string, body?: unknown, extra: Record<string, string> = {}): Promise<Res<T>> {
    const res = await fetch(this.base + path, {
      method,
      headers: {
        ...this.headers,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(this.cookies.size ? { Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ") } : {}),
        ...extra,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      redirect: "manual",
    });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(";");
      const i = pair!.indexOf("=");
      const name = pair!.slice(0, i);
      const value = pair!.slice(i + 1);
      if (!value || /max-age=0|expires=thu, 01 jan 1970/i.test(c)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      // not JSON (CSV and so on)
    }
    return { status: res.status, body: parsed as T, headers: res.headers };
  }
  get<T = any>(path: string, extra?: Record<string, string>) {
    return this.req<T>("GET", path, undefined, extra);
  }
  post<T = any>(path: string, body: unknown = {}, extra?: Record<string, string>) {
    return this.req<T>("POST", path, body, extra);
  }
  put<T = any>(path: string, body: unknown = {}, extra?: Record<string, string>) {
    return this.req<T>("PUT", path, body, extra);
  }
  patch<T = any>(path: string, body: unknown = {}, extra?: Record<string, string>) {
    return this.req<T>("PATCH", path, body, extra);
  }
  del<T = any>(path: string, extra?: Record<string, string>) {
    return this.req<T>("DELETE", path, undefined, extra);
  }
  /** A file upload (multipart form), as the admin's media library sends it. */
  async upload<T = any>(path: string, file: { name: string; type: string; bytes: Uint8Array }, fields: Record<string, string> = {}): Promise<Res<T>> {
    const form = new FormData();
    form.set("file", new Blob([file.bytes], { type: file.type }), file.name);
    for (const [k, v] of Object.entries(fields)) form.set(k, v);
    const res = await fetch(this.base + path, {
      method: "POST",
      headers: { ...this.headers, ...(this.cookies.size ? { Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ") } : {}) },
      body: form,
    });
    const text = await res.text();
    return { status: res.status, body: (text ? JSON.parse(text) : null) as T, headers: res.headers };
  }
}

/** Signs in to the admin as the seeded owner. A fresh sign-in may do sensitive things for 10 minutes. */
export async function ownerClient(api: { visitor(): Client }) {
  const c = api.visitor();
  const r = await c.post("/api/v1/admin/auth/login", { email: OWNER_EMAIL, password: inject("ownerPassword") });
  if (r.status !== 200) throw new Error(`owner sign-in failed: ${r.status} ${JSON.stringify(r.body)}`);
  return c;
}

export const idem = () => ({ "Idempotency-Key": `test-${crypto.randomUUID()}` });

export type Api = Awaited<ReturnType<typeof startApi>>;

/** Contact details of a test shopper (example.com: never a real mailbox; a number no one answers). */
export const contact = (tag: string, phone = "050-000-1234") => ({ name: `Test Buyer ${tag}`, email: `buyer-${tag}@example.com`, phone });

let made = 0;
/** A product of its own for one test, so tests never fight over the demo stock. */
export async function freshToy(api: Api, opts: { stock?: number; priceMinor?: number; ageMin?: number; safety?: string[]; interests?: string[]; categorySlug?: string; status?: "ACTIVE" | "DRAFT" } = {}) {
  const n = `${Date.now().toString(36)}${(made++).toString(36)}`;
  const db = api.svc.db;
  const category = await db.category.findUnique({ where: { slug: opts.categorySlug ?? "vehicles" } });
  const p = await db.product.create({
    data: {
      slug: `test-toy-${n}`,
      status: opts.status ?? "ACTIVE",
      name: { en: `Test toy ${n}`, ar: `لعبة تجربة ${n}`, he: `צעצוע בדיקה ${n}` },
      categoryId: category?.id ?? null,
      ageMinMonths: opts.ageMin ?? 36,
      safety: opts.safety ?? [],
      interests: opts.interests ?? ["vehicles"],
      modelToyId: "racing-car",
      variants: { create: { sku: `TEST-${n}`.toUpperCase(), priceMinor: opts.priceMinor ?? 10_000, stock: opts.stock ?? 10, isDefault: true, toyVariant: "red" } },
    },
    include: { variants: true },
  });
  await syncProduct(db, p.id);
  return { productId: p.id, slug: p.slug, variantId: p.variants[0]!.id, sku: p.variants[0]!.sku };
}

export const stockOf = async (api: Api, variantId: string) => (await api.svc.db.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stock;

/** A visitor puts a toy in the cart and places the order. */
export async function placeTestOrder(
  api: Api,
  tag: string,
  opts: { variantId?: string; quantity?: number; fulfilment?: "PICKUP" | "DELIVERY"; paymentMethod?: "ONLINE" | "COD" | "IN_STORE" | "WHATSAPP"; city?: string; giftCardCode?: string; coupon?: string; client?: Client; phone?: string } = {},
) {
  const c = opts.client ?? api.visitor();
  const variantId = opts.variantId ?? (await freshToy(api)).variantId;
  const add = await c.post("/api/v1/cart/items", { variantId, quantity: opts.quantity ?? 1 });
  if (add.status !== 201 && add.status !== 200) throw new Error(`add to cart: ${add.status} ${JSON.stringify(add.body)}`);
  if (opts.coupon) {
    const cp = await c.post("/api/v1/cart/coupon", { code: opts.coupon });
    if (cp.status !== 200) throw new Error(`coupon: ${cp.status} ${JSON.stringify(cp.body)}`);
  }
  const fulfilment = opts.fulfilment ?? "DELIVERY";
  const pickup = await api.svc.db.pickupLocation.findFirstOrThrow();
  const paymentMethod = opts.paymentMethod ?? (fulfilment === "PICKUP" ? "IN_STORE" : "ONLINE");
  const body = {
    contact: contact(tag, opts.phone),
    fulfilment,
    ...(fulfilment === "PICKUP" ? { pickupLocationId: pickup.id } : { address: { city: opts.city ?? "Haifa", street: "Test Street", building: "5" } }),
    paymentMethod,
    ...(paymentMethod === "ONLINE" ? { provider: "sandbox" } : {}),
    ...(opts.giftCardCode ? { giftCardCode: opts.giftCardCode } : {}),
  };
  const placed = await c.post("/api/v1/checkout", body, idem());
  if (placed.status !== 201) throw new Error(`checkout: ${placed.status} ${JSON.stringify(placed.body)}`);
  const next = placed.body.next as { kind: string; url?: string };
  const order = await api.svc.db.order.findUniqueOrThrow({ where: { number: placed.body.number } });
  return {
    c,
    variantId,
    orderId: order.id,
    number: placed.body.number as string,
    key: placed.body.key as string,
    status: placed.body.status as string,
    totalMinor: placed.body.totalMinor as number,
    next,
    paymentId: next.kind === "redirect" && next.url ? next.url.split("/sandbox-pay/")[1] : undefined,
    track: `/api/v1/orders/${placed.body.number}?key=${encodeURIComponent(placed.body.key)}`,
  };
}

/** Finishes a test payment the way the development payment page does. */
export function pay(c: Client, paymentId: string, outcome: "captured" | "failed" = "captured") {
  return c.post(`/api/v1/payments/sandbox/${paymentId}`, { outcome });
}
