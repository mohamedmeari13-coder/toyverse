import { Router } from "express";
import { z } from "zod";
import type { Services } from "../../lib/context";
import { badRequest, conflict, notFound } from "../../lib/errors";
import { idParams, route } from "../../lib/http";
import { ensureGuestToken } from "../../lib/sessions";
import { bumpMetric } from "../analytics/service";
import { cartView, checkCoupon, ensureCart, findCart, MAX_QTY, ownerOf, priceCart } from "./service";

export function cartRoutes(svc: Services) {
  const r = Router();

  const view = async (req: Parameters<typeof ownerOf>[0]) => {
    const cart = await findCart(svc.db, ownerOf(req));
    return cartView(await priceCart(svc, svc.db, cart, req.ctx.locale));
  };

  route(r, svc, { method: "get", path: "/api/v1/cart", summary: "The visitor's cart, priced now", tags: ["Cart"], limit: "cart" }, async ({ req }) => view(req));

  route(
    r,
    svc,
    {
      method: "post",
      path: "/api/v1/cart/items",
      summary: "Add a toy or a bundle to the cart",
      tags: ["Cart"],
      limit: "cart",
      body: z.object({ variantId: z.string().max(64).optional(), bundleId: z.string().max(64).optional(), quantity: z.number().int().min(1).max(MAX_QTY).default(1) }).refine((b) => Boolean(b.variantId) !== Boolean(b.bundleId), "Give a variant or a bundle"),
    },
    async ({ req, res, body }) => {
      if (!req.ctx.customer) ensureGuestToken(svc, req, res);
      const owner = ownerOf(req);
      let available = 0;
      let productId: string | null = null;
      if (body.variantId) {
        const v = await svc.db.productVariant.findUnique({ where: { id: body.variantId }, include: { product: { select: { status: true, id: true } } } });
        if (!v || !v.isActive || v.product.status !== "ACTIVE") throw notFound("variant_not_found", "This toy is not available");
        available = v.stock;
        productId = v.product.id;
      } else {
        const b = await svc.db.bundle.findUnique({ where: { id: body.bundleId! }, include: { items: { include: { variant: { include: { product: { select: { status: true } } } } } } } });
        if (!b || !b.isActive || b.items.some((i) => !i.variant.isActive || i.variant.product.status !== "ACTIVE")) throw notFound("bundle_not_found", "This set is not available");
        available = Math.min(...b.items.map((i) => Math.floor(i.variant.stock / i.quantity)));
      }
      const cart = await ensureCart(svc.db, owner);
      const existing = await svc.db.cartItem.findFirst({ where: { cartId: cart.id, variantId: body.variantId ?? null, bundleId: body.bundleId ?? null } });
      const wanted = Math.min(MAX_QTY, (existing?.quantity ?? 0) + body.quantity);
      if (available <= 0) throw conflict("out_of_stock", "This toy is out of stock");
      const quantity = Math.min(wanted, available);
      if (existing) await svc.db.cartItem.update({ where: { id: existing.id }, data: { quantity } });
      else await svc.db.cartItem.create({ data: { cartId: cart.id, variantId: body.variantId ?? null, bundleId: body.bundleId ?? null, quantity } });
      await svc.db.cart.update({ where: { id: cart.id }, data: { updatedAt: svc.now() } });
      if (productId) void bumpMetric(svc, "add_to_cart", productId);
      return { ...(await view(req)), added: { quantity, limited: quantity < wanted } };
    },
  );

  route(
    r,
    svc,
    { method: "patch", path: "/api/v1/cart/items/:id", summary: "Change a line's quantity (0 removes it)", tags: ["Cart"], limit: "cart", params: idParams, body: z.object({ quantity: z.number().int().min(0).max(MAX_QTY) }) },
    async ({ req, params, body }) => {
      const cart = await findCart(svc.db, ownerOf(req));
      const item = cart?.items.find((i) => i.id === params.id);
      if (!cart || !item) throw notFound("line_not_found", "This line is not in your cart");
      if (body.quantity === 0) await svc.db.cartItem.delete({ where: { id: item.id } });
      else await svc.db.cartItem.update({ where: { id: item.id }, data: { quantity: body.quantity } });
      return view(req);
    },
  );

  route(r, svc, { method: "delete", path: "/api/v1/cart/items/:id", summary: "Remove a line", tags: ["Cart"], limit: "cart", params: idParams }, async ({ req, params }) => {
    const cart = await findCart(svc.db, ownerOf(req));
    if (cart) await svc.db.cartItem.deleteMany({ where: { id: params.id, cartId: cart.id } });
    return view(req);
  });

  route(r, svc, { method: "post", path: "/api/v1/cart/coupon", summary: "Apply a coupon code", tags: ["Cart"], limit: "forms", body: z.object({ code: z.string().trim().min(2).max(40) }) }, async ({ req, res, body }) => {
    if (!req.ctx.customer) ensureGuestToken(svc, req, res);
    const check = await checkCoupon(svc.db, body.code, svc.now());
    if ("error" in check) throw badRequest(`coupon_${check.error}`, "This code cannot be used");
    const cart = await ensureCart(svc.db, ownerOf(req));
    await svc.db.cart.update({ where: { id: cart.id }, data: { couponCode: check.rule.code } });
    return view(req);
  });

  route(r, svc, { method: "delete", path: "/api/v1/cart/coupon", summary: "Remove the coupon", tags: ["Cart"], limit: "cart" }, async ({ req }) => {
    const cart = await findCart(svc.db, ownerOf(req));
    if (cart) await svc.db.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
    return view(req);
  });

  return r;
}
