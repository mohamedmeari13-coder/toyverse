import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { BUILT_IN_CATEGORIES, internalBarcode, PERMISSION_GROUPS, PERMISSION_LABELS, SETTING_KEYS, settingDefaults, SYSTEM_ROLES, type Locale, type Permission } from "@toyverse/shared";
import { toyCatalogue } from "@toyverse/toys3d";
import { loadEnv } from "../config/env";
import { hashPassword, randomToken } from "../lib/crypto";
import { nextValue } from "../lib/numbering";
import { repoRoot } from "../lib/root";
import { syncProduct } from "../modules/catalog/serialize";
import { placeOrder, type CheckoutInput } from "../modules/checkout/service";
import { moveStock, refreshInStock, StockEffects } from "../modules/inventory/service";
import { moveOrder } from "../modules/orders/service";
import { createServices } from "../services";
import { SEED_PAGES, SEED_TOYS } from "./seed-catalog";

/**
 * Prepares a store: permissions, roles, settings, the 8 categories with their 3D scenes, an owner
 * account, delivery zones, a pickup point and information pages; and unless --no-demo, a
 * demonstration catalogue (one product per library toy, with stock and barcodes), coupons, sets
 * and a month of orders placed through the real checkout. Safe to run again: it adds what is
 * missing and never overwrites what the owner changed.
 *
 *   --no-demo      structure only (use this for a real store)
 *   --if-new       do nothing when the database was already prepared (used by npm run dev)
 *   --no-pictures  accepted for compatibility (products are drawn from the 3D library)
 */
const ROOT = repoRoot(import.meta.url);
try {
  process.loadEnvFile(resolve(ROOT, ".env.local"));
} catch {
  // defaults apply
}

const args = new Set(process.argv.slice(2));
const withDemo = !args.has("--no-demo");
const env = loadEnv();
const svc = await createServices(env);
const db = svc.db;
const log = (msg: string) => console.log(`  ${msg}`);
const DAY = 86_400_000;
const NOW = new Date();

// A seeded random generator, so every run of the demo looks the same.
let seed = 20261224;
const rand = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length)]!;
const L = (en: string, ar: string, he: string) => ({ en, ar, he });

if (args.has("--if-new") && (await db.role.count()) > 0) {
  console.log("  store already prepared");
  await svc.close();
  process.exit(0);
}

async function permissions() {
  for (const [group, keys] of Object.entries(PERMISSION_GROUPS)) {
    for (const key of keys as readonly Permission[]) {
      await db.permission.upsert({ where: { key }, create: { key, group, label: PERMISSION_LABELS[key] }, update: { group, label: PERMISSION_LABELS[key] } });
    }
  }
  for (const [key, role] of Object.entries(SYSTEM_ROLES)) {
    const existing = await db.role.findUnique({ where: { key } });
    const row = existing ?? (await db.role.create({ data: { key, name: role.name, isSystem: true } }));
    // New roles get their starting permissions; the owner always keeps every permission, new ones too.
    if (!existing || key === "owner") await db.rolePermission.createMany({ data: role.permissions.map((p) => ({ roleId: row.id, permissionKey: p })), skipDuplicates: true });
  }
  log(`roles: ${Object.keys(SYSTEM_ROLES).join(", ")}`);
}

async function settings() {
  const demo: Record<string, unknown> = withDemo
    ? {
        store: { ...settingDefaults("store"), name: L("TOYVERSE Demo", "تويفيرس التجريبي", "טויוורס הדגמה"), city: L("Haifa", "حيفا", "חיפה"), hours: L("Sun–Thu 9:00–20:00, Fri 9:00–14:00", "الأحد–الخميس ٩:٠٠–٢٠:٠٠، الجمعة ٩:٠٠–١٤:٠٠", "א׳–ה׳ 9:00–20:00, ו׳ 9:00–14:00") },
        checkout: { ...settingDefaults("checkout"), cashOnDelivery: true, giftWrap: true, giftWrapMinor: 990 },
      }
    : {};
  let added = 0;
  for (const key of SETTING_KEYS) {
    if (await db.setting.findUnique({ where: { key } })) continue;
    await db.setting.create({ data: { key, value: (demo[key] ?? settingDefaults(key)) as never } });
    added++;
  }
  log(`settings: ${added} group(s) added`);
}

