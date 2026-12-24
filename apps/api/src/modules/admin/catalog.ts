import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { formatMoney, INTEREST_KEYS, internalBarcode, localizedText, MATERIAL_KEYS, normalizeBarcode, OCCASION_KEYS, pickText, requiredLocalizedText, SAFETY_KEYS, SCENES, SETTINGS_OF_USE, SKILL_KEYS, slugify, type LocalizedText } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { audit } from "../../lib/audit";
import { ean13Svg } from "../../lib/barcode";
import { badRequest, conflict, HttpError, notFound } from "../../lib/errors";
import { describeRoute, idParams, ok, route } from "../../lib/http";
import { nextValue } from "../../lib/numbering";
import { getSetting } from "../../lib/settings";
import { mediaView, syncProduct } from "../catalog/serialize";
import { moveStock, publishStock, StockEffects } from "../inventory/service";
import { saveMedia } from "../media/service";
import { isLibraryToy } from "../../lib/toys";

const T = ["Admin: catalogue"];
const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lower-case letters, numbers and dashes").max(120);
const money = z.number().int().min(0).max(100_000_000);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const toyId = z.string().regex(/^[a-z0-9-]{2,60}$/).refine(isLibraryToy, "Not a toy in the 3D library");
const seo = z.object({ title: localizedText(70), description: localizedText(170) }).partial();

