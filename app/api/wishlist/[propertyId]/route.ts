import { requireUser } from "@/lib/auth";
import { addToWishlist, removeFromWishlist } from "@/lib/domain/wishlist-service";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(_request: Request, context: { params: Promise<{ propertyId: string }> }) {
  try {
    const user = await requireUser();
    const { propertyId } = await context.params;
    return ok(await addToWishlist(user.id, propertyId), 201);
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ propertyId: string }> }) {
  try {
    const user = await requireUser();
    const { propertyId } = await context.params;
    return ok(await removeFromWishlist(user.id, propertyId));
  } catch (err) {
    return errorResponse(err);
  }
}
