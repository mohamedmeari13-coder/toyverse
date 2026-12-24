import type { Request } from "express";
import { Router } from "express";
import { z } from "zod";
import { emailSchema, isPermission, isSettingKey, passwordSchema, PERMISSION_GROUPS, PERMISSION_LABELS, pickText, requiredLocalizedText, SETTING_KEYS, type LocalizedText, type SettingKey } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { audit } from "../../lib/audit";
import { decrypt, encrypt, hashPassword, sha256, verifyPassword } from "../../lib/crypto";
import { badRequest, conflict, HttpError, notFound } from "../../lib/errors";
import { idParams, ok, route } from "../../lib/http";
import { createSession, endSession } from "../../lib/sessions";
import { getSetting, saveSetting } from "../../lib/settings";
import { newTotpSecret, otpauthUrl, verifyTotp } from "../../lib/totp";

export function staffView(req: Request) {
  const s = req.ctx.staff;
  if (!s) return null;
  return { id: s.id, employeeId: s.employeeId, email: s.email, name: s.name, locale: s.locale, role: s.roleKey, permissions: [...s.permissions], totpEnabled: s.totpEnabled, elevatedUntil: req.ctx.staffElevatedUntil ?? null };
}

const T = ["Admin: staff & settings"];

/** Staff sign-in, two-step codes, staff members and roles, settings and the audit log. */
export function staffRoutes(svc: Services) {
  const r = Router();
  const db = svc.db;

  route(
    r,
    svc,
    { method: "post", path: "/api/v1/admin/auth/login", summary: "Staff sign-in (password, then the 6-digit code when two-step is on)", tags: T, limit: "login", body: z.object({ email: z.string().max(200), password: z.string().max(200), code: z.string().regex(/^\d{6}$/).optional() }) },
    async ({ req, res, body }) => {
      const user = await db.user.findUnique({ where: { email: body.email.trim().toLowerCase() }, include: { employee: true } });
      const now = svc.now();
      if (user?.lockedUntil && user.lockedUntil > now) throw new HttpError(429, "locked", "Too many attempts. Try again in 15 minutes.");
      const valid = await verifyPassword(body.password, user?.kind === "STAFF" ? user.passwordHash : null);
      const fail = async () => {
        if (user) {
          const failed = user.failedLogins + 1;
          await db.user.update({ where: { id: user.id }, data: { failedLogins: failed, lockedUntil: failed >= 6 ? new Date(now.getTime() + 15 * 60_000) : null } });
        }
      };
      if (!user || !valid || user.kind !== "STAFF" || !user.isActive || !user.employee) {
        await fail();
        throw new HttpError(401, "bad_credentials", "Wrong email or password");
      }
      if (user.totpEnabledAt && user.totpSecret) {
        if (!body.code) throw new HttpError(401, "code_required", "Enter the 6-digit code from your authenticator app");
        if (!verifyTotp(decrypt(svc.env.appSecret, user.totpSecret), body.code, now.getTime())) {
          await fail();
          throw new HttpError(401, "code_invalid", "That code is not right");
        }
      }
      await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: now } });
      if (req.ctx.staffSessionId) await endSession(svc, req, res, "STAFF");
      await createSession(svc, req, res, user.id, "STAFF");
      await audit(svc, req, { action: "staff.login", entity: "User", entityId: user.id, actorId: user.id });
      return ok;
    },
  );

  route(r, svc, { method: "post", path: "/api/v1/admin/auth/logout", summary: "Staff sign-out", tags: T }, async ({ req, res }) => {
    await endSession(svc, req, res, "STAFF");
    return ok;
  });

  route(r, svc, { method: "get", path: "/api/v1/admin/auth/me", summary: "The signed-in staff member", tags: T }, ({ req }) => ({ staff: staffView(req) }));

  route(r, svc, { method: "post", path: "/api/v1/admin/auth/confirm", summary: "Confirm the password before a sensitive action (valid 10 minutes)", tags: T, access: "staff", limit: "login", body: z.object({ password: z.string().min(1).max(200) }) }, async ({ req, body }) => {
    const u = await db.user.findUniqueOrThrow({ where: { id: req.ctx.staff!.id } });
    if (!(await verifyPassword(body.password, u.passwordHash))) throw badRequest("wrong_password", "That password is not right");
    const until = new Date(svc.now().getTime() + 10 * 60_000);
    await db.session.update({ where: { id: req.ctx.staffSessionId! }, data: { elevatedUntil: until } });
    return { elevatedUntil: until };
  });

  route(r, svc, { method: "post", path: "/api/v1/admin/auth/password", summary: "Change own password", tags: T, access: "staff", limit: "login", body: z.object({ current: z.string().min(1).max(200), password: passwordSchema }) }, async ({ req, body }) => {
    const u = await db.user.findUniqueOrThrow({ where: { id: req.ctx.staff!.id } });
    if (!(await verifyPassword(body.current, u.passwordHash))) throw badRequest("wrong_password", "Your current password is not right");
    await db.$transaction([
      db.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(body.password) } }),
      db.session.updateMany({ where: { userId: u.id, revokedAt: null, NOT: { id: req.ctx.staffSessionId } }, data: { revokedAt: svc.now() } }),
    ]);
    await audit(svc, req, { action: "staff.password", entity: "User", entityId: u.id });
    return ok;
  });

  route(r, svc, { method: "post", path: "/api/v1/admin/auth/totp/setup", summary: "Start two-step setup: returns the secret to scan", tags: T, access: "staff", sensitive: true }, async ({ req }) => {
    const u = await db.user.findUniqueOrThrow({ where: { id: req.ctx.staff!.id } });
    if (u.totpEnabledAt) throw conflict("already_enabled", "Two-step sign-in is already on");
    const secret = newTotpSecret();
    await db.user.update({ where: { id: u.id }, data: { totpSecret: encrypt(svc.env.appSecret, secret) } });
    const store = await getSetting(db, "store");
    return { secret, url: otpauthUrl(secret, u.email, `${pickText(store.name as LocalizedText, "en")} admin`) };
  });

  route(r, svc, { method: "post", path: "/api/v1/admin/auth/totp/enable", summary: "Finish two-step setup with a code", tags: T, access: "staff", limit: "login", body: z.object({ code: z.string().regex(/^\d{6}$/) }) }, async ({ req, body }) => {
    const u = await db.user.findUniqueOrThrow({ where: { id: req.ctx.staff!.id } });
    if (!u.totpSecret || u.totpEnabledAt) throw conflict("no_setup", "Start the setup first");
    if (!verifyTotp(decrypt(svc.env.appSecret, u.totpSecret), body.code, svc.now().getTime())) throw badRequest("code_invalid", "That code is not right");
    await db.user.update({ where: { id: u.id }, data: { totpEnabledAt: svc.now() } });
    await audit(svc, req, { action: "staff.totp.enable", entity: "User", entityId: u.id });
    return ok;
  });

  route(r, svc, { method: "post", path: "/api/v1/admin/auth/totp/disable", summary: "Turn off two-step sign-in", tags: T, access: "staff", sensitive: true, limit: "login", body: z.object({ code: z.string().regex(/^\d{6}$/) }) }, async ({ req, body }) => {
    const u = await db.user.findUniqueOrThrow({ where: { id: req.ctx.staff!.id } });
    if (!u.totpSecret || !u.totpEnabledAt) return ok;
    if (!verifyTotp(decrypt(svc.env.appSecret, u.totpSecret), body.code, svc.now().getTime())) throw badRequest("code_invalid", "That code is not right");
    await db.user.update({ where: { id: u.id }, data: { totpEnabledAt: null, totpSecret: null } });
    await audit(svc, req, { action: "staff.totp.disable", entity: "User", entityId: u.id });
    return ok;
  });

  // ── Staff members ──
  const employeeView = (e: { id: string; jobTitle: string | null; user: { id: string; name: string; email: string; phone: string | null; isActive: boolean; totpEnabledAt: Date | null; lastLoginAt: Date | null }; role: { id: string; key: string; name: unknown } }) => ({
    id: e.id,
    userId: e.user.id,
    name: e.user.name,
    email: e.user.email,
    phone: e.user.phone,
    isActive: e.user.isActive,
    jobTitle: e.jobTitle,
    role: { id: e.role.id, key: e.role.key, name: e.role.name },
    totpEnabled: Boolean(e.user.totpEnabledAt),
    lastLoginAt: e.user.lastLoginAt,
  });

  route(r, svc, { method: "get", path: "/api/v1/admin/staff", summary: "Staff members", tags: T, access: "staff", permission: "staff.manage" }, async () => {
    const rows = await db.employee.findMany({ include: { user: true, role: true }, orderBy: { createdAt: "asc" } });
    return rows.map(employeeView);
  });

  route(r, svc, { method: "get", path: "/api/v1/admin/staff/directory", summary: "Names of active staff for assigning work", tags: T, access: "staff" }, async () => {
    const rows = await db.employee.findMany({ where: { user: { isActive: true } }, include: { user: { select: { name: true } }, role: { select: { key: true } } }, orderBy: { user: { name: "asc" } } });
    return rows.map((e) => ({ id: e.id, name: e.user.name, role: e.role.key }));
  });

  const staffBody = z.object({
    name: z.string().trim().min(2).max(100),
    email: emailSchema,
    phone: z.string().max(20).optional(),
    roleId: z.string().max(40),
    jobTitle: z.string().max(80).optional(),
    password: passwordSchema,
  });

  route(r, svc, { method: "post", path: "/api/v1/admin/staff", summary: "Add a staff member with a temporary password", tags: T, access: "staff", permission: "staff.manage", sensitive: true, body: staffBody, status: 201 }, async ({ req, body }) => {
    const role = await db.role.findUnique({ where: { id: body.roleId } });
    if (!role) throw badRequest("role_invalid", "Choose a role");
    if (role.key === "owner" && req.ctx.staff!.roleKey !== "owner") throw new HttpError(403, "forbidden", "Only an owner can add another owner");
    if (await db.user.findUnique({ where: { email: body.email.toLowerCase() } })) throw conflict("email_taken", "This email is already used by an account");
    const e = await db.employee.create({
      data: {
        jobTitle: body.jobTitle,
        role: { connect: { id: role.id } },
        user: { create: { kind: "STAFF" as const, name: body.name, email: body.email.toLowerCase(), phone: body.phone, passwordHash: await hashPassword(body.password) } },
      },
    });
    await audit(svc, req, { action: "staff.create", entity: "Employee", entityId: e.id, summary: `${body.email} as ${role.key}` });
    return { id: e.id };
  });

  route(
    r,
    svc,
    { method: "patch", path: "/api/v1/admin/staff/:id", summary: "Change a staff member's role, details or access", tags: T, access: "staff", permission: "staff.manage", sensitive: true, params: idParams, body: staffBody.omit({ password: true, email: true }).partial().extend({ isActive: z.boolean().optional(), password: passwordSchema.optional() }) },
    async ({ req, params, body }) => {
      const e = await db.employee.findUnique({ where: { id: params.id }, include: { role: true, user: true } });
      if (!e) throw notFound();
      const newRole = body.roleId ? await db.role.findUnique({ where: { id: body.roleId } }) : e.role;
      if (!newRole) throw badRequest("role_invalid", "Choose a role");
      const removesOwner = e.role.key === "owner" && (newRole.key !== "owner" || body.isActive === false);
      if (removesOwner && (await db.employee.count({ where: { role: { key: "owner" }, user: { isActive: true }, NOT: { id: e.id } } })) === 0) throw conflict("last_owner", "The store must keep at least one active owner");
      if ((newRole.key === "owner" || e.role.key === "owner") && req.ctx.staff!.roleKey !== "owner") throw new HttpError(403, "forbidden", "Only an owner can change an owner");
      await db.$transaction(async (tx) => {
        await tx.employee.update({ where: { id: e.id }, data: { roleId: newRole.id, jobTitle: body.jobTitle } });
        await tx.user.update({ where: { id: e.userId }, data: { name: body.name, phone: body.phone, isActive: body.isActive, passwordHash: body.password ? await hashPassword(body.password) : undefined } });
        if (body.isActive === false || body.password || body.roleId) await tx.session.updateMany({ where: { userId: e.userId, revokedAt: null }, data: { revokedAt: svc.now() } });
      });
      await audit(svc, req, { action: "staff.update", entity: "Employee", entityId: e.id, summary: `${e.user.email}: ${Object.keys(body).filter((k) => k !== "password").join(", ")}` });
      return ok;
    },
  );

  // ── Roles ──
  route(r, svc, { method: "get", path: "/api/v1/admin/roles", summary: "Roles and the permission catalogue", tags: T, access: "staff", permission: "staff.manage" }, async ({ req }) => {
    const roles = await db.role.findMany({ include: { permissions: true, _count: { select: { employees: true } } }, orderBy: { createdAt: "asc" } });
    return {
      roles: roles.map((x) => ({ id: x.id, key: x.key, name: x.name, isSystem: x.isSystem, permissions: x.permissions.map((p) => p.permissionKey), staff: x._count.employees })),
      groups: Object.entries(PERMISSION_GROUPS).map(([group, keys]) => ({ group, permissions: keys.map((k) => ({ key: k, label: pickText(PERMISSION_LABELS[k], req.ctx.locale) })) })),
    };
  });

  const roleBody = z.object({ name: requiredLocalizedText(60), permissions: z.array(z.string().refine(isPermission, "Unknown permission")).max(120) });
  route(r, svc, { method: "post", path: "/api/v1/admin/roles", summary: "Create a role", tags: T, access: "staff", permission: "staff.manage", sensitive: true, body: roleBody.extend({ key: z.string().regex(/^[a-z][a-z0-9_]{2,30}$/) }), status: 201 }, async ({ req, body }) => {
    const role = await db.role.create({ data: { key: body.key, name: body.name as never, permissions: { create: body.permissions.map((p) => ({ permissionKey: p })) } } });
    await audit(svc, req, { action: "role.create", entity: "Role", entityId: role.id, summary: body.key, after: body });
    return { id: role.id };
  });

  route(r, svc, { method: "put", path: "/api/v1/admin/roles/:id", summary: "Change a role's name and permissions", tags: T, access: "staff", permission: "staff.manage", sensitive: true, params: idParams, body: roleBody }, async ({ req, params, body }) => {
    const role = await db.role.findUnique({ where: { id: params.id }, include: { permissions: true } });
    if (!role) throw notFound();
    if (role.key === "owner") throw conflict("owner_role", "The owner role always has every permission");
    await db.$transaction([db.rolePermission.deleteMany({ where: { roleId: role.id } }), db.rolePermission.createMany({ data: body.permissions.map((p) => ({ roleId: role.id, permissionKey: p })) }), db.role.update({ where: { id: role.id }, data: { name: body.name as never } })]);
    await audit(svc, req, { action: "role.update", entity: "Role", entityId: role.id, summary: role.key, before: role.permissions.map((p) => p.permissionKey), after: body.permissions });
    return ok;
  });


  // ── Settings ──
  route(r, svc, { method: "get", path: "/api/v1/admin/settings", summary: "Every store setting", tags: T, access: "staff", permission: ["settings.manage", "theme.manage"] }, async () => {
    const out: Record<string, unknown> = {};
    for (const key of SETTING_KEYS) out[key] = await getSetting(db, key);
    return out;
  });
  route(r, svc, { method: "put", path: "/api/v1/admin/settings/:key", summary: "Save one group of settings", tags: T, access: "staff", permission: ["settings.manage", "theme.manage"], params: z.object({ key: z.string().refine(isSettingKey) }), body: z.record(z.string(), z.unknown()) }, async ({ req, params, body }) => {
    const key = params.key as SettingKey;
    const perms = req.ctx.staff!.permissions;
    if (key === "theme" ? !perms.has("theme.manage") && !perms.has("settings.manage") : !perms.has("settings.manage")) throw new HttpError(403, "forbidden");
    if (key === "tax" && (!req.ctx.staffElevatedUntil || req.ctx.staffElevatedUntil < svc.now())) throw new HttpError(403, "confirm_password", "Confirm your password to change tax settings");
    const before = await getSetting(db, key);
    const saved = await saveSetting(db, key, body, req.ctx.staff!.id);
    await audit(svc, req, { action: "settings.update", entity: "Setting", entityId: key, before, after: saved });
    return saved;
  });

  // ── Audit log and system status ──
  route(
    r,
    svc,
    { method: "get", path: "/api/v1/admin/audit", summary: "Who did what in the admin", tags: T, access: "staff", permission: "audit.view", query: z.object({ entity: z.string().max(40).optional(), actorId: z.string().max(40).optional(), page: z.coerce.number().int().min(1).max(1000).default(1) }) },
    async ({ query }) => {
      const where = { entity: query.entity, actorId: query.actorId };
      const [total, rows] = await Promise.all([db.auditLog.count({ where }), db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (query.page - 1) * 50, take: 50 })]);
      const actors = await db.user.findMany({ where: { id: { in: [...new Set(rows.map((x) => x.actorId).filter((x): x is string => Boolean(x)))] } }, select: { id: true, name: true } });
      return { total, rows: rows.map((x) => ({ ...x, actor: actors.find((a) => a.id === x.actorId)?.name ?? null })) };
    },
  );

  route(r, svc, { method: "get", path: "/api/v1/admin/system", summary: "Connected services: payments, messages, storage, jobs", tags: T, access: "staff", permission: "settings.manage" }, async () => {
    const [outbox, failedEvents] = await Promise.all([db.outboxMessage.groupBy({ by: ["status", "channel"], _count: { _all: true } }), db.paymentEvent.count({ where: { error: { not: null } } })]);
    return {
      payments: { environment: svc.payments.environment, providers: svc.payments.status() },
      messages: { email: Boolean(svc.env.SMTP_URL), sms: Boolean(svc.env.TWILIO_ACCOUNT_SID && svc.env.TWILIO_AUTH_TOKEN && svc.env.TWILIO_FROM), whatsapp: Boolean(svc.env.WHATSAPP_TOKEN && svc.env.WHATSAPP_PHONE_NUMBER_ID), outbox: outbox.map((o) => ({ status: o.status, channel: o.channel, count: o._count._all })) },
      storage: svc.storage.driver,
      jobs: svc.jobs.kind,
      realtime: svc.env.REDIS_URL ? "redis" : "memory",
      paymentEventErrors: failedEvents,
      sandboxWarning: svc.payments.available().some((p) => p.code === "sandbox"),
      keyFingerprint: sha256(svc.env.appSecret).slice(0, 8),
    };
  });

  route(r, svc, { method: "get", path: "/api/v1/admin/outbox", summary: "Messages sent and waiting (email, SMS, WhatsApp)", tags: T, access: "staff", permission: ["settings.manage", "customers.view"], query: z.object({ status: z.string().max(20).optional() }) }, async ({ query }) =>
    db.outboxMessage.findMany({ where: { status: query.status }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, channel: true, to: true, template: true, status: true, subject: true, error: true, attempts: true, createdAt: true, sentAt: true } }),
  );

  return r;
}
