import { requireUser } from "@/lib/auth";
import { listWishlist } from "@/lib/domain/wishlist-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    return ok(await listWishlist(user.id));
  } catch (err) {
    return errorResponse(err);
  }
}
