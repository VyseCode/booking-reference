import { searchQuerySchema } from "@/lib/domain/validation";
import { searchProperties } from "@/lib/domain/property-service";
import { getSessionUser } from "@/lib/auth";
import { wishlistPropertyIds } from "@/lib/domain/wishlist-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const raw = Object.fromEntries(url.searchParams.entries());
    const parsed = searchQuerySchema.parse(raw);
    const result = await searchProperties({
      q: parsed.q,
      city: parsed.city,
      checkIn: parsed.checkIn,
      checkOut: parsed.checkOut,
      guests: parsed.guests,
      rooms: parsed.rooms,
      types: parsed.types ? parsed.types.split(",").filter(Boolean) : undefined,
      amenities: parsed.amenities ? parsed.amenities.split(",").filter(Boolean) : undefined,
      minPrice: parsed.minPrice,
      maxPrice: parsed.maxPrice,
      minStars: parsed.minStars,
      minScore: parsed.minScore,
      freeCancellation: parsed.freeCancellation === "true",
      persona: parsed.persona,
      sort: parsed.sort,
      page: parsed.page,
      limit: parsed.limit,
    });
    const session = await getSessionUser();
    const wishlistIds = session ? await wishlistPropertyIds(session.id) : [];
    return ok({ ...result, wishlistIds });
  } catch (err) {
    return errorResponse(err);
  }
}
