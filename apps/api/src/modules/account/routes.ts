import { Router } from "express";
import { z } from "zod";
import { addressSchema, emailSchema, localeSchema, ORDER_STATUS_LABELS, passwordSchema, phoneSchema, pickText, type OrderStatus } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { hashPassword, randomToken, sha256, verifyPassword } from "../../lib/crypto";
import { HttpError } from "../../lib/errors";
import { idParams, ok, route } from "../../lib/http";
import { createSession, endSession } from "../../lib/sessions";
import { mergeGuestCart } from "../cart/service";
import { mergeGuestWishlist } from "../wishlist/service";
import { queueMessage } from "../notifications/outbox";
import { toyRef } from "../../lib/toys";

/** Customer accounts: sign-up, sign-in, password reset, profile, addresses and orders. */
export function accountRoutes(svc: Services) {
  const r = Router();

  const me = async (customerId: string) => {
    const c = await svc.db.customer.findUniqueOrThrow({ where: { id: customerId }, include: { addresses: { orderBy: { createdAt: "asc" } } } });
    return {
      id: c.id,
      name: c.name,
      email: c.email,
      phone: c.phone,
      locale: c.locale,
      marketingOptIn: c.marketingOptIn,
      addresses: c.addresses.map((a) => ({ id: a.id, label: a.label, city: a.city, street: a.street, building: a.building, apartment: a.apartment, notes: a.notes, isDefault: a.isDefault })),
    };
  };

  const afterSignIn = async (guestToken: string | undefined, customerId: string) => {
    await mergeGuestCart(svc.db, guestToken, customerId);
    await mergeGuestWishlist(svc.db, guestToken, customerId);
  };

  route(r, svc, { method: "get", path: "/api/v1/account", summary: "The signed-in customer", tags: ["Account"] }, async ({ req }) => (req.ctx.customer ? { customer: await me(req.ctx.customer.customerId) } : { customer: null }));

  route(
    r,
    svc,
    {
      method: "post",
      path: "/api/v1/account/register",
      summary: "Create a customer account",
      tags: ["Account"],
      limit: "register",
      body: z.object({ name: z.string().trim().min(2).max(100), email: emailSchema, phone: phoneSchema.optional(), password: passwordSchema, locale: localeSchema.optional(), marketingOptIn: z.boolean().default(false) }),
      status: 201,
    },
    async ({ req, res, body }) => {
      const email = body.email.toLowerCase();
      if (await svc.db.user.findUnique({ where: { email } })) throw new HttpError(409, "email_taken", "An account with this email already exists. Sign in or reset the password.");
      const passwordHash = await hashPassword(body.password);
      const locale = body.locale ?? req.ctx.locale;
      const user = await svc.db.$transaction(async (tx) => {
        const u = await tx.user.create({ data: { email, name: body.name, phone: body.phone, passwordHash, locale } });
        // Earlier guest orders with the same phone or email join the new account.
        const guest =
          (body.phone ? await tx.customer.findFirst({ where: { phone: body.phone, userId: null } }) : null) ??
          (await tx.customer.findFirst({ where: { email, userId: null } }));
        if (guest) await tx.customer.update({ where: { id: guest.id }, data: { userId: u.id, name: body.name, email, marketingOptIn: body.marketingOptIn || guest.marketingOptIn } });
        else await tx.customer.create({ data: { userId: u.id, name: body.name, email, phone: body.phone, locale, marketingOptIn: body.marketingOptIn } });
        return u;
      });
      await createSession(svc, req, res, user.id, "CUSTOMER");
      const customer = await svc.db.customer.findUniqueOrThrow({ where: { userId: user.id } });
      await afterSignIn(req.ctx.guestToken, customer.id);
      return { customer: await me(customer.id) };
    },
  );

  route(r, svc, { method: "post", path: "/api/v1/account/login", summary: "Sign in", tags: ["Account"], limit: "login", body: z.object({ email: z.string().max(200), password: z.string().max(200) }) }, async ({ req, res, body }) => {
    const user = await svc.db.user.findUnique({ where: { email: body.email.trim().toLowerCase() }, include: { customer: true } });
    const now = svc.now();
    if (user?.lockedUntil && user.lockedUntil > now) throw new HttpError(429, "locked", "Too many attempts. Try again in a few minutes.");
    // The password is always checked (even for unknown emails) so timing does not reveal accounts.
    const valid = await verifyPassword(body.password, user?.kind === "CUSTOMER" ? user.passwordHash : null);
    if (!user || !valid || user.kind !== "CUSTOMER" || !user.isActive || !user.customer) {
      if (user) {
        const failed = user.failedLogins + 1;
        await svc.db.user.update({ where: { id: user.id }, data: { failedLogins: failed, lockedUntil: failed >= 8 ? new Date(now.getTime() + 15 * 60_000) : null } });
      }
      throw new HttpError(401, "bad_credentials", "Wrong email or password");
    }
    await svc.db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: now } });
    await createSession(svc, req, res, user.id, "CUSTOMER");
    await afterSignIn(req.ctx.guestToken, user.customer.id);
    return { customer: await me(user.customer.id) };
  });

  route(r, svc, { method: "post", path: "/api/v1/account/logout", summary: "Sign out", tags: ["Account"] }, async ({ req, res }) => {
    await endSession(svc, req, res, "CUSTOMER");
    return ok;
  });

  route(r, svc, { method: "post", path: "/api/v1/account/password/forgot", summary: "Email a password reset link", tags: ["Account"], limit: "passwordReset", body: z.object({ email: z.string().max(200) }) }, async ({ req, body }) => {
    const user = await svc.db.user.findUnique({ where: { email: body.email.trim().toLowerCase() } });
    if (user && user.kind === "CUSTOMER" && user.isActive) {
      const token = randomToken(32);
      await svc.db.passwordReset.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(svc.now().getTime() + 30 * 60_000) } });
      await queueMessage(svc.db, { channel: "EMAIL", to: user.email, template: "password_reset", locale: req.ctx.locale, payload: { url: `${svc.env.PUBLIC_WEB_URL}/${req.ctx.locale}/account/reset?token=${token}` } });
    }
    // The same answer whether or not the email exists.
    return ok;
  });

  route(r, svc, { method: "post", path: "/api/v1/account/password/reset", summary: "Choose a new password with the emailed link", tags: ["Account"], limit: "passwordReset", body: z.object({ token: z.string().max(100), password: passwordSchema }) }, async ({ body }) => {
    const reset = await svc.db.passwordReset.findUnique({ where: { tokenHash: sha256(body.token) } });
    if (!reset || reset.usedAt || reset.expiresAt < svc.now()) throw new HttpError(400, "bad_token", "This link has expired. Ask for a new one.");
    const passwordHash = await hashPassword(body.password);
    await svc.db.$transaction([
      svc.db.passwordReset.update({ where: { id: reset.id }, data: { usedAt: svc.now() } }),
      svc.db.user.update({ where: { id: reset.userId }, data: { passwordHash, failedLogins: 0, lockedUntil: null } }),
      svc.db.session.updateMany({ where: { userId: reset.userId, revokedAt: null }, data: { revokedAt: svc.now() } }),
    ]);
    return ok;
  });

  route(
    r,
    svc,
    {
      method: "patch",
      path: "/api/v1/account",
      summary: "Update the profile",
      tags: ["Account"],
      access: "customer",
      body: z.object({ name: z.string().trim().min(2).max(100).optional(), phone: phoneSchema.optional(), locale: localeSchema.optional(), marketingOptIn: z.boolean().optional() }),
    },
    async ({ req, body }) => {
      const id = req.ctx.customer!.customerId;
      await svc.db.customer.update({ where: { id }, data: { name: body.name, phone: body.phone, locale: body.locale, marketingOptIn: body.marketingOptIn } });
      if (body.name || body.locale || body.phone) await svc.db.user.update({ where: { id: req.ctx.customer!.id }, data: { name: body.name, locale: body.locale, phone: body.phone } });
      return { customer: await me(id) };
    },
  );

  route(
    r,
    svc,
    { method: "post", path: "/api/v1/account/password", summary: "Change the password", tags: ["Account"], access: "customer", limit: "auth", body: z.object({ current: z.string().max(200), password: passwordSchema }) },
    async ({ req, body }) => {
      const user = await svc.db.user.findUniqueOrThrow({ where: { id: req.ctx.customer!.id } });
      if (!(await verifyPassword(body.current, user.passwordHash))) throw new HttpError(401, "bad_credentials", "The current password is not right");
      await svc.db.$transaction([
        svc.db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(body.password) } }),
        // Other devices are signed out; this one stays signed in.
        svc.db.session.updateMany({ where: { userId: user.id, revokedAt: null, id: { not: req.ctx.customerSessionId } }, data: { revokedAt: svc.now() } }),
      ]);
      return ok;
    },
  );

  route(r, svc, { method: "post", path: "/api/v1/account/addresses", summary: "Save an address", tags: ["Account"], access: "customer", body: addressSchema.extend({ label: z.string().max(40).optional(), isDefault: z.boolean().default(false) }), status: 201 }, async ({ req, body }) => {
    const customerId = req.ctx.customer!.customerId;
    if ((await svc.db.customerAddress.count({ where: { customerId } })) >= 10) throw new HttpError(409, "too_many", "Up to 10 addresses");
    const { isDefault, label, ...a } = body;
    await svc.db.$transaction(async (tx) => {
      if (isDefault) await tx.customerAddress.updateMany({ where: { customerId }, data: { isDefault: false } });
      await tx.customerAddress.create({ data: { customerId, label, ...a, isDefault } });
    });
    return { customer: await me(customerId) };
  });

  route(r, svc, { method: "delete", path: "/api/v1/account/addresses/:id", summary: "Delete an address", tags: ["Account"], access: "customer", params: idParams }, async ({ req, params }) => {
    await svc.db.customerAddress.deleteMany({ where: { id: params.id, customerId: req.ctx.customer!.customerId } });
    return { customer: await me(req.ctx.customer!.customerId) };
  });

  route(r, svc, { method: "get", path: "/api/v1/account/orders", summary: "My orders", tags: ["Account"], access: "customer" }, async ({ req }) => {
    const orders = await svc.db.order.findMany({ where: { customerId: req.ctx.customer!.customerId }, orderBy: { createdAt: "desc" }, take: 100, include: { items: { take: 4, select: { toyId: true, toyVariant: true, name: true, quantity: true } } } });
    return orders.map((o) => ({
      number: o.number,
      status: o.status,
      statusLabel: pickText(ORDER_STATUS_LABELS[o.status as OrderStatus], req.ctx.locale),
      createdAt: o.createdAt.toISOString(),
      totalMinor: o.totalMinor,
      fulfilment: o.fulfilment,
      items: o.items.map((i) => ({ name: pickText(i.name as never, req.ctx.locale), quantity: i.quantity, toy: toyRef(i.toyId, i.toyVariant) })),
    }));
  });

  return r;
}
