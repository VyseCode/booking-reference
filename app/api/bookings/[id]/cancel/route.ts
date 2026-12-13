import { requireUser } from "@/lib/auth";
import { cancelBooking } from "@/lib/domain/booking-service";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    return ok(await cancelBooking(user.id, id));
  } catch (err) {
    return errorResponse(err);
  }
}