async function categories() {
  for (const [i, c] of BUILT_IN_CATEGORIES.entries()) {
    if (await db.category.findUnique({ where: { slug: c.slug } })) continue;
    await db.category.create({ data: { slug: c.slug, name: c.name, description: c.blurb, scene: c.scene, iconToy: c.icon, sortOrder: i } });
  }
  log(`categories: ${BUILT_IN_CATEGORIES.map((c) => c.slug).join(", ")}`);
}

async function owner() {
  const staff = await db.user.findFirst({ where: { kind: "STAFF" } });
  if (staff) {
    log("owner: staff accounts already exist, none added");
    return staff.id;
  }
  const email = (process.env.SEED_OWNER_EMAIL || "owner@toyverse.test").toLowerCase();
  const given = process.env.SEED_OWNER_PASSWORD;
  const password = given || `${randomToken(9)}-${randomToken(6)}`;
  const role = await db.role.findUniqueOrThrow({ where: { key: "owner" } });
  const user = await db.user.create({ data: { kind: "STAFF", email, name: "Store owner", passwordHash: await hashPassword(password), employee: { create: { jobTitle: "Owner", role: { connect: { id: role.id } } } } } });
  if (!given) {
    // The password goes to a git-ignored file, never to the screen.
    const file = resolve(ROOT, ".data/owner-login.txt");
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `Admin sign-in for this local store\naddress: ${env.PUBLIC_WEB_URL}/admin\nemail: ${email}\npassword: ${password}\n\nChange it after signing in (Admin > My account).\n`, { mode: 0o600 });
    log(`owner: ${email} (password saved in .data/owner-login.txt)`);
  } else log(`owner: ${email}`);
  return user.id;
}

async function zones() {
  if ((await db.deliveryZone.count()) > 0) return log("delivery: zones already set");
  await db.deliveryZone.createMany({
    data: [
      { name: L("Haifa and the Krayot", "حيفا والكريوت", "חיפה והקריות"), cities: ["Haifa", "حيفا", "חיפה", "Kiryat Ata", "كريات آتا", "קריית אתא", "Kiryat Bialik", "كريات بيالك", "קריית ביאליק", "Kiryat Motzkin", "كريات موتسكين", "קריית מוצקין", "Kiryat Yam", "كريات يام", "קריית ים", "Nesher", "نيشر", "נשר"], feeMinor: 2500, freeOverMinor: 25000, etaDaysMin: 1, etaDaysMax: 2, codAllowed: true, sortOrder: 0 },
      { name: L("The North", "الشمال", "הצפון"), cities: ["Nazareth", "الناصرة", "נצרת", "Shefa-Amr", "شفاعمرو", "שפרעם", "Akko", "عكا", "עכו", "Karmiel", "كرمئيل", "כרמיאל", "Nahariya", "نهاريا", "נהריה", "Afula", "العفولة", "עפולה", "Umm al-Fahm", "أم الفحم", "אום אל-פחם", "Sakhnin", "سخنين", "סח'נין", "Tamra", "طمرة", "טמרה"], feeMinor: 3500, freeOverMinor: 30000, etaDaysMin: 1, etaDaysMax: 3, codAllowed: true, sortOrder: 1 },
      { name: L("Rest of the country", "باقي البلاد", "שאר הארץ"), cities: ["*"], feeMinor: 4500, freeOverMinor: 40000, etaDaysMin: 2, etaDaysMax: 5, codAllowed: false, sortOrder: 2 },
    ],
  });
  if ((await db.pickupLocation.count()) === 0) {
    await db.pickupLocation.create({ data: { name: L("The shop", "المتجر", "החנות"), address: L("Shop address (set it in the admin)", "عنوان المتجر (يُضبط في لوحة الإدارة)", "כתובת החנות (מגדירים בניהול)"), hours: L("Sun–Thu 9:00–20:00, Fri 9:00–14:00", "الأحد–الخميس ٩:٠٠–٢٠:٠٠، الجمعة ٩:٠٠–١٤:٠٠", "א׳–ה׳ 9:00–20:00, ו׳ 9:00–14:00") } });
  }
  log("delivery: 3 zones and a pickup point");
}

