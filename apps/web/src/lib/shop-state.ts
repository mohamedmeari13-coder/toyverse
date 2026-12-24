"use client";

import { create } from "zustand";
import type { Locale } from "@toyverse/shared";
import { api, ApiError } from "./client-api";
import type { Cart } from "./types";

/*
 * Shopping state shared by every page (Zustand): the cart (kept by the API, found by cookie), saved
 * toys, the cart drawer and short messages. Prices and stock always come from the API: the
 * browser never decides an amount.
 */
interface ShopState {
  cart: Cart | null;
  cartOpen: boolean;
  saved: Set<string>;
  toast: { id: number; text: string; tone: "ok" | "error" } | null;
  busy: string | null;
  load(locale: Locale): Promise<void>;
  setCart(cart: Cart): void;
  setCartOpen(open: boolean): void;
  add(locale: Locale, item: { variantId?: string; bundleId?: string; quantity?: number }, okText: string, failText: string): Promise<boolean>;
  setQuantity(locale: Locale, key: string, quantity: number, failText: string): Promise<void>;
  remove(locale: Locale, key: string, failText: string): Promise<void>;
  toggleSaved(locale: Locale, productId: string, failText: string): Promise<void>;
  notify(text: string, tone?: "ok" | "error"): void;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;
let loaded: Locale | null = null;

export const useShop = create<ShopState>((set, get) => ({
  cart: null,
  cartOpen: false,
  saved: new Set(),
  toast: null,
  busy: null,

  async load(locale) {
    if (loaded === locale) return;
    loaded = locale;
    const [cart, wish] = await Promise.allSettled([api<Cart>("/cart", { locale }), api<{ products: { id: string }[] }>("/wishlist", { locale })]);
    if (cart.status === "fulfilled") set({ cart: cart.value });
    if (wish.status === "fulfilled") set({ saved: new Set(wish.value.products.map((p) => p.id)) });
  },

  setCart: (cart) => set({ cart }),
  setCartOpen: (cartOpen) => set({ cartOpen }),

  async add(locale, item, okText, failText) {
    const key = item.variantId ?? item.bundleId ?? "";
    set({ busy: key });
    try {
      const cart = await api<Cart>("/cart/items", { method: "POST", body: { quantity: 1, ...item }, locale });
      set({ cart, cartOpen: true });
      get().notify(okText);
      return true;
    } catch (e) {
      get().notify(e instanceof ApiError ? e.message : failText, "error");
      return false;
    } finally {
      set({ busy: null });
    }
  },

  async setQuantity(locale, key, quantity, failText) {
    try {
      set({ cart: await api<Cart>(`/cart/items/${key}`, { method: "PATCH", body: { quantity }, locale }) });
    } catch (e) {
      get().notify(e instanceof ApiError ? e.message : failText, "error");
    }
  },

  async remove(locale, key, failText) {
    try {
      set({ cart: await api<Cart>(`/cart/items/${key}`, { method: "DELETE", locale }) });
    } catch (e) {
      get().notify(e instanceof ApiError ? e.message : failText, "error");
    }
  },

  async toggleSaved(locale, productId, failText) {
    const was = get().saved.has(productId);
    const flip = (on: boolean) => {
      const next = new Set(get().saved);
      if (on) next.add(productId);
      else next.delete(productId);
      set({ saved: next });
    };
    flip(!was);
    try {
      if (was) await api(`/wishlist/${productId}`, { method: "DELETE", locale });
      else await api("/wishlist", { method: "POST", body: { productId }, locale });
    } catch {
      flip(was);
      get().notify(failText, "error");
    }
  },

  notify(text, tone = "ok") {
    set({ toast: { id: Date.now(), text, tone } });
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => set({ toast: null }), 4200);
  },
}));