const variantBody = z.object({
  id: z.string().max(40).optional(),
  sku: z.string().trim().min(2).max(60),
  barcode: z.string().trim().max(20).nullable().optional(),
  name: localizedText(80).optional(),
  options: z.record(z.string().max(30), z.string().max(60)).default({}),
  toyVariant: z.string().regex(/^[a-z0-9-]{1,40}$/).nullable().optional(),
  modelMediaId: z.string().max(40).nullable().optional(),
  priceMinor: money,
  compareAtMinor: money.nullable().optional(),
  costMinor: money.optional(),
  /** New variants only: the opening stock. Later changes go through stock adjustments. */
  initialStock: z.number().int().min(0).max(100_000).optional(),
  lowStockAt: z.number().int().min(0).max(10_000).nullable().optional(),
  weightGrams: z.number().int().min(0).max(200_000).nullable().optional(),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

const productBody = z
  .object({
    slug,
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).default("DRAFT"),
    name: requiredLocalizedText(140),
    shortDescription: localizedText(300).optional(),
    description: localizedText(8000).optional(),
    categoryId: z.string().max(40).nullable().optional(),
    brandId: z.string().max(40).nullable().optional(),
    ageMinMonths: z.number().int().min(0).max(1200).default(0),
    ageMaxMonths: z.number().int().min(0).max(1200).nullable().optional(),
    interests: z.array(z.enum(INTEREST_KEYS as [string, ...string[]])).max(14).default([]),
    skills: z.array(z.enum(SKILL_KEYS as [string, ...string[]])).max(11).default([]),
    settingOfUse: z.enum(SETTINGS_OF_USE).default("indoor"),
    occasions: z.array(z.enum(OCCASION_KEYS as [string, ...string[]])).max(6).default([]),
    safety: z.array(z.enum(SAFETY_KEYS as [string, ...string[]])).max(12).default([]),
    materials: z.array(z.enum(MATERIAL_KEYS as [string, ...string[]])).max(10).default([]),
    tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
    widthCm: z.number().min(0).max(1000).nullable().optional(),
    heightCm: z.number().min(0).max(1000).nullable().optional(),
    depthCm: z.number().min(0).max(1000).nullable().optional(),
    weightGrams: z.number().int().min(0).max(200_000).nullable().optional(),
    pieces: z.number().int().min(1).max(100_000).nullable().optional(),
    modelToyId: toyId.nullable().optional(),
    modelMediaId: z.string().max(40).nullable().optional(),
    viewer: z
      .object({
        autoRotate: z.boolean().default(true),
        background: hex.nullable().optional(),
        exploded: z.boolean().default(true),
        hotspots: z.array(z.object({ part: z.string().max(60), label: requiredLocalizedText(80) })).max(12).default([]),
      })
      .optional(),
    arEnabled: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    isNew: z.boolean().default(false),
    giftWrapAvailable: z.boolean().default(true),
    seo: seo.optional(),
    variants: z.array(variantBody).min(1).max(60),
    media: z.array(z.object({ mediaId: z.string().max(40), variantId: z.string().max(40).nullable().optional() })).max(40).default([]),
    related: z.array(z.object({ productId: z.string().max(40), kind: z.enum(["RELATED", "ACCESSORY"]).default("RELATED") })).max(24).default([]),
  })
  .refine((b) => b.ageMaxMonths == null || b.ageMaxMonths >= b.ageMinMonths, { message: "The upper age must be at least the lower age", path: ["ageMaxMonths"] });
type ProductBody = z.infer<typeof productBody>;

/** Products, variants, barcodes, categories, brands, bundles, reviews and the media library. */
export function catalogAdminRoutes(svc: Services) {
  const r = Router();
  const db = svc.db;
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 40 * 1024 * 1024, files: 1 } });

  route(
    r,
    svc,
    {
      method: "get",
      path: "/api/v1/admin/products",
      summary: "Products with stock and price",
      tags: T,
      access: "staff",
      permission: "catalog.view",
      query: z.object({ q: z.string().max(100).optional(), status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional(), categoryId: z.string().max(40).optional(), stock: z.enum(["out", "low"]).optional(), has3d: z.coerce.boolean().optional(), page: z.coerce.number().int().min(1).max(1000).default(1) }),
    },
    async ({ req, query }) => {
      const notes = await getSetting(db, "notifications");
      const q = query.q?.trim();
      const where = {
        status: query.status,
        categoryId: query.categoryId,
        ...(q ? { OR: [{ slug: { contains: q.toLowerCase() } }, { searchDoc: { contains: q.toLowerCase() } }, { variants: { some: { OR: [{ sku: { contains: q, mode: "insensitive" as const } }, { barcode: q }] } } }] } : {}),
        ...(query.stock === "out" ? { variants: { some: { isActive: true, stock: 0 } } } : query.stock === "low" ? { variants: { some: { isActive: true, stock: { gt: 0, lte: notes.lowStockThreshold } } } } : {}),
        ...(query.has3d ? { OR: [{ modelToyId: { not: null } }, { modelMediaId: { not: null } }] } : {}),
      };
      const [total, rows] = await Promise.all([
        db.product.count({ where }),
        db.product.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (query.page - 1) * 30, take: 30, include: { category: { select: { name: true } }, variants: { where: { isActive: true }, orderBy: { sortOrder: "asc" } }, media: { include: { media: true }, orderBy: { sortOrder: "asc" }, take: 1 } } }),
      ]);
      return {
        total,
        pages: Math.ceil(total / 30),
        rows: rows.map((p) => ({
          id: p.id,
          slug: p.slug,
          name: pickText(p.name as LocalizedText, req.ctx.locale),
          status: p.status,
          category: p.category ? pickText(p.category.name as LocalizedText, req.ctx.locale) : null,
          priceMinor: p.priceMinor,
          stock: p.variants.reduce((s, v) => s + v.stock, 0),
          low: p.variants.some((v) => v.stock <= (v.lowStockAt ?? notes.lowStockThreshold)),
          variants: p.variants.length,
          toy: p.modelToyId,
          hasUpload: Boolean(p.modelMediaId),
          image: mediaView(svc, p.media[0]?.media, req.ctx.locale),
          salesCount: p.salesCount,
          updatedAt: p.updatedAt,
        })),
      };
    },
  );

  route(r, svc, { method: "get", path: "/api/v1/admin/products/:id", summary: "One product for editing", tags: T, access: "staff", permission: "catalog.view", params: idParams }, async ({ req, params }) => {
    const p = await db.product.findUnique({
      where: { id: params.id },
      include: { variants: { orderBy: { sortOrder: "asc" }, include: { modelMedia: true } }, media: { include: { media: true }, orderBy: { sortOrder: "asc" } }, relations: true, modelMedia: true },
    });
    if (!p) throw notFound();
    const costs = req.ctx.staff!.permissions.has("prices.edit");
    return {
      ...p,
      searchDoc: undefined,
      variants: p.variants.map((v) => ({ ...v, costMinor: costs ? v.costMinor : undefined, model: v.modelMedia ? { id: v.modelMedia.id, url: svc.storage.publicUrl(v.modelMedia.storageKey), meta: v.modelMedia.meta } : null, modelMedia: undefined })),
      media: p.media.map((m) => ({ mediaId: m.mediaId, variantId: m.variantId, kind: m.media.kind, url: svc.storage.publicUrl(m.media.storageKey), image: mediaView(svc, m.media, req.ctx.locale) })),
      related: p.relations.map((x) => ({ productId: x.relatedId, kind: x.kind })),
      model: p.modelMedia ? { id: p.modelMedia.id, url: svc.storage.publicUrl(p.modelMedia.storageKey), meta: p.modelMedia.meta, originalName: p.modelMedia.originalName } : null,
      modelMedia: undefined,
    };
  });

  async function saveProduct(req: Parameters<Parameters<typeof route>[3]>[0]["req"], body: ProductBody, id?: string) {
    const perms = req.ctx.staff!.permissions;
    if (body.variants.filter((v) => v.isDefault).length > 1) throw badRequest("one_default", "Only one variant can be the default");
    if (!body.variants.some((v) => v.isDefault)) body.variants[0]!.isDefault = true;
    const skus = body.variants.map((v) => v.sku.toUpperCase());
    if (new Set(skus).size !== skus.length) throw badRequest("duplicate_sku", "Two variants have the same SKU");
    const existing = id ? await db.product.findUnique({ where: { id }, include: { variants: true } }) : null;
    if (id && !existing) throw notFound();
    if (body.status !== (existing?.status ?? "DRAFT") && (body.status === "ACTIVE" || existing?.status === "ACTIVE") && !perms.has("catalog.publish")) throw new HttpError(403, "forbidden", "Publishing or hiding products needs the catalog.publish permission");
    for (const v of body.variants) {
      const before = existing?.variants.find((x) => x.id === v.id);
      const priceChanged = !before || before.priceMinor !== v.priceMinor || before.compareAtMinor !== (v.compareAtMinor ?? null) || (v.costMinor !== undefined && v.costMinor !== before.costMinor);
      if (priceChanged && existing && !perms.has("prices.edit")) throw new HttpError(403, "forbidden", "Changing prices needs the prices.edit permission");
      if (v.compareAtMinor != null && v.compareAtMinor <= v.priceMinor) v.compareAtMinor = null;
      if (v.barcode) {
        const norm = normalizeBarcode(v.barcode);
        if (!norm) throw badRequest("bad_barcode", `${v.sku}: the barcode's check digit is wrong`);
        v.barcode = norm;
      }
    }
    const models = [body.modelMediaId, ...body.variants.map((v) => v.modelMediaId)].filter((x): x is string => Boolean(x));
    if (models.length) {
      const found = await db.media.count({ where: { id: { in: models }, kind: "MODEL" } });
      if (found !== new Set(models).size) throw badRequest("bad_model", "Choose an uploaded 3D model (GLB)");
    }
    const notes = await getSetting(db, "notifications");
    const effects = new StockEffects();
    const productId = await db.$transaction(
      async (tx) => {
        const data = {
          slug: body.slug,
          status: body.status,
          name: body.name as never,
          shortDescription: (body.shortDescription ?? undefined) as never,
          description: (body.description ?? undefined) as never,
          categoryId: body.categoryId ?? null,
          brandId: body.brandId ?? null,
          ageMinMonths: body.ageMinMonths,
          ageMaxMonths: body.ageMaxMonths ?? null,
          interests: body.interests,
          skills: body.skills,
          settingOfUse: body.settingOfUse,
          occasions: body.occasions,
          safety: body.safety,
          materials: body.materials,
          tags: body.tags,
          widthCm: body.widthCm ?? null,
          heightCm: body.heightCm ?? null,
          depthCm: body.depthCm ?? null,
          weightGrams: body.weightGrams ?? null,
          pieces: body.pieces ?? null,
          modelToyId: body.modelToyId ?? null,
          modelMediaId: body.modelMediaId ?? null,
          viewer: (body.viewer ?? undefined) as never,
          arEnabled: body.arEnabled,
          isFeatured: body.isFeatured,
          isNew: body.isNew,
          giftWrapAvailable: body.giftWrapAvailable,
          seo: (body.seo ?? undefined) as never,
          publishedAt: body.status === "ACTIVE" ? (existing?.publishedAt ?? svc.now()) : (existing?.publishedAt ?? null),
        };
        const p = existing ? await tx.product.update({ where: { id: existing.id }, data }) : await tx.product.create({ data });
        const keep = body.variants.map((v) => v.id).filter((x): x is string => Boolean(x));
        // Variants that were sold stay in old orders: they are switched off, not deleted.
        for (const old of existing?.variants ?? []) if (!keep.includes(old.id)) await tx.productVariant.update({ where: { id: old.id }, data: { isActive: false, isDefault: false } });
        await tx.productVariant.updateMany({ where: { productId: p.id }, data: { isDefault: false } });
        for (const [i, v] of body.variants.entries()) {
          const before = existing?.variants.find((x) => x.id === v.id);
          if (v.id && !before) throw badRequest("bad_variant", `${v.sku}: this variant belongs to another product`);
          const vdata = {
            sku: v.sku,
            barcode: v.barcode || null,
            name: (v.name ?? undefined) as never,
            options: v.options as never,
            toyVariant: v.toyVariant ?? null,
            modelMediaId: v.modelMediaId ?? null,
            priceMinor: v.priceMinor,
            compareAtMinor: v.compareAtMinor ?? null,
            lowStockAt: v.lowStockAt ?? null,
            weightGrams: v.weightGrams ?? null,
            isDefault: v.isDefault,
            isActive: v.isActive,
            sortOrder: i,
            ...(v.costMinor !== undefined ? { costMinor: v.costMinor } : {}),
          };
          if (before) await tx.productVariant.update({ where: { id: before.id }, data: vdata });
          else {
            const created = await tx.productVariant.create({ data: { ...vdata, productId: p.id } });
            if (v.initialStock) await moveStock(tx, effects, { variantId: created.id, delta: v.initialStock, reason: "RECEIVED", note: "Opening stock", actorId: req.ctx.staff!.id }, notes.lowStockThreshold);
          }
        }
        await tx.productMedia.deleteMany({ where: { productId: p.id } });
        for (const [i, m] of body.media.entries()) await tx.productMedia.create({ data: { productId: p.id, mediaId: m.mediaId, variantId: m.variantId ?? null, sortOrder: i } });
        await tx.productRelation.deleteMany({ where: { productId: p.id } });
        for (const [i, rel] of body.related.entries()) if (rel.productId !== p.id) await tx.productRelation.create({ data: { productId: p.id, relatedId: rel.productId, kind: rel.kind, sortOrder: i } });
        await syncProduct(tx, p.id);
        return p.id;
      },
      { timeout: 30_000 },
    );
    await publishStock(svc, effects);
    await audit(svc, req, { action: existing ? "product.update" : "product.create", entity: "Product", entityId: productId, summary: `${body.slug} (${body.status})` });
    return { id: productId };
  }

  route(r, svc, { method: "post", path: "/api/v1/admin/products", summary: "Create a product with its variants, media and 3D model", tags: T, access: "staff", permission: "catalog.edit", body: productBody, status: 201 }, async ({ req, body }) => {
    if (await db.product.findUnique({ where: { slug: body.slug } })) throw conflict("slug_taken", "Another product already uses this address");
    return saveProduct(req, body);
  });
  route(r, svc, { method: "put", path: "/api/v1/admin/products/:id", summary: "Save a product", tags: T, access: "staff", permission: "catalog.edit", params: idParams, body: productBody }, async ({ req, params, body }) => {
    const other = await db.product.findUnique({ where: { slug: body.slug }, select: { id: true } });
    if (other && other.id !== params.id) throw conflict("slug_taken", "Another product already uses this address");
    return saveProduct(req, body, params.id);
  });

  route(r, svc, { method: "post", path: "/api/v1/admin/products/:id/duplicate", summary: "Copy a product as a draft (new SKUs, no stock)", tags: T, access: "staff", permission: "catalog.edit", params: idParams, status: 201 }, async ({ req, params }) => {
    const p = await db.product.findUnique({ where: { id: params.id }, include: { variants: { where: { isActive: true } }, media: true } });
    if (!p) throw notFound();
    let n = 2;
    while (await db.product.findUnique({ where: { slug: `${p.slug}-${n}` } })) n++;
    const copy = await db.$transaction(async (tx) => {
      const { id: _id, createdAt: _c, updatedAt: _u, variants, media, searchDoc: _s, ratingAvg: _r, ratingCount: _rc, salesCount: _sc, publishedAt: _p, ...rest } = p;
      const c = await tx.product.create({ data: { ...rest, slug: `${p.slug}-${n}`, status: "DRAFT", name: rest.name as never, shortDescription: (rest.shortDescription ?? undefined) as never, description: (rest.description ?? undefined) as never, viewer: (rest.viewer ?? undefined) as never, seo: (rest.seo ?? undefined) as never } });
      for (const v of variants) {
        let sku = `${v.sku}-${n}`;
        while (await tx.productVariant.findUnique({ where: { sku } })) sku += "X";
        await tx.productVariant.create({ data: { productId: c.id, sku, name: (v.name ?? undefined) as never, options: (v.options ?? undefined) as never, toyVariant: v.toyVariant, modelMediaId: v.modelMediaId, priceMinor: v.priceMinor, compareAtMinor: v.compareAtMinor, costMinor: v.costMinor, lowStockAt: v.lowStockAt, weightGrams: v.weightGrams, isDefault: v.isDefault, sortOrder: v.sortOrder } });
      }
      for (const m of media) await tx.productMedia.create({ data: { productId: c.id, mediaId: m.mediaId, sortOrder: m.sortOrder } });
      await syncProduct(tx, c.id);
      return c;
    });
    await audit(svc, req, { action: "product.duplicate", entity: "Product", entityId: copy.id, summary: `${p.slug} → ${copy.slug}` });
    return { id: copy.id, slug: copy.slug };
  });

  route(r, svc, { method: "post", path: "/api/v1/admin/products/bulk", summary: "Publish, hide, archive or feature several products at once", tags: T, access: "staff", permission: "catalog.publish", body: z.object({ ids: z.array(z.string().max(40)).min(1).max(200), action: z.enum(["publish", "draft", "archive", "feature", "unfeature"]) }) }, async ({ req, body }) => {
    const data = body.action === "publish" ? { status: "ACTIVE" as const } : body.action === "draft" ? { status: "DRAFT" as const } : body.action === "archive" ? { status: "ARCHIVED" as const } : { isFeatured: body.action === "feature" };
    const res = await db.product.updateMany({ where: { id: { in: body.ids } }, data });
    if (body.action === "publish") await db.product.updateMany({ where: { id: { in: body.ids }, publishedAt: null }, data: { publishedAt: svc.now() } });
    await audit(svc, req, { action: `product.bulk.${body.action}`, entity: "Product", summary: `${res.count} products` });
    return { count: res.count };
  });

  route(r, svc, { method: "get", path: "/api/v1/admin/slug", summary: "A free web address for a name", tags: T, access: "staff", permission: "catalog.edit", query: z.object({ name: z.string().max(200), kind: z.enum(["product", "category", "bundle"]).default("product") }) }, async ({ query }) => {
    const base = slugify(query.name) || "toy";
    const taken = async (s: string) => (query.kind === "product" ? db.product.findUnique({ where: { slug: s } }) : query.kind === "category" ? db.category.findUnique({ where: { slug: s } }) : db.bundle.findUnique({ where: { slug: s } }));
    let s = base;
    for (let i = 2; await taken(s); i++) s = `${base}-${i}`;
    return { slug: s };
  });

  // ── Barcodes and labels ──
  route(r, svc, { method: "post", path: "/api/v1/admin/variants/:id/barcode", summary: "Give a variant an internal EAN-13 barcode (prefix 29)", tags: T, access: "staff", permission: ["catalog.edit", "inventory.adjust"], params: idParams }, async ({ req, params }) => {
    const v = await db.productVariant.findUnique({ where: { id: params.id } });
    if (!v) throw notFound();
    if (v.barcode) return { barcode: v.barcode };
    const barcode = await db.$transaction(async (tx) => {
      for (;;) {
        const code = internalBarcode(await nextValue(tx, "barcode"));
        if (!(await tx.productVariant.findUnique({ where: { barcode: code } }))) {
          await tx.productVariant.update({ where: { id: v.id }, data: { barcode: code } });
          return code;
        }
      }
    });
    await syncProduct(db, v.productId);
    await audit(svc, req, { action: "variant.barcode", entity: "ProductVariant", entityId: v.id, summary: barcode });
    return { barcode };
  });

  route(r, svc, { method: "get", path: "/api/v1/admin/barcode/:code", summary: "Find a variant by scanning its barcode or typing its SKU", tags: T, access: "staff", permission: ["catalog.view", "inventory.view"], params: z.object({ code: z.string().trim().min(2).max(60) }) }, async ({ req, params }) => {
    const code = normalizeBarcode(params.code) ?? params.code;
    const v = await db.productVariant.findFirst({ where: { OR: [{ barcode: code }, { sku: { equals: params.code, mode: "insensitive" } }] }, include: { product: { select: { id: true, name: true, slug: true } } } });
    if (!v) throw notFound("barcode_unknown", "No product has this barcode");
    return { variantId: v.id, sku: v.sku, barcode: v.barcode, stock: v.stock, priceMinor: v.priceMinor, product: { id: v.product.id, slug: v.product.slug, name: pickText(v.product.name as LocalizedText, req.ctx.locale) }, variant: pickText(v.name as LocalizedText, req.ctx.locale) };
  });

  // Printable shelf and box labels with EAN-13 bars.
  r.get("/api/v1/admin/labels", async (req, res, next) => {
    try {
      const staff = req.ctx.staff;
      if (!staff) throw new HttpError(401, "staff_unauthorized", "Sign in to the admin to continue");
      if (!staff.permissions.has("inventory.view") && !staff.permissions.has("catalog.view")) throw new HttpError(403, "forbidden");
      const ids = String(req.query.ids ?? "").split(",").filter(Boolean).slice(0, 200);
      const copies = Math.min(Math.max(Number(req.query.copies) || 1, 1), 50);
      const locale = req.ctx.locale;
      const variants = await db.productVariant.findMany({ where: { id: { in: ids } }, include: { product: { select: { name: true, ageMinMonths: true } } } });
      const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
      const labels = variants.flatMap((v) =>
        Array.from({ length: copies }, () => `<div class="l"><b>${esc(pickText(v.product.name as LocalizedText, locale))}</b><small>${esc(pickText(v.name as LocalizedText, locale))}</small><strong>${esc(formatMoney(v.priceMinor, "ILS", locale))}</strong>${v.barcode ? ean13Svg(v.barcode, { module: 1.4, height: 38 }) : `<em>${esc(v.sku)}</em>`}</div>`),
      );
      res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:");
      res.type("html").send(`<!doctype html><html dir="${locale === "en" ? "ltr" : "rtl"}" lang="${locale}"><meta charset="utf-8"><title>Labels</title><style>body{font-family:Arial,sans-serif;margin:8mm}.g{display:grid;grid-template-columns:repeat(3,62mm);gap:3mm}.l{border:1px dashed #bbb;padding:2mm;height:36mm;display:flex;flex-direction:column;gap:1mm;overflow:hidden}.l b{font-size:10pt}.l small{font-size:8pt;color:#444}.l strong{font-size:13pt}svg{max-width:100%;height:auto}@media print{button{display:none}.l{border-color:#fff}}</style><button onclick="print()">Print</button><div class="g">${labels.join("")}</div></html>`);
    } catch (err) {
      next(err);
    }
  });

  // ── Categories and brands ──
  const categoryBody = z.object({
    slug,
    parentId: z.string().max(40).nullable().optional(),
    name: requiredLocalizedText(80),
    description: localizedText(2000).optional(),
    scene: z.enum(SCENES).default("playground"),
    iconToy: toyId.nullable().optional(),
    color: hex.nullable().optional(),
    imageId: z.string().max(40).nullable().optional(),
    sortOrder: z.number().int().min(0).max(10_000).default(0),
    isVisible: z.boolean().default(true),
    seo: seo.optional(),
  });
  const categoryData = (b: z.infer<typeof categoryBody>) => ({ ...b, name: b.name as never, description: (b.description ?? undefined) as never, seo: (b.seo ?? undefined) as never, parentId: b.parentId ?? null, iconToy: b.iconToy ?? null, color: b.color ?? null, imageId: b.imageId ?? null });
  route(r, svc, { method: "get", path: "/api/v1/admin/categories", summary: "All categories", tags: T, access: "staff" }, async () => db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { slug: "asc" }], include: { _count: { select: { products: true } } } }));
  route(r, svc, { method: "post", path: "/api/v1/admin/categories", summary: "Add a category with its 3D scene", tags: T, access: "staff", permission: "catalog.edit", body: categoryBody, status: 201 }, async ({ req, body }) => {
    if (await db.category.findUnique({ where: { slug: body.slug } })) throw conflict("slug_taken", "Another category already uses this address");
    const c = await db.category.create({ data: categoryData(body) });
    await audit(svc, req, { action: "category.create", entity: "Category", entityId: c.id, summary: body.slug });
    return { id: c.id };
  });
  route(r, svc, { method: "put", path: "/api/v1/admin/categories/:id", summary: "Edit a category", tags: T, access: "staff", permission: "catalog.edit", params: idParams, body: categoryBody }, async ({ req, params, body }) => {
    if (body.parentId === params.id) throw badRequest("bad_parent", "A category cannot be inside itself");
    for (let at = body.parentId ?? null, hops = 0; at && hops < 20; hops++) {
      if (at === params.id) throw badRequest("bad_parent", "A category cannot be inside one of its own sub-categories");
      at = (await db.category.findUnique({ where: { id: at }, select: { parentId: true } }))?.parentId ?? null;
    }
    await db.category.update({ where: { id: params.id }, data: categoryData(body) });
    await audit(svc, req, { action: "category.update", entity: "Category", entityId: params.id, summary: body.slug });
    return ok;
  });
  route(r, svc, { method: "delete", path: "/api/v1/admin/categories/:id", summary: "Delete an empty category", tags: T, access: "staff", permission: "catalog.edit", params: idParams }, async ({ req, params }) => {
    const c = await db.category.findUnique({ where: { id: params.id }, include: { _count: { select: { products: true, children: true } } } });
    if (!c) throw notFound();
    if (c._count.products || c._count.children) throw conflict("not_empty", "Move its products and sub-categories first");
    await db.category.delete({ where: { id: c.id } });
    await audit(svc, req, { action: "category.delete", entity: "Category", entityId: c.id, summary: c.slug });
    return ok;
  });
  route(r, svc, { method: "post", path: "/api/v1/admin/categories/order", summary: "Save the order of categories", tags: T, access: "staff", permission: "catalog.edit", body: z.object({ ids: z.array(z.string().max(40)).max(200) }) }, async ({ body }) => {
    await db.$transaction(body.ids.map((id, i) => db.category.update({ where: { id }, data: { sortOrder: i } })));
    return ok;
  });

  const brandBody = z.object({ slug, name: z.string().trim().min(1).max(80), logoId: z.string().max(40).nullable().optional() });
  route(r, svc, { method: "get", path: "/api/v1/admin/brands", summary: "All brands", tags: T, access: "staff" }, async () => db.brand.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { products: true } } } }));
  route(r, svc, { method: "post", path: "/api/v1/admin/brands", summary: "Add a brand", tags: T, access: "staff", permission: "catalog.edit", body: brandBody, status: 201 }, async ({ req, body }) => {
    const b = await db.brand.create({ data: { ...body, logoId: body.logoId ?? null } });
    await audit(svc, req, { action: "brand.create", entity: "Brand", entityId: b.id, summary: body.slug });
    return { id: b.id };
  });
  route(r, svc, { method: "put", path: "/api/v1/admin/brands/:id", summary: "Edit a brand", tags: T, access: "staff", permission: "catalog.edit", params: idParams, body: brandBody }, async ({ req, params, body }) => {
    await db.brand.update({ where: { id: params.id }, data: { ...body, logoId: body.logoId ?? null } });
    await audit(svc, req, { action: "brand.update", entity: "Brand", entityId: params.id, summary: body.slug });
    return ok;
  });

  // ── Bundles (sets sold together at one price) ──
  const bundleBody = z.object({
    slug,
    name: requiredLocalizedText(120),
    description: localizedText(2000).optional(),
    priceMinor: money,
    imageId: z.string().max(40).nullable().optional(),
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().min(0).max(10_000).default(0),
    items: z.array(z.object({ variantId: z.string().max(40), quantity: z.number().int().min(1).max(20) })).min(2).max(12),
  });
  route(r, svc, { method: "get", path: "/api/v1/admin/bundles", summary: "Bundles with their toys and the price saved", tags: T, access: "staff", permission: "catalog.view" }, async ({ req }) => {
    const rows = await db.bundle.findMany({ orderBy: { sortOrder: "asc" }, include: { items: { include: { variant: { include: { product: { select: { name: true } } } } } } } });
    return rows.map((b) => {
      const separate = b.items.reduce((s, i) => s + i.variant.priceMinor * i.quantity, 0);
      return { id: b.id, slug: b.slug, name: b.name, description: b.description, priceMinor: b.priceMinor, imageId: b.imageId, isActive: b.isActive, sortOrder: b.sortOrder, separateMinor: separate, savingMinor: Math.max(0, separate - b.priceMinor), items: b.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity, sku: i.variant.sku, name: pickText(i.variant.product.name as LocalizedText, req.ctx.locale), stock: i.variant.stock })) };
    });
  });
  async function saveBundle(req: Parameters<Parameters<typeof route>[3]>[0]["req"], body: z.infer<typeof bundleBody>, id?: string) {
    const variants = await db.productVariant.findMany({ where: { id: { in: body.items.map((i) => i.variantId) }, isActive: true } });
    if (variants.length !== new Set(body.items.map((i) => i.variantId)).size) throw badRequest("bad_items", "Choose toys that are on sale");
    const separate = body.items.reduce((s, i) => s + variants.find((v) => v.id === i.variantId)!.priceMinor * i.quantity, 0);
    if (body.priceMinor > separate) throw badRequest("bundle_price", "A set should not cost more than its toys bought separately");
    const data = { slug: body.slug, name: body.name as never, description: (body.description ?? undefined) as never, priceMinor: body.priceMinor, imageId: body.imageId ?? null, isActive: body.isActive, sortOrder: body.sortOrder };
    const saved = await db.$transaction(async (tx) => {
      const b = id ? await tx.bundle.update({ where: { id }, data }) : await tx.bundle.create({ data });
      await tx.bundleItem.deleteMany({ where: { bundleId: b.id } });
      await tx.bundleItem.createMany({ data: body.items.map((i) => ({ bundleId: b.id, variantId: i.variantId, quantity: i.quantity })) });
      return b;
    });
    await audit(svc, req, { action: id ? "bundle.update" : "bundle.create", entity: "Bundle", entityId: saved.id, summary: body.slug });
    return { id: saved.id };
  }
  route(r, svc, { method: "post", path: "/api/v1/admin/bundles", summary: "Create a bundle", tags: T, access: "staff", permission: ["catalog.edit", "prices.edit"], body: bundleBody, status: 201 }, async ({ req, body }) => saveBundle(req, body));
  route(r, svc, { method: "put", path: "/api/v1/admin/bundles/:id", summary: "Edit a bundle", tags: T, access: "staff", permission: ["catalog.edit", "prices.edit"], params: idParams, body: bundleBody }, async ({ req, params, body }) => saveBundle(req, body, params.id));

  // ── Reviews ──
  route(r, svc, { method: "get", path: "/api/v1/admin/reviews", summary: "Reviews to moderate", tags: T, access: "staff", permission: "reviews.moderate", query: z.object({ status: z.enum(["PENDING", "APPROVED", "REJECTED"]).default("PENDING") }) }, async ({ req, query }) => {
    const rows = await db.review.findMany({ where: { status: query.status }, orderBy: { createdAt: "desc" }, take: 100, include: { product: { select: { slug: true, name: true } } } });
    return rows.map((x) => ({ ...x, product: { slug: x.product.slug, name: pickText(x.product.name as LocalizedText, req.ctx.locale) } }));
  });
  route(r, svc, { method: "patch", path: "/api/v1/admin/reviews/:id", summary: "Approve or reject a review", tags: T, access: "staff", permission: "reviews.moderate", params: idParams, body: z.object({ status: z.enum(["APPROVED", "REJECTED"]) }) }, async ({ req, params, body }) => {
    const review = await db.review.update({ where: { id: params.id }, data: { status: body.status } });
    const agg = await db.review.aggregate({ where: { productId: review.productId, status: "APPROVED" }, _avg: { rating: true }, _count: { _all: true } });
    await db.product.update({ where: { id: review.productId }, data: { ratingAvg: agg._avg.rating ?? null, ratingCount: agg._count._all } });
    await audit(svc, req, { action: "review.moderate", entity: "Review", entityId: review.id, summary: body.status });
    return ok;
  });

  // ── Media library (pictures, videos and 3D models) ──
  describeRoute({ method: "post", path: "/api/v1/admin/media", summary: "Upload a picture, video or 3D model (GLB, checked before it is kept)", tags: T, access: "staff", upload: ["file"], status: 201 } as never);
  r.post("/api/v1/admin/media", async (req, res, next) => {
    try {
      const staff = req.ctx.staff;
      if (!staff) throw new HttpError(401, "staff_unauthorized", "Sign in to the admin to continue");
      if (!staff.permissions.has("catalog.edit") && !staff.permissions.has("content.manage") && !staff.permissions.has("theme.manage")) throw new HttpError(403, "forbidden");
      const hit = await svc.limiter.hit(`upload:${staff.id}`, 60, 600);
      if (!hit.ok) throw new HttpError(429, "rate_limited", "Too many uploads. Try again in a few minutes.");
      await new Promise<void>((resolve, reject) => upload.single("file")(req, res, (err: unknown) => (err ? reject(badRequest("upload_failed", "The file is too large (40 MB at most)")) : resolve())));
      if (!req.file) throw badRequest("no_file", "Choose a file");
      const alt = typeof req.body?.alt === "string" ? { [req.ctx.locale]: req.body.alt.slice(0, 200) } : undefined;
      const media = await saveMedia(svc, req.file.buffer, { alt, actorId: staff.id, originalName: req.file.originalname });
      await audit(svc, req, { action: "media.upload", entity: "Media", entityId: media.id, summary: req.file.originalname?.slice(0, 120) });
      res.status(201).json({ id: media.id, kind: media.kind, url: svc.storage.publicUrl(media.storageKey), width: media.width, height: media.height, meta: media.meta });
    } catch (err) {
      next(err);
    }
  });
  route(r, svc, { method: "get", path: "/api/v1/admin/media", summary: "The media library", tags: T, access: "staff", query: z.object({ kind: z.enum(["IMAGE", "VIDEO", "MODEL"]).optional(), page: z.coerce.number().int().min(1).max(500).default(1) }) }, async ({ req, query }) => {
    const rows = await db.media.findMany({ where: { kind: query.kind }, orderBy: { createdAt: "desc" }, skip: (query.page - 1) * 60, take: 60 });
    return rows.map((m) => ({ id: m.id, kind: m.kind, url: svc.storage.publicUrl(m.storageKey), image: m.kind === "IMAGE" ? mediaView(svc, m, req.ctx.locale) : null, meta: m.meta, originalName: m.originalName, sizeBytes: m.sizeBytes, createdAt: m.createdAt }));
  });

  return r;
}
