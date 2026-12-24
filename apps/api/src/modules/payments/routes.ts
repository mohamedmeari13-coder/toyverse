import { Router, type Request } from "express";
import { z } from "zod";
import { isLocale, type Locale } from "@toyverse/shared";
import type { Services } from "../../lib/context";
import { route } from "../../lib/http";
import { HttpError } from "../../lib/errors";
import { signSandbox } from "./sandbox";
import { handleProviderMessage } from "./service";
import type { WebhookRequest } from "./types";

const provider = z.object({ provider: z.string().regex(/^[a-z]{2,20}$/) });

/** The exact message the provider sent: headers, raw bytes (for signatures) and the address's query. */
function messageOf(req: Request): WebhookRequest {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v === undefined) continue;
    headers.set(k, Array.isArray(v) ? v.join(", ") : v);
  }
  const at = req.originalUrl.indexOf("?");
  return { headers, rawBody: req.rawBody?.toString("utf8") ?? "", query: new URLSearchParams(at >= 0 ? req.originalUrl.slice(at + 1) : "") };
}

/**
 * Messages from the payment companies. The webhook is how a payment is confirmed: server to server,
 * signed or carrying the secret key from the address we gave, and each event is applied once. The
 * return address is where some providers send the shopper's browser back; it checks the payment
 * the same way and then shows the order's confirmation page.
 */
export function paymentRoutes(svc: Services) {
  const r = Router();

  for (const method of ["post", "get"] as const) {
    route(
      r,
      svc,
      { method, path: "/api/v1/payments/webhooks/:provider", summary: "Payment provider notification (verified, applied once)", tags: ["Payments"], webhook: true, params: provider },
      async ({ req, res, params }) => {
        const out = await handleProviderMessage(svc, params.provider, messageOf(req));
        res.status(out.status).type("text/plain").send(out.status === 200 ? "OK" : "ERROR");
      },
    );

    route(
      r,
      svc,
      { method, path: "/api/v1/payments/return/:provider", summary: "The shopper's browser coming back from the payment page", tags: ["Payments"], webhook: true, params: provider },
      async ({ req, res, params }) => {
        const web = svc.env.PUBLIC_WEB_URL.replace(/\/$/, "");
        let target = `${web}/`;
        try {
          const out = await handleProviderMessage(svc, params.provider, messageOf(req));
          if (out.orderNumber) {
            const order = await svc.db.order.findUnique({ where: { number: out.orderNumber }, select: { locale: true } });
            const locale: Locale = order && isLocale(order.locale) ? order.locale : "ar";
            const failed = out.result?.status === "failed" ? "&failed=1" : "";
            target = `${web}/${locale}/checkout/complete?order=${encodeURIComponent(out.orderNumber)}${failed}`;
          }
        } catch (err) {
          // The webhook and the confirmation page's own check will still settle the payment.
          svc.logger.warn({ err, provider: params.provider }, "payment return could not be processed");
        }
        res.redirect(303, target);
      },
    );
  }

  // The development test page posts its result here; it becomes a signed message like a real provider's.
  // Only while the sandbox is switched on (never in production).
  route(
    r,
    svc,
    { method: "post", path: "/api/v1/payments/sandbox/:id", summary: "Development only: finish a test payment", tags: ["Payments"], params: z.object({ id: z.string().max(40) }), body: z.object({ outcome: z.enum(["captured", "failed"]) }) },
    async ({ params, body }) => {
      if (!svc.payments.get("sandbox")) throw new HttpError(404, "not_found", "Not available");
      const p = await svc.db.payment.findUnique({ where: { id: params.id }, include: { order: { select: { number: true } } } });
      if (!p || p.provider !== "SANDBOX") throw new HttpError(404, "not_found", "Payment not found");
      const raw = JSON.stringify({ id: `sbx_evt_${p.id}_${body.outcome}`, paymentId: p.id, outcome: body.outcome, amountMinor: p.amountMinor, currency: "ILS" });
      const out = await handleProviderMessage(svc, "sandbox", { headers: new Headers({ "x-sandbox-signature": signSandbox(svc.env.appSecret, raw) }), rawBody: raw, query: new URLSearchParams() });
      return { status: out.result?.status ?? "pending", orderNumber: p.order?.number ?? null };
    },
  );
  route(r, svc, { method: "get", path: "/api/v1/payments/sandbox/:id", summary: "Development only: the amount of a test payment", tags: ["Payments"], params: z.object({ id: z.string().max(40) }) }, async ({ params }) => {
    if (!svc.payments.get("sandbox")) throw new HttpError(404, "not_found", "Not available");
    const p = await svc.db.payment.findUnique({ where: { id: params.id }, include: { order: { select: { number: true } } } });
    if (!p || p.provider !== "SANDBOX") throw new HttpError(404, "not_found", "Payment not found");
    return { amountMinor: p.amountMinor, status: p.status, orderNumber: p.order?.number ?? null };
  });

  return r;
}
