import { requirePartner } from "@/lib/auth";
import { listPartnerProperties } from "@/lib/domain/property-service";
import { listPartnerBookings } from "@/lib/domain/booking-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requirePartner();
    const [properties, bookings] = await Promise.all([
      listPartnerProperties(user.id),
      listPartnerBookings(user.id),
    ]);
    return ok({ properties, bookings });
  } catch (err) {
    return errorResponse(err);
  }
}
