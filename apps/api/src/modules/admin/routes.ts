import { Router } from "express";
import type { Services } from "../../lib/context";
import { catalogAdminRoutes } from "./catalog";
import { contentRoutes } from "./content";
import { crmRoutes } from "./crm";
import { insightRoutes } from "./insights";
import { inventoryRoutes } from "./inventory";
import { orderAdminRoutes } from "./orders";
import { staffRoutes } from "./staff";
import { transferRoutes } from "./transfer";

/** Everything the shop's staff use. Each route declares the permission it needs. */
export function adminRoutes(svc: Services) {
  const r = Router();
  r.use(staffRoutes(svc));
  r.use(insightRoutes(svc));
  r.use(catalogAdminRoutes(svc));
  r.use(inventoryRoutes(svc));
  r.use(orderAdminRoutes(svc));
  r.use(crmRoutes(svc));
  r.use(contentRoutes(svc));
  r.use(transferRoutes(svc));
  return r;
}
