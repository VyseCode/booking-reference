import { requireUser } from "@/lib/auth";
import { modifyBookingSchema } from "@/lib/domain/validation";
import { modifyBooking } from "@/lib/domain/booking-service";
import { errorResponse, ok } from "@/lib/errors";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = modifyBookingSchema.parse(await request.json());
    return ok(await modifyBooking(user.id, id, body));
  } catch (err) {
    return errorResponse(err);
  }
}
