import type { Request, Response } from "express";
import { Router } from "express";
import multer from "multer";
import { INTEREST_KEYS, normalizeBarcode, OCCASION_KEYS, pickText, SETTINGS_OF_USE, SKILL_KEYS, slugify, type LocalizedText, type Permission } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { audit } from "../../lib/audit";
import { badRequest, conflict, HttpError, notFound } from "../../lib/errors";
import { describeRoute, idParams, route } from "../../lib/http";
import { getSetting } from "../../lib/settings";
import { list, money, parseMoney, readSheet, toCsv, toXlsx, type SheetRow } from "../../lib/sheets";
import { storeDate } from "../../lib/time";
import { syncProduct } from "../catalog/serialize";
import { moveStock, publishStock, StockEffects } from "../inventory/service";
import { isLibraryToy } from "../../lib/toys";

const T = ["Admin: import & export"];

const PRODUCT_COLUMNS = ["slug", "status", "name_ar", "name_he", "name_en", "short_ar", "short_he", "short_en", "category", "brand", "age_min_months", "age_max_months", "interests", "skills", "setting", "occasions", "tags", "toy", "toy_variant", "sku", "barcode", "variant_ar", "variant_he", "variant_en", "price", "compare_at", "cost", "stock"];

interface PlannedVariant {
  sku: string;
  barcode: string | null;
  name: LocalizedText | null;
  toyVariant: string | null;
  priceMinor: number | null;
  compareAtMinor: number | null;
  costMinor: number | null;
  stock: number | null;
  existingId: string | null;
}
interface PlannedProduct {
  slug: string;
  existingId: string | null;
  fields: Record<string, unknown>;
  variants: PlannedVariant[];
}

