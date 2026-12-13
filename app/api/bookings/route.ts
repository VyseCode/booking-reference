import { requireUser } from "@/lib/auth";
import { createBookingSchema } from "@/lib/domain/validation";
import { createBooking, listUserBookings } from "@/lib/domain/booking-service";
import { connectDB } from "@/lib/db";
import { Property, Room } from "@/models";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    const bookings = await listUserBookings(user.id);
    await connectDB();
    const propIds = [...new Set(bookings.map((b) => b.propertyId))];
    const roomIds = [...new Set(bookings.map((b) => b.roomId))];
    const [props, rooms] = await Promise.all([
      Property.find({ _id: { $in: propIds } }).select("name city gradient").lean(),
      Room.find({ _id: { $in: roomIds } }).select("name cancellationPolicy").lean(),
    ]);
    const propById = new Map(props.map((p) => [String(p._id), p]));
    const roomById = new Map(rooms.map((r) => [String(r._id), r]));
    const enriched = bookings.map((b) => ({
      ...b,
      propertyName: propById.get(b.propertyId)?.name ?? "Unknown property",
      propertyCity: propById.get(b.propertyId)?.city ?? "",
      propertyGradient: propById.get(b.propertyId)?.gradient ?? "",
      roomName: roomById.get(b.roomId)?.name ?? "Room",
      cancellationPolicy: roomById.get(b.roomId)?.cancellationPolicy ?? "free",
    }));
    return ok(enriched);
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = createBookingSchema.parse(await request.json());
    const booking = await createBooking(user.id, body);
    return ok({ booking }, 201);
  } catch (err) {
    return errorResponse(err);
  }
}