async function pages() {
  let made = 0;
  for (const p of SEED_PAGES) {
    if (await db.page.findUnique({ where: { slug: p.slug } })) continue;
    await db.page.create({ data: { slug: p.slug, title: L(...p.title), body: L(...p.body) } });
    made++;
  }
  log(`pages: ${made} added`);
}

async function catalogue() {
  if ((await db.product.count()) > 0) return log("catalogue: products already exist");
  const toys = new Map(toyCatalogue().map((t) => [t.id, t]));
  const cats = new Map((await db.category.findMany()).map((c) => [c.slug, c.id]));
  const brand = await db.brand.upsert({ where: { slug: "toyverse-studio" }, create: { slug: "toyverse-studio", name: "Toyverse Studio" }, update: {} });
  const notes = await db.setting.findUnique({ where: { key: "notifications" } });
  const lowDefault = (notes?.value as { lowStockThreshold?: number } | null)?.lowStockThreshold ?? 3;
  let products = 0;
  let variants = 0;
  for (const [i, s] of SEED_TOYS.entries()) {
    const toy = toys.get(s.toy);
    if (!toy) throw new Error(`seed: unknown library toy ${s.toy}`);
    const effects = new StockEffects();
    await db.$transaction(async (tx) => {
      const p = await tx.product.create({
        data: {
          slug: s.toy,
          status: "ACTIVE",
          name: { ...toy.name },
          shortDescription: L(...s.short),
          categoryId: cats.get(s.category) ?? null,
          brandId: brand.id,
          ageMinMonths: s.ageMin,
          ageMaxMonths: s.ageMax ?? null,
          interests: s.interests,
          skills: s.skills,
          settingOfUse: s.setting,
          occasions: s.occasions,
          safety: s.safety ?? [],
          materials: s.materials,
          tags: s.tags ?? [],
          heightCm: toy.heightCm,
          pieces: s.pieces ?? null,
          modelToyId: toy.id,
          viewer: { autoRotate: true, exploded: true, hotspots: [] },
          isFeatured: Boolean(s.featured),
          isNew: Boolean(s.isNew),
          publishedAt: new Date(NOW.getTime() - (60 - i) * DAY),
        },
      });
      for (const [j, v] of toy.variants.entries()) {
        const sku = `${s.toy.toUpperCase()}-${v.key.toUpperCase()}`.slice(0, 60);
        const variant = await tx.productVariant.create({
          data: {
            productId: p.id,
            sku,
            barcode: internalBarcode(await nextValue(tx, "barcode")),
            name: { ...v.name },
            options: { color: v.swatch },
            toyVariant: v.key,
            priceMinor: Math.round(s.price * 100),
            compareAtMinor: s.compareAt ? Math.round(s.compareAt * 100) : null,
            costMinor: Math.round(s.price * 100 * 0.48),
            isDefault: j === 0,
            sortOrder: j,
          },
        });
        // Mostly in stock, a few running low, one now and then sold out.
        const r = rand();
        const units = r < 0.06 ? 0 : r < 0.2 ? 1 + Math.floor(rand() * 3) : 6 + Math.floor(rand() * 30);
        if (units) await moveStock(tx, effects, { variantId: variant.id, delta: units, reason: "RECEIVED", note: "Opening stock (demo)" }, lowDefault);
        variants++;
      }
      await syncProduct(tx, p.id);
    });
    await refreshInStock(db, [...effects.changed]);
    products++;
  }
  // Related toys: the same shelf, and train parts go together.
  const all = await db.product.findMany({ select: { id: true, slug: true, categoryId: true } });
  const bySlug = new Map(all.map((p) => [p.slug, p.id]));
  for (const p of all) {
    const same = all.filter((x) => x.categoryId === p.categoryId && x.id !== p.id).slice(0, 6);
    await db.productRelation.createMany({ data: same.map((x, i) => ({ productId: p.id, relatedId: x.id, kind: "RELATED", sortOrder: i })), skipDuplicates: true });
  }
  for (const [from, to] of [["train-engine", "train-wagon"], ["train-engine", "rail-track"], ["train-wagon", "rail-track"], ["dollhouse", "rag-doll"], ["mini-kitchen", "rag-doll"]] as const) {
    await db.productRelation.upsert({ where: { productId_relatedId: { productId: bySlug.get(from)!, relatedId: bySlug.get(to)! } }, create: { productId: bySlug.get(from)!, relatedId: bySlug.get(to)!, kind: "ACCESSORY" }, update: { kind: "ACCESSORY" } });
  }
  log(`catalogue: ${products} products, ${variants} variants with stock and barcodes`);
}

