import type { Metadata } from "next";
import { cookies } from "next/headers";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@toyverse/shared";
import { at, type AdminKey } from "./i18n";

/** The admin's language: the staff member's choice, else the shop language they last browsed, else Arabic. */
export async function adminLocale(): Promise<Locale> {
  const jar = await cookies();
  const chosen = jar.get("tv_admin_locale")?.value ?? jar.get("tv_locale")?.value;
  return isLocale(chosen) ? chosen : DEFAULT_LOCALE;
}

/** A screen's tab title in the admin's language. */
export async function adminTitle(key: AdminKey): Promise<Metadata> {
  return { title: at(await adminLocale(), key) };
}
