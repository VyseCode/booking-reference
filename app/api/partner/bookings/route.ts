import { requirePartner } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Property, Room } from "@/models";
import { listPartnerBookings } from "@/lib/domain/booking-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requirePartner();
    const bookings = await listPartnerBookings(user.id);
    await connectDB();
    const propIds = [...new Set(bookings.map((b) => b.propertyId))];
    const roomIds = [...new Set(bookings.map((b) => b.roomId))];
    const [props, rooms] = await Promise.all([
      Property.find({ _id: { $in: propIds } }).select("name").lean(),
      Room.find({ _id: { $in: roomIds } }).select("name").lean(),
    ]);
    const propById = new Map(props.map((p) => [String(p._id), p.name]));
    const roomById = new Map(rooms.map((r) => [String(r._id), r.name]));
    return ok(bookings.map((b) => ({
      ...b,
      propertyName: propById.get(b.propertyId) ?? "Unknown property",
      roomName: roomById.get(b.roomId) ?? "Room",
    })));
  } catch (err) {
    return errorResponse(err);
  }
}