async function marketing() {
  if ((await db.coupon.count()) === 0) {
    await db.coupon.createMany({
      data: [
        { code: "WELCOME10", kind: "PERCENT", value: 10, minSubtotalMinor: 10000, maxDiscountMinor: 5000, perCustomerLimit: 1, description: L("10% off a first order over ₪100", "خصم ١٠٪ على أول طلب فوق ١٠٠ ₪", "10% הנחה על הזמנה ראשונה מעל ₪100") },
        { code: "FREESHIP", kind: "FREE_DELIVERY", value: 0, minSubtotalMinor: 15000, description: L("Free delivery over ₪150", "توصيل مجاني فوق ١٥٠ ₪", "משלוח חינם מעל ₪150") },
      ],
    });
  }
  if ((await db.bundle.count()) === 0) {
    const sets = [
      { slug: "first-year-gift-set", name: L("First-year gift set", "طقم هدية السنة الأولى", "מארז מתנה לשנה הראשונה"), description: L("A rattle, stacking rings and a soft bunny in one gift box.", "خشخيشة وحلقات ترتيب وأرنب ناعم في علبة هدية واحدة.", "רעשן, טבעות לערימה וארנב רך בקופסת מתנה אחת."), priceMinor: 13990, items: [["BABY-RATTLE", 1], ["STACKING-RINGS", 1], ["BUNNY-PLUSH", 1]] },
      { slug: "railway-starter", name: L("Railway starter set", "طقم السكة الأول", "ערכת רכבת למתחילים"), description: L("Steam engine, two wagons and 24 pieces of track.", "قاطرة بخارية وعربتان و٢٤ قطعة سكة.", "קטר קיטור, שני קרונות ו-24 חלקי מסילה."), priceMinor: 24990, items: [["TRAIN-ENGINE", 1], ["TRAIN-WAGON", 2], ["RAIL-TRACK", 1]] },
    ];
    for (const [i, s] of sets.entries()) {
      const items = [];
      for (const [prefix, quantity] of s.items as [string, number][]) {
        const variant = await db.productVariant.findFirst({ where: { sku: { startsWith: `${prefix}-` }, isDefault: true } });
        if (variant) items.push({ variantId: variant.id, quantity });
      }
      await db.bundle.create({ data: { slug: s.slug, name: s.name, description: s.description, priceMinor: s.priceMinor, sortOrder: i, items: { create: items } } });
    }
  }
  log("marketing: coupons WELCOME10 and FREESHIP, 2 sets");
}

