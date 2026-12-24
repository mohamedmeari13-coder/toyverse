import { Router } from "express";
import { z } from "zod";
import { localizedText, requiredLocalizedText } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { audit } from "../../lib/audit";
import { conflict, notFound } from "../../lib/errors";
import { idParams, ok, route } from "../../lib/http";

const T = ["Admin: storefront"];
const money = z.number().int().min(0).max(10_000_000);
const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80);

/** Information pages, delivery zones and pickup points. (Theme, homepage and 3D switches are settings.) */
export function contentRoutes(svc: Services) {
  const r = Router();
  const db = svc.db;

  // ── Pages ──
  const pageBody = z.object({ slug, title: requiredLocalizedText(120), body: requiredLocalizedText(40_000), isPublished: z.boolean().default(true) });
  route(r, svc, { method: "get", path: "/api/v1/admin/pages", summary: "Information pages", tags: T, access: "staff", permission: "content.manage" }, async () => db.page.findMany({ orderBy: { slug: "asc" } }));
  route(r, svc, { method: "post", path: "/api/v1/admin/pages", summary: "Add a page", tags: T, access: "staff", permission: "content.manage", body: pageBody, status: 201 }, async ({ req, body }) => {
    if (await db.page.findUnique({ where: { slug: body.slug } })) throw conflict("slug_taken", "A page with this address exists");
    const p = await db.page.create({ data: { ...body, title: body.title as never, body: body.body as never } });
    await audit(svc, req, { action: "page.create", entity: "Page", entityId: p.id, summary: body.slug });
    return { id: p.id };
  });
  route(r, svc, { method: "put", path: "/api/v1/admin/pages/:id", summary: "Edit a page", tags: T, access: "staff", permission: "content.manage", params: idParams, body: pageBody }, async ({ req, params, body }) => {
    await db.page.update({ where: { id: params.id }, data: { ...body, title: body.title as never, body: body.body as never } });
    await audit(svc, req, { action: "page.update", entity: "Page", entityId: params.id, summary: body.slug });
    return ok;
  });
  route(r, svc, { method: "delete", path: "/api/v1/admin/pages/:id", summary: "Delete a page", tags: T, access: "staff", permission: "content.manage", params: idParams }, async ({ req, params }) => {
    const p = await db.page.findUnique({ where: { id: params.id } });
    if (!p) throw notFound();
    await db.page.delete({ where: { id: p.id } });
    await audit(svc, req, { action: "page.delete", entity: "Page", entityId: p.id, summary: p.slug });
    return ok;
  });

  // ── Delivery zones ── ("*" in cities = everywhere else)
  const zoneBody = z.object({
    name: requiredLocalizedText(80),
    cities: z.array(z.string().trim().min(1).max(60)).min(1).max(300),
    feeMinor: money,
    freeOverMinor: money.nullable().optional(),
    etaDaysMin: z.number().int().min(0).max(30).default(1),
    etaDaysMax: z.number().int().min(0).max(60).default(3),
    codAllowed: z.boolean().default(true),
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().min(0).max(1000).default(0),
  }).refine((b) => b.etaDaysMax >= b.etaDaysMin, { message: "The latest day must be after the earliest", path: ["etaDaysMax"] });
  const zoneData = (b: z.infer<typeof zoneBody>) => ({ ...b, name: b.name as never, freeOverMinor: b.freeOverMinor ?? null, cities: [...new Set(b.cities.map((c) => c.trim()))] });
  route(r, svc, { method: "get", path: "/api/v1/admin/delivery-zones", summary: "Delivery zones with fees and times", tags: T, access: "staff", permission: "delivery.manage" }, async () => db.deliveryZone.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { orders: true } } } }));
  route(r, svc, { method: "post", path: "/api/v1/admin/delivery-zones", summary: "Add a delivery zone", tags: T, access: "staff", permission: "delivery.manage", body: zoneBody, status: 201 }, async ({ req, body }) => {
    const z1 = await db.deliveryZone.create({ data: zoneData(body) });
    await audit(svc, req, { action: "zone.create", entity: "DeliveryZone", entityId: z1.id, after: body });
    return { id: z1.id };
  });
  route(r, svc, { method: "put", path: "/api/v1/admin/delivery-zones/:id", summary: "Edit a delivery zone", tags: T, access: "staff", permission: "delivery.manage", params: idParams, body: zoneBody }, async ({ req, params, body }) => {
    const before = await db.deliveryZone.findUnique({ where: { id: params.id } });
    if (!before) throw notFound();
    await db.deliveryZone.update({ where: { id: params.id }, data: zoneData(body) });
    await audit(svc, req, { action: "zone.update", entity: "DeliveryZone", entityId: params.id, before, after: body });
    return ok;
  });

  // ── Pickup points ──
  const pickupBody = z.object({ name: requiredLocalizedText(80), address: requiredLocalizedText(200), phone: z.string().max(20).nullable().optional(), hours: localizedText(300).optional(), mapUrl: z.string().url().max(500).nullable().optional(), isActive: z.boolean().default(true), sortOrder: z.number().int().min(0).max(1000).default(0) });
  const pickupData = (b: z.infer<typeof pickupBody>) => ({ ...b, name: b.name as never, address: b.address as never, hours: (b.hours ?? undefined) as never, phone: b.phone ?? null, mapUrl: b.mapUrl ?? null });
  route(r, svc, { method: "get", path: "/api/v1/admin/pickup-locations", summary: "Pickup points", tags: T, access: "staff", permission: "delivery.manage" }, async () => db.pickupLocation.findMany({ orderBy: { sortOrder: "asc" } }));
  route(r, svc, { method: "post", path: "/api/v1/admin/pickup-locations", summary: "Add a pickup point", tags: T, access: "staff", permission: "delivery.manage", body: pickupBody, status: 201 }, async ({ req, body }) => {
    const p = await db.pickupLocation.create({ data: pickupData(body) });
    await audit(svc, req, { action: "pickup.create", entity: "PickupLocation", entityId: p.id });
    return { id: p.id };
  });
  route(r, svc, { method: "put", path: "/api/v1/admin/pickup-locations/:id", summary: "Edit a pickup point", tags: T, access: "staff", permission: "delivery.manage", params: idParams, body: pickupBody }, async ({ req, params, body }) => {
    await db.pickupLocation.update({ where: { id: params.id }, data: pickupData(body) });
    await audit(svc, req, { action: "pickup.update", entity: "PickupLocation", entityId: params.id });
    return ok;
  });

  return r;
}
