import type { Db } from "../../lib/db";

/** Moves a visitor's saved toys into their account when they sign in. */
export async function mergeGuestWishlist(db: Db, guestToken: string | undefined, customerId: string) {
  if (!guestToken) return;
  const items = await db.wishlistItem.findMany({ where: { guestToken } });
  for (const i of items) {
    await db.wishlistItem.upsert({ where: { customerId_productId: { customerId, productId: i.productId } }, create: { customerId, productId: i.productId }, update: {} });
  }
  await db.wishlistItem.deleteMany({ where: { guestToken } });
}