/** A month of orders through the real cart and checkout, then moved along by the owner. */
async function orders(ownerId: string) {
  if ((await db.order.count()) > 0) return log("orders: already exist");
  const variants = await db.productVariant.findMany({ where: { isActive: true, stock: { gt: 3 } }, select: { id: true } });
  const pickup = await db.pickupLocation.findFirstOrThrow();
  // Cities whose zone takes cash on delivery (the demo orders pay that way).
  const cities = ["Haifa", "حيفا", "חיפה", "Nazareth", "الناصرة", "Akko", "נהריה"];
  const names = ["Demo customer A", "Demo customer B", "Demo customer C", "Demo customer D", "Demo customer E", "Demo customer F"];
  const locales: Locale[] = ["ar", "ar", "he", "he", "en"];
  let made = 0;
  for (let n = 0; n < 42; n++) {
    const days = Math.floor((n / 42) * 30);
    const guestToken = `demo-${randomToken(12)}`;
    const cart = await db.cart.create({ data: { guestToken } });
    const lines = 1 + Math.floor(rand() * 3);
    const chosen = new Set<string>();
    for (let k = 0; k < lines; k++) chosen.add(pick(variants).id);
    for (const variantId of chosen) await db.cartItem.create({ data: { cartId: cart.id, variantId, quantity: rand() < 0.8 ? 1 : 2 } });
    const delivery = rand() < 0.6;
    const who = n % names.length;
    const input: CheckoutInput = {
      fulfilment: delivery ? "DELIVERY" : "PICKUP",
      ...(delivery ? { address: { city: pick(cities), street: "Demo street", building: String(1 + (n % 40)) } } : { pickupLocationId: pickup.id }),
      paymentMethod: delivery ? "COD" : "IN_STORE",
      giftWrap: rand() < 0.25,
      contact: { name: names[who]!, phone: `050000${String(100 + who).padStart(4, "0")}`, email: `demo-${who}@example.com` },
    };
    try {
      const placed = await placeOrder(svc, { guestToken }, input, pick(locales));
      const order = await db.order.findUniqueOrThrow({ where: { number: placed.number } });
      const at = new Date(NOW.getTime() - days * DAY - Math.floor(rand() * 8) * 3_600_000);
      // Older orders are done; the newest wait for the shop, so the dashboard has work to show.
      if (days > 2) {
        await moveOrder(svc, order.id, "PREPARING", {}, ownerId);
        if (delivery) await moveOrder(svc, order.id, "OUT_FOR_DELIVERY", { courier: "Demo courier", notify: false }, ownerId);
        else await moveOrder(svc, order.id, "READY_FOR_PICKUP", { notify: false }, ownerId);
        await moveOrder(svc, order.id, "COMPLETED", { notify: false }, ownerId);
      } else if (days > 0) await moveOrder(svc, order.id, "PREPARING", { notify: false }, ownerId);
      await db.order.update({ where: { id: order.id }, data: { createdAt: at, ...(days > 2 ? { completedAt: new Date(at.getTime() + DAY), paidAt: new Date(at.getTime() + DAY) } : {}) } });
      await db.orderEvent.updateMany({ where: { orderId: order.id }, data: { createdAt: at } });
      made++;
    } catch (err) {
      log(`order ${n + 1} skipped: ${(err as Error).message} ${JSON.stringify((err as { details?: unknown }).details ?? "")}`);
    }
  }
  // Messages produced by demo activity are never sent.
  const quiet = await db.outboxMessage.updateMany({ where: { status: "PENDING", OR: [{ to: { endsWith: "@example.com" } }, { to: { startsWith: "+97250000" } }] }, data: { status: "SKIPPED", error: "Demo data" } });
  log(`orders: ${made} demo orders over 30 days (${quiet.count} demo messages not sent)`);
}

try {
  console.log(`Preparing the store${withDemo ? " with demonstration data" : ""}…`);
  await permissions();
  await settings();
  await categories();
  const ownerId = await owner();
  await zones();
  await pages();
  if (withDemo) {
    await catalogue();
    await marketing();
    await orders(ownerId);
  }
  console.log("Done.");
} finally {
  await svc.close();
}
