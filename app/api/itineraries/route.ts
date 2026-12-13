import { requireUser } from "@/lib/auth";
import { createItinerarySchema } from "@/lib/domain/validation";
import { createItinerary, listItineraries } from "@/lib/domain/itinerary-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    return ok(await listItineraries(user.id));
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = createItinerarySchema.parse(await request.json());
    return ok(await createItinerary(user.id, body), 201);
  } catch (err) {
    return errorResponse(err);
  }
}
