import { connectDB } from "@/lib/db";
import { Property, Wishlist, type PropertyDoc } from "@/models";
import { notFound } from "@/lib/errors";
import { toPropertyDTO, type SearchResultItem } from "./property-service";
import { publish } from "@/lib/events";

export async function addToWishlist(userId: string, propertyId: string): Promise<{ added: boolean }> {
  await connectDB();
  const property = (await Property.findById(propertyId).select("_id").lean()) as PropertyDoc | null;
  if (!property) throw notFound("Property not found");
  const result = await Wishlist.updateOne(
    { userId, propertyId },
    { $setOnInsert: { userId, propertyId } },
    { upsert: true },
  );
  publish({ type: "wishlist.added", entity: "wishlist", entityId: propertyId, version: 1 });
  return { added: result.upsertedCount > 0 };
}

export async function removeFromWishlist(userId: string, propertyId: string): Promise<{ removed: boolean }> {
  await connectDB();
  const result = await Wishlist.deleteOne({ userId, propertyId });
  publish({ type: "wishlist.removed", entity: "wishlist", entityId: propertyId, version: 1 });
  return { removed: result.deletedCount > 0 };
}

export async function listWishlist(userId: string): Promise<SearchResultItem[]> {
  await connectDB();
  const entries = await Wishlist.find({ userId }).sort({ createdAt: -1 }).lean();
  if (!entries.length) return [];
  const ids = entries.map((e) => e.propertyId);
  const props = (await Property.find({ _id: { $in: ids } }).lean()) as PropertyDoc[];
  const byId = new Map(props.map((p) => [String(p._id), p]));
  return ids
    .map((id) => byId.get(String(id)))
    .filter((p): p is PropertyDoc => Boolean(p))
    .map((p) => ({ ...toPropertyDTO(p), fromPriceCents: null, available: null, personaBoost: 0 }));
}

export async function wishlistPropertyIds(userId: string): Promise<string[]> {
  await connectDB();
  const entries = await Wishlist.find({ userId }).select("propertyId").lean();
  return entries.map((e) => String(e.propertyId));
}
