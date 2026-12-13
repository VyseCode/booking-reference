import { requireUser } from "@/lib/auth";
import { getLoyaltySummary } from "@/lib/domain/booking-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    return ok(await getLoyaltySummary(user.id));
  } catch (err) {
    return errorResponse(err);
  }
}
