import { Router } from "express";
import { z } from "zod";
import { emailSchema, isLocale, type Locale } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { hmac, safeEqual } from "../../lib/crypto";
import { route } from "../../lib/http";
import { queueMessage } from "../notifications/outbox";
import { sendPage } from "./page";

/*
 * Newsletter sign-up with confirmation (double opt-in): the form only sends an email; consent is
 * recorded when the person confirms from their inbox. The link is signed and expires after 3 days,
 * so no table of pending sign-ups is needed. The answer is the same whether or not the address is
 * already subscribed, so the form cannot be used to find out who is a customer.
 */
const DAYS = 3;

function sign(secret: string, email: string, locale: Locale, exp: number) {
  return hmac(secret, `newsletter|${email}|${locale}|${exp}`, "base64url");
}

export function newsletterToken(secret: string, email: string, locale: Locale, now: Date): string {
  const exp = Math.floor(now.getTime() / 1000) + DAYS * 86_400;
  return `${Buffer.from(email).toString("base64url")}.${locale}.${exp}.${sign(secret, email, locale, exp)}`;
}

function readToken(secret: string, token: string, now: Date): { email: string; locale: Locale } | null {
  const [e, locale, expRaw, sig] = token.split(".");
  if (!e || !locale || !expRaw || !sig || !isLocale(locale)) return null;
  const exp = Number(expRaw);
  const email = Buffer.from(e, "base64url").toString();
  if (!Number.isFinite(exp) || exp * 1000 < now.getTime()) return null;
  return safeEqual(sig, sign(secret, email, locale, exp)) ? { email, locale } : null;
}

/** The link in every marketing email: signed with the email, so it needs no stored token. */
export function unsubscribeToken(secret: string, email: string) {
  return `${Buffer.from(email).toString("base64url")}.${hmac(secret, `unsubscribe|${email}`, "base64url").slice(0, 24)}`;
}

export function unsubscribeUrl(svc: Services, email: string) {
  return `${svc.env.API_PUBLIC_URL.replace(/\/$/, "")}/api/v1/unsubscribe/${unsubscribeToken(svc.env.appSecret, email.toLowerCase())}`;
}

function readUnsubscribe(secret: string, token: string): string | null {
  const [e, sig] = token.split(".");
  if (!e || !sig) return null;
  const email = Buffer.from(e, "base64url").toString();
  return safeEqual(sig, hmac(secret, `unsubscribe|${email}`, "base64url").slice(0, 24)) ? email : null;
}

export function newsletterRoutes(svc: Services) {
  const r = Router();
  const T = ["Newsletter"];

  route(
    r,
    svc,
    { method: "post", path: "/api/v1/newsletter", summary: "Sign up for new toys and offers (sends a confirmation email)", tags: T, limit: "forms", body: z.object({ email: emailSchema, consent: z.literal(true) }) },
    async ({ req, body }) => {
      const email = body.email.toLowerCase();
      const existing = await svc.db.newsletterSubscriber.findUnique({ where: { email } });
      if (!existing || existing.unsubscribedAt) {
        const token = newsletterToken(svc.env.appSecret, email, req.ctx.locale, svc.now());
        await queueMessage(svc.db, { channel: "EMAIL", to: email, template: "newsletter_confirm", locale: req.ctx.locale, payload: { url: `${svc.env.PUBLIC_WEB_URL}/api/v1/newsletter/confirm/${token}` } });
      }
      return { ok: true };
    },
  );

  const tokenParam = z.object({ token: z.string().regex(/^[A-Za-z0-9_.-]{20,600}$/) });

  // Opening the link shows a button: mail systems open links on their own to check them.
  route(r, svc, { method: "get", path: "/api/v1/newsletter/confirm/:token", summary: "Confirmation page", tags: T, params: tokenParam }, async ({ req, res, params }) => {
    const found = readToken(svc.env.appSecret, params.token, svc.now());
    if (!found) return sendPage(res, 400, req.ctx.locale, "badLink");
    sendPage(res, 200, found.locale, "confirmAsk", "confirmButton");
  });

  route(r, svc, { method: "post", path: "/api/v1/newsletter/confirm/:token", summary: "Confirm the subscription", tags: T, webhook: true, params: tokenParam }, async ({ req, res, params }) => {
    const found = readToken(svc.env.appSecret, params.token, svc.now());
    if (!found) return sendPage(res, 400, req.ctx.locale, "badLink");
    await svc.db.newsletterSubscriber.upsert({ where: { email: found.email }, create: { email: found.email, locale: found.locale }, update: { unsubscribedAt: null, locale: found.locale } });
    await svc.db.customer.updateMany({ where: { email: found.email }, data: { marketingOptIn: true } });
    sendPage(res, 200, found.locale, "confirmed");
  });

  // Opening the link shows a button (link checkers in mail systems open links without asking).
  const unsub = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{4,400}\.[A-Za-z0-9_-]{24}$/) });
  route(r, svc, { method: "get", path: "/api/v1/unsubscribe/:token", summary: "Unsubscribe page", tags: T, params: unsub }, async ({ req, res, params }) => {
    if (!readUnsubscribe(svc.env.appSecret, params.token)) return sendPage(res, 404, req.ctx.locale, "unsubBad");
    sendPage(res, 200, req.ctx.locale, "unsubAsk", "unsubButton");
  });

  // The button above, and mail apps' one-click unsubscribe (RFC 8058), post here.
  route(r, svc, { method: "post", path: "/api/v1/unsubscribe/:token", summary: "Stop marketing messages", tags: T, webhook: true, params: unsub }, async ({ req, res, params }) => {
    const email = readUnsubscribe(svc.env.appSecret, params.token);
    if (!email) return sendPage(res, 404, req.ctx.locale, "unsubBad");
    const now = svc.now();
    await svc.db.newsletterSubscriber.updateMany({ where: { email, unsubscribedAt: null }, data: { unsubscribedAt: now } });
    await svc.db.customer.updateMany({ where: { email }, data: { marketingOptIn: false } });
    sendPage(res, 200, req.ctx.locale, "unsubDone");
  });

  return r;
}
