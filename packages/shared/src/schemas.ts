import { z } from "zod";
import { LOCALES } from "./locales";
import { parsePhone } from "./validators";

/** Input shapes shared by the storefront forms, the admin and the API (which re-checks everything). */
export const emailSchema = z.string().trim().toLowerCase().email().max(160);

export const phoneSchema = z
  .string()
  .trim()
  .max(30)
  .transform((v, ctx) => {
    const p = parsePhone(v);
    if (!p) {
      ctx.addIssue({ code: "custom", message: "Enter a local phone number, e.g. 050-123-4567" });
      return z.NEVER;
    }
    return p.e164;
  });

/** A local delivery address. */
export const addressSchema = z.object({
  city: z.string().trim().min(2).max(60),
  street: z.string().trim().min(2).max(80),
  building: z.string().trim().min(1).max(10),
  apartment: z.string().trim().max(10).optional(),
  notes: z.string().trim().max(300).optional(),
});
export type Address = z.infer<typeof addressSchema>;

export const localeSchema = z.enum(LOCALES);

export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(200)
  .refine((v) => /[A-Za-z֐-׿؀-ۿ]/.test(v) && /\d/.test(v), "Use letters and at least one digit");

/** One line of an address, as printed on receipts and labels. */
export function formatAddress(a: Address): string {
  return [`${a.street} ${a.building}`, a.apartment ? `apt ${a.apartment}` : "", a.city].filter(Boolean).join(", ");
}
