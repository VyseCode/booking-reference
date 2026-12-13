import { connectDB } from "@/lib/db";
import { Property } from "@/models";
import { getSessionUser } from "@/lib/auth";
import { searchProperties } from "@/lib/domain/property-service";
import { wishlistPropertyIds } from "@/lib/domain/wishlist-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    await connectDB();
    const [featured, cityRows, session] = await Promise.all([
      searchProperties({ guests: 2, rooms: 1, sort: "rating", page: 1, limit: 6 }),
      Property.aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$city", count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
      ]),
      getSessionUser(),
    ]);
    const wishlistIds = session ? await wishlistPropertyIds(session.id) : [];
    return ok({
      featured: featured.items,
      cities: cityRows.map((c) => ({ city: c._id, count: c.count })),
      wishlistIds,
    });
  } catch (err) {
    return errorResponse(err);
  }
}