/** Spreadsheet export (CSV / Excel) and checked imports: every import is previewed before it is applied. */
export function transferRoutes(svc: Services) {
  const r = Router();
  const db = svc.db;
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } });

  const need = (req: Request, ...perms: Permission[]) => {
    const s = req.ctx.staff;
    if (!s) throw new HttpError(401, "staff_unauthorized", "Sign in to the admin to continue");
    for (const p of perms) if (!s.permissions.has(p)) throw new HttpError(403, "forbidden", `This needs the ${p} permission`);
    return s;
  };

  async function send(res: Response, name: string, format: string, header: string[], rows: (string | number | null)[][], rtl: boolean) {
    const file = `${name}-${storeDate(svc.now())}.${format === "xlsx" ? "xlsx" : "csv"}`;
    res.setHeader("Content-Disposition", `attachment; filename="${file}"`);
    res.setHeader("Cache-Control", "no-store");
    if (format === "xlsx") res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").send(await toXlsx(name, header, rows, rtl));
    else res.type("text/csv; charset=utf-8").send(toCsv(header, rows));
  }

  // ── Export ──
  describeRoute({ method: "get", path: "/api/v1/admin/export/:kind", summary: "Download products, stock, orders or customers as CSV or Excel (?format=xlsx)", tags: T, access: "staff" } as never);
  r.get("/api/v1/admin/export/:kind", async (req, res, next) => {
    try {
      const kind = String(req.params.kind);
      const format = req.query.format === "xlsx" ? "xlsx" : "csv";
      const l = req.ctx.locale;
      const rtl = l !== "en";
      const s = need(req, "data.export");
      if (kind === "products") {
        need(req, "catalog.view");
        const costs = s.permissions.has("prices.edit");
        const rows = await db.productVariant.findMany({ where: { isActive: true }, orderBy: [{ product: { slug: "asc" } }, { sortOrder: "asc" }], include: { product: { include: { category: { select: { slug: true } }, brand: { select: { name: true } } } } }, take: 20_000 });
        const t = (v: unknown, k: "ar" | "he" | "en") => ((v ?? {}) as LocalizedText)[k] ?? "";
        return send(res, "products", format, costs ? PRODUCT_COLUMNS : PRODUCT_COLUMNS.filter((c) => c !== "cost"), rows.map((v) => {
          const p = v.product;
          const row = [p.slug, p.status, t(p.name, "ar"), t(p.name, "he"), t(p.name, "en"), t(p.shortDescription, "ar"), t(p.shortDescription, "he"), t(p.shortDescription, "en"), p.category?.slug ?? "", p.brand?.name ?? "", p.ageMinMonths, p.ageMaxMonths ?? "", p.interests.join("|"), p.skills.join("|"), p.settingOfUse, p.occasions.join("|"), p.tags.join("|"), p.modelToyId ?? "", v.toyVariant ?? "", v.sku, v.barcode ?? "", t(v.name, "ar"), t(v.name, "he"), t(v.name, "en"), money(v.priceMinor), money(v.compareAtMinor), money(v.costMinor), v.stock];
          if (!costs) row.splice(PRODUCT_COLUMNS.indexOf("cost"), 1);
          return row;
        }), rtl);
      }
      if (kind === "stock") {
        need(req, "inventory.view");
        const rows = await db.productVariant.findMany({ where: { isActive: true }, orderBy: { sku: "asc" }, include: { product: { select: { name: true } } }, take: 20_000 });
        return send(res, "stock", format, ["sku", "barcode", "name", "variant", "stock", "low_stock_at"], rows.map((v) => [v.sku, v.barcode ?? "", pickText(v.product.name as LocalizedText, l), pickText(v.name as LocalizedText, l), v.stock, v.lowStockAt ?? ""]), rtl);
      }
      if (kind === "orders") {
        need(req, "orders.view");
        const from = typeof req.query.from === "string" ? new Date(req.query.from) : new Date(svc.now().getTime() - 90 * 86_400_000);
        const rows = await db.order.findMany({ where: { createdAt: { gte: Number.isNaN(from.getTime()) ? undefined : from } }, orderBy: { createdAt: "desc" }, take: 20_000, include: { _count: { select: { items: true } } } });
        return send(res, "orders", format, ["number", "date", "status", "name", "phone", "email", "fulfilment", "payment", "items", "subtotal", "discount", "delivery", "cod_fee", "gift_wrap", "gift_card", "total_paid", "vat", "coupon"], rows.map((o) => [o.number, o.createdAt.toISOString(), o.status, o.name, o.phone, o.email ?? "", o.fulfilment, o.paymentMethod, o._count.items, money(o.subtotalMinor), money(o.discountMinor), money(o.deliveryMinor), money(o.codFeeMinor), money(o.giftWrapMinor), money(o.giftCardMinor), money(o.totalMinor), money(o.vatMinor), o.couponCode ?? ""]), rtl);
      }
      if (kind === "customers") {
        need(req, "customers.export");
        const rows = await db.customer.findMany({ orderBy: { createdAt: "desc" }, take: 50_000 });
        await audit(svc, req, { action: "customers.export", entity: "Customer", summary: `${rows.length} customers` });
        return send(res, "customers", format, ["name", "phone", "email", "language", "orders", "spent", "last_order", "marketing_ok", "tags", "since"], rows.map((c) => [c.name, c.phone ?? "", c.email ?? "", c.locale, c.ordersCount, money(c.spentMinor), c.lastOrderAt?.toISOString().slice(0, 10) ?? "", c.marketingOptIn ? "yes" : "no", c.tags.join("|"), c.createdAt.toISOString().slice(0, 10)]), rtl);
      }
      if (kind === "template") {
        return send(res, "products-template", format, PRODUCT_COLUMNS, [["wooden-train", "ACTIVE", "قطار خشبي", "רכבת עץ", "Wooden train", "", "", "", "vehicles", "", "36", "96", "vehicles|building", "fine-motor|imagination", "indoor", "birthday", "wood|train", "steam-train", "red", "TRAIN-RED", "", "أحمر", "אדום", "Red", "129.90", "", "60.00", "12"]], rtl);
      }
      throw notFound();
    } catch (err) {
      next(err);
    }
  });

  // ── Import: upload → preview ──
  describeRoute({ method: "post", path: "/api/v1/admin/import/:kind", summary: "Upload products or stock (CSV or Excel) and get a preview; nothing changes yet", tags: T, access: "staff", upload: ["file"], status: 201 } as never);
  r.post("/api/v1/admin/import/:kind", async (req, res, next) => {
    try {
      const kind = String(req.params.kind);
      if (kind !== "products" && kind !== "stock") throw notFound();
      const staff = need(req, "data.import", kind === "products" ? "catalog.edit" : "inventory.adjust");
      await new Promise<void>((resolve, reject) => upload.single("file")(req, res, (err: unknown) => (err ? reject(badRequest("upload_failed", "The file is too large (10 MB at most)")) : resolve())));
      if (!req.file) throw badRequest("no_file", "Choose a file");
      const rows = await readSheet(req.file.buffer, req.file.originalname);
      const plan = kind === "products" ? await planProducts(rows, staff.permissions.has("prices.edit")) : await planStock(rows);
      const job = await db.importJob.create({ data: { kind, fileName: req.file.originalname.slice(0, 200), status: plan.errors.length ? "HAS_ERRORS" : "PREVIEW", summary: { ...plan.summary, plan: plan.plan } as never, errors: plan.errors as never, createdById: staff.id } });
      res.status(201).json({ id: job.id, status: job.status, summary: plan.summary, errors: plan.errors.slice(0, 200), sample: plan.sample });
    } catch (err) {
      next(err);
    }
  });

  async function planProducts(rows: SheetRow[], canPrice: boolean) {
    const errors: { row: number; message: string }[] = [];
    const categories = await db.category.findMany({ select: { id: true, slug: true } });
    const bySlug = new Map<string, PlannedProduct>();
    const skus = new Set<string>();
    const existingVariants = new Map((await db.productVariant.findMany({ where: { sku: { in: rows.map((r) => r.sku ?? "").filter(Boolean) } }, select: { id: true, sku: true, productId: true, priceMinor: true, compareAtMinor: true } })).map((v) => [v.sku.toUpperCase(), v]));
    const existingProducts = new Map((await db.product.findMany({ where: { slug: { in: rows.map((r) => (r.slug || slugify(r.name_en || r.name_ar || r.name_he || ""))).filter(Boolean) } }, select: { id: true, slug: true } })).map((p) => [p.slug, p.id]));
    rows.forEach((row, i) => {
      const n = i + 2;
      const fail = (m: string) => errors.push({ row: n, message: m });
      const slug = (row.slug || slugify(row.name_en || row.name_ar || row.name_he || "")).toLowerCase();
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return fail("slug: use lower-case letters, numbers and dashes (or give an English name)");
      const sku = (row.sku ?? "").trim();
      if (sku.length < 2) return fail("sku is required");
      if (skus.has(sku.toUpperCase())) return fail(`sku ${sku} appears twice`);
      skus.add(sku.toUpperCase());
      const existingVariant = existingVariants.get(sku.toUpperCase());
      const existingId = existingProducts.get(slug) ?? null;
      if (existingVariant && existingVariant.productId !== existingId) return fail(`sku ${sku} belongs to another product`);
      let p = bySlug.get(slug);
      if (!p) {
        const fields: Record<string, unknown> = {};
        const name: LocalizedText = {};
        for (const k of ["ar", "he", "en"] as const) if (row[`name_${k}`]) name[k] = row[`name_${k}`]!.slice(0, 140);
        if (Object.keys(name).length) fields.name = name;
        else if (!existingId) return fail("a new product needs a name (name_ar, name_he or name_en)");
        const short: LocalizedText = {};
        for (const k of ["ar", "he", "en"] as const) if (row[`short_${k}`]) short[k] = row[`short_${k}`]!.slice(0, 300);
        if (Object.keys(short).length) fields.shortDescription = short;
        if (row.status) {
          const st = row.status.toUpperCase();
          if (!["DRAFT", "ACTIVE", "ARCHIVED"].includes(st)) return fail("status: DRAFT, ACTIVE or ARCHIVED");
          fields.status = st;
        }
        if (row.category) {
          const c = categories.find((x) => x.slug === row.category!.toLowerCase());
          if (!c) return fail(`category "${row.category}" does not exist (use its address, e.g. vehicles)`);
          fields.categoryId = c.id;
        }
        if (row.brand) fields.brandName = row.brand.slice(0, 80);
        for (const [col, key] of [["age_min_months", "ageMinMonths"], ["age_max_months", "ageMaxMonths"]] as const) {
          if (!row[col]) continue;
          const v = Number(row[col]);
          if (!Number.isInteger(v) || v < 0 || v > 1200) return fail(`${col}: a whole number of months`);
          fields[key] = v;
        }
        if (fields.ageMaxMonths !== undefined && (fields.ageMaxMonths as number) < ((fields.ageMinMonths as number) ?? 0)) return fail("age_max_months is below age_min_months");
        for (const [col, keys] of [["interests", INTEREST_KEYS], ["skills", SKILL_KEYS], ["occasions", OCCASION_KEYS]] as const) {
          if (!row[col]) continue;
          const vals = list(row[col]!);
          const bad = vals.filter((v) => !(keys as readonly string[]).includes(v));
          if (bad.length) return fail(`${col}: unknown ${bad.join(", ")} (known: ${keys.join(", ")})`);
          fields[col] = vals;
        }
        if (row.setting) {
          if (!(SETTINGS_OF_USE as readonly string[]).includes(row.setting)) return fail("setting: indoor, outdoor or both");
          fields.settingOfUse = row.setting;
        }
        if (row.tags) fields.tags = list(row.tags).slice(0, 30);
        if (row.toy) {
          if (!isLibraryToy(row.toy)) return fail("toy: a library toy id like train-engine");
          fields.modelToyId = row.toy;
        }
        p = { slug, existingId, fields, variants: [] };
        bySlug.set(slug, p);
      }
      const price = row.price ? parseMoney(row.price) : null;
      if (row.price && price === null) return fail("price: a number like 129.90");
      if (!existingVariant && price === null) return fail("a new variant needs a price");
      const compareAt = row.compare_at ? parseMoney(row.compare_at) : null;
      if (row.compare_at && compareAt === null) return fail("compare_at: a number like 159.90");
      const cost = row.cost ? parseMoney(row.cost) : null;
      if (row.cost && cost === null) return fail("cost: a number like 60.00");
      if ((price !== null && existingVariant && price !== existingVariant.priceMinor) || cost !== null) if (!canPrice) return fail("changing prices or costs needs the prices.edit permission");
      const barcode = row.barcode ? normalizeBarcode(row.barcode) : null;
      if (row.barcode && !barcode) return fail("barcode: the check digit is wrong");
      const stock = row.stock ? Number(row.stock) : null;
      if (row.stock && (!Number.isInteger(stock) || stock! < 0 || stock! > 100_000)) return fail("stock: a whole number");
      const name: LocalizedText = {};
      for (const k of ["ar", "he", "en"] as const) if (row[`variant_${k}`]) name[k] = row[`variant_${k}`]!.slice(0, 80);
      p.variants.push({ sku, barcode, name: Object.keys(name).length ? name : null, toyVariant: row.toy_variant || null, priceMinor: price, compareAtMinor: compareAt, costMinor: cost, stock, existingId: existingVariant?.id ?? null });
    });
    const plan = [...bySlug.values()];
    const summary = { rows: rows.length, newProducts: plan.filter((p) => !p.existingId).length, updatedProducts: plan.filter((p) => p.existingId).length, newVariants: plan.reduce((s, p) => s + p.variants.filter((v) => !v.existingId).length, 0), updatedVariants: plan.reduce((s, p) => s + p.variants.filter((v) => v.existingId).length, 0) };
    return { plan, summary, errors, sample: plan.slice(0, 10).map((p) => ({ slug: p.slug, isNew: !p.existingId, variants: p.variants.map((v) => v.sku) })) };
  }

  async function planStock(rows: SheetRow[]) {
    const errors: { row: number; message: string }[] = [];
    const codes = rows.map((r) => r.sku || r.barcode || "");
    const variants = await db.productVariant.findMany({ where: { OR: [{ sku: { in: codes, mode: "insensitive" } }, { barcode: { in: codes.map((c) => normalizeBarcode(c)).filter((c): c is string => Boolean(c)) } }] }, select: { id: true, sku: true, barcode: true, stock: true } });
    const plan: { variantId: string; sku: string; from: number; to: number }[] = [];
    const seen = new Set<string>();
    rows.forEach((row, i) => {
      const n = i + 2;
      const code = row.sku || row.barcode || "";
      const norm = normalizeBarcode(code);
      const v = variants.find((x) => x.sku.toLowerCase() === code.toLowerCase() || (norm && x.barcode === norm));
      if (!v) return errors.push({ row: n, message: `no product with sku or barcode "${code}"` });
      if (seen.has(v.id)) return errors.push({ row: n, message: `${v.sku} appears twice` });
      seen.add(v.id);
      const to = Number(row.stock ?? row.count ?? "");
      if (!Number.isInteger(to) || to < 0 || to > 100_000) return errors.push({ row: n, message: "stock: a whole number" });
      if (to !== v.stock) plan.push({ variantId: v.id, sku: v.sku, from: v.stock, to });
    });
    return { plan, summary: { rows: rows.length, changes: plan.length, unchanged: rows.length - plan.length - errors.length }, errors, sample: plan.slice(0, 20) };
  }

  // ── Import: apply a preview ──
  route(r, svc, { method: "post", path: "/api/v1/admin/import/:id/apply", summary: "Apply a previewed import (all rows or none)", tags: T, access: "staff", permission: "data.import", params: idParams }, async ({ req, params }) => {
    const job = await db.importJob.findUnique({ where: { id: params.id } });
    if (!job) throw notFound();
    if (job.status !== "PREVIEW") throw conflict("not_ready", job.status === "APPLIED" ? "This import was already applied" : "Fix the errors in the file and upload it again");
    if (svc.now().getTime() - job.createdAt.getTime() > 60 * 60_000) throw conflict("expired", "The preview is older than an hour. Upload the file again.");
    const staff = req.ctx.staff!;
    if (job.kind === "products" && !staff.permissions.has("catalog.edit")) throw new HttpError(403, "forbidden");
    if (job.kind === "stock" && !staff.permissions.has("inventory.adjust")) throw new HttpError(403, "forbidden");
    const claimed = await db.importJob.updateMany({ where: { id: job.id, status: "PREVIEW" }, data: { status: "APPLYING" } });
    if (claimed.count === 0) throw conflict("not_ready", "This import is already being applied");
    const notes = await getSetting(db, "notifications");
    const effects = new StockEffects();
    const summary = job.summary as { plan: unknown };
    try {
      await db.$transaction(
        async (tx) => {
          if (job.kind === "stock") {
            for (const line of (summary.plan as { variantId: string; to: number }[]).sort((a, b) => a.variantId.localeCompare(b.variantId))) {
              const [row] = await tx.$queryRaw<{ stock: number }[]>`SELECT "stock" FROM "ProductVariant" WHERE "id" = ${line.variantId} FOR UPDATE`;
              if (row) await moveStock(tx, effects, { variantId: line.variantId, delta: line.to - Number(row.stock), reason: "IMPORTED", note: job.fileName, actorId: staff.id }, notes.lowStockThreshold);
            }
            return;
          }
          for (const p of summary.plan as PlannedProduct[]) {
            const { brandName, ...fields } = p.fields as Record<string, unknown> & { brandName?: string };
            if (brandName) {
              const brand = (await tx.brand.findFirst({ where: { name: { equals: brandName, mode: "insensitive" } } })) ?? (await tx.brand.create({ data: { name: brandName, slug: `${slugify(brandName) || "brand"}-${Math.random().toString(36).slice(2, 6)}` } }));
              fields.brandId = brand.id;
            }
            if (fields.status === "ACTIVE" && !staff.permissions.has("catalog.publish")) delete fields.status;
            const product = p.existingId ? await tx.product.update({ where: { id: p.existingId }, data: fields as never }) : await tx.product.create({ data: { slug: p.slug, ...(fields as object), name: (fields.name ?? { en: p.slug }) as never } as never });
            if (fields.status === "ACTIVE" && !product.publishedAt) await tx.product.update({ where: { id: product.id }, data: { publishedAt: svc.now() } });
            const hasDefault = await tx.productVariant.count({ where: { productId: product.id, isDefault: true, isActive: true } });
            for (const [i, v] of p.variants.entries()) {
              const data = { barcode: v.barcode ?? undefined, name: (v.name ?? undefined) as never, toyVariant: v.toyVariant ?? undefined, priceMinor: v.priceMinor ?? undefined, compareAtMinor: v.compareAtMinor ?? undefined, costMinor: v.costMinor ?? undefined };
              const saved = v.existingId ? await tx.productVariant.update({ where: { id: v.existingId }, data: { ...data, isActive: true } }) : await tx.productVariant.create({ data: { ...data, sku: v.sku, productId: product.id, priceMinor: v.priceMinor ?? 0, isDefault: !hasDefault && i === 0, sortOrder: i } });
              if (v.stock !== null) await moveStock(tx, effects, { variantId: saved.id, delta: v.stock - saved.stock, reason: "IMPORTED", note: job.fileName, actorId: staff.id }, notes.lowStockThreshold);
            }
            await syncProduct(tx, product.id);
          }
        },
        { timeout: 120_000 },
      );
    } catch (err) {
      await db.importJob.update({ where: { id: job.id }, data: { status: "FAILED", errors: [{ row: 0, message: err instanceof Error ? err.message.slice(0, 300) : "failed" }] as never } });
      throw err instanceof HttpError ? err : badRequest("import_failed", "The import could not be applied; nothing was changed", { message: err instanceof Error ? err.message.slice(0, 300) : undefined });
    }
    await db.importJob.update({ where: { id: job.id }, data: { status: "APPLIED", appliedAt: svc.now() } });
    await publishStock(svc, effects);
    await audit(svc, req, { action: `import.${job.kind}`, entity: "ImportJob", entityId: job.id, summary: job.fileName });
    return { ok: true, summary: { ...(job.summary as object), plan: undefined } };
  });

  route(r, svc, { method: "get", path: "/api/v1/admin/imports", summary: "Recent imports", tags: T, access: "staff", permission: "data.import" }, async () => {
    const rows = await db.importJob.findMany({ orderBy: { createdAt: "desc" }, take: 30 });
    return rows.map((j) => ({ ...j, summary: { ...(j.summary as object), plan: undefined } }));
  });

  return r;
}

