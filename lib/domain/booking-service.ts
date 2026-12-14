import { connectDB } from "@/lib/db";
import { Booking, Property, Room, User, type BookingDoc, type PropertyDoc, type RoomDoc } from "@/models";
import { badRequest, conflict, notFound } from "@/lib/errors";
import { paymentAdapter } from "@/lib/adapters/payment";
import { assessCancellation, computePrice, nightsBetween, rangesOverlap, todayISO } from "./pricing";
import { tierForNights } from "./loyalty";
import { validateStayDates } from "./property-service";
import type { BookingDTO } from "./types";
import { publish } from "@/lib/events";

export function toBookingDTO(b: BookingDoc): BookingDTO {
  return {
    id: String(b._id),
    userId: String(b.userId),
    propertyId: String(b.propertyId),
    roomId: String(b.roomId),
    checkIn: b.checkIn,
    checkOut: b.checkOut,
    guests: b.guests,
    roomsCount: b.roomsCount,
    isGroupBooking: b.isGroupBooking ?? false,
    groupLeadName: b.groupLeadName ?? "",
    groupLeadEmail: b.groupLeadEmail ?? "",
    guestName: b.guestName,
    guestEmail: b.guestEmail,
    specialRequests: b.specialRequests ?? "",
    status: b.status,
    confirmationCode: b.confirmationCode,
    nightlyCents: b.nightlyCents,
    nights: b.nights,
    subtotalCents: b.subtotalCents,
    losDiscountCents: b.losDiscountCents ?? 0,
    losTierId: b.losTierId ?? null,
    losDiscountBps: b.losDiscountBps ?? 0,
    discountCents: b.discountCents,
    taxesCents: b.taxesCents,
    serviceFeeCents: b.serviceFeeCents,
    totalCents: b.totalCents,
    memberDiscountBps: b.memberDiscountBps ?? 0,
    paymentBrand: b.paymentBrand ?? "Card",
    paymentLast4: b.paymentLast4 ?? "",
    refundCents: b.refundCents ?? 0,
    createdAt: b.createdAt.toISOString(),
  };
}

async function completedNights(userId: string): Promise<number> {
  const bookings = await Booking.find({ userId, status: "completed" }).select("nights").lean();
  return bookings.reduce((s, b) => s + b.nights, 0);
}

async function assertCapacity(room: RoomDoc, checkIn: string, checkOut: string, roomsCount: number, excludeBookingId?: string): Promise<void> {
  const query: Record<string, unknown> = {
    roomId: room._id,
    status: { $in: ["confirmed", "completed"] },
    checkIn: { $lt: checkOut },
    checkOut: { $gt: checkIn },
  };
  if (excludeBookingId) query._id = { $ne: excludeBookingId };
  const overlapping = await Booking.find(query).select("checkIn checkOut roomsCount").lean();
  // Per-night occupancy: a booking only blocks nights it actually covers.
  for (let d = checkIn; d < checkOut; d = nextDay(d)) {
    const used = overlapping
      .filter((b) => b.checkIn <= d && d < b.checkOut)
      .reduce((s, b) => s + b.roomsCount, 0);
    if (used + roomsCount > room.totalUnits) {
      throw conflict(`Only ${Math.max(0, room.totalUnits - used)} unit(s) left for ${d} — this room is sold out for part of your dates`);
    }
  }
}

function nextDay(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function makeConfirmationCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `TN-${code}`;
}

export interface CreateBookingInput {
  propertyId: string;
  roomId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  roomsCount: number;
  isGroupBooking?: boolean;
  groupLeadName?: string;
  groupLeadEmail?: string;
  guestName: string;
  guestEmail: string;
  specialRequests?: string;
  payment: { cardNumber: string; cardholder: string; expiry: string; cvc: string };
}

export async function createBooking(userId: string, input: CreateBookingInput): Promise<BookingDTO> {
  await connectDB();
  validateStayDates(input.checkIn, input.checkOut);
  const property = (await Property.findById(input.propertyId).lean()) as PropertyDoc | null;
  if (!property) throw notFound("Property not found");
  const room = (await Room.findOne({ _id: input.roomId, propertyId: input.propertyId }).lean()) as RoomDoc | null;
  if (!room) throw notFound("Room not found at this property");
  if (input.guests > room.capacity * input.roomsCount) {
    throw badRequest(`This room sleeps ${room.capacity}; ${input.roomsCount} room(s) cannot host ${input.guests} guests`);
  }
  await assertCapacity(room, input.checkIn, input.checkOut, input.roomsCount);

  const nightsDone = await completedNights(userId);
  const tier = tierForNights(nightsDone);
  const price = computePrice({
    nightlyCents: room.nightlyCents,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    memberDiscountBps: tier.discountBps,
    longStayDiscountsEnabled: room.longStayDiscountsEnabled ?? true,
  });
  // roomsCount multiplies the per-room price.
  const totalPrice = {
    ...price,
    subtotalCents: price.subtotalCents * input.roomsCount,
    losDiscountCents: price.losDiscountCents * input.roomsCount,
    discountCents: price.discountCents * input.roomsCount,
    taxesCents: price.taxesCents * input.roomsCount,
    serviceFeeCents: price.serviceFeeCents * input.roomsCount,
    totalCents: price.totalCents * input.roomsCount,
  };

  const payment = await paymentAdapter.authorize({
    amountCents: totalPrice.totalCents,
    cardNumber: input.payment.cardNumber,
    cardholder: input.payment.cardholder,
    expiry: input.payment.expiry,
    cvc: input.payment.cvc,
  });
  if (!payment.approved) {
    throw badRequest(payment.declineReason ?? "Payment declined");
  }

  const booking = await Booking.create({
    userId,
    propertyId: input.propertyId,
    roomId: input.roomId,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    guests: input.guests,
    roomsCount: input.roomsCount,
    isGroupBooking: input.isGroupBooking ?? false,
    groupLeadName: input.groupLeadName ?? "",
    groupLeadEmail: input.groupLeadEmail ?? "",
    guestName: input.guestName,
    guestEmail: input.guestEmail,
    specialRequests: input.specialRequests ?? "",
    status: "confirmed",
    confirmationCode: makeConfirmationCode(),
    nightlyCents: room.nightlyCents,
    nights: totalPrice.nights,
    subtotalCents: totalPrice.subtotalCents,
    losDiscountCents: totalPrice.losDiscountCents,
    losTierId: totalPrice.losTierId,
    losDiscountBps: totalPrice.losDiscountBps,
    discountCents: totalPrice.discountCents,
    taxesCents: totalPrice.taxesCents,
    serviceFeeCents: totalPrice.serviceFeeCents,
    totalCents: totalPrice.totalCents,
    memberDiscountBps: tier.discountBps,
    paymentBrand: payment.brand,
    paymentLast4: payment.last4,
    authorizationCode: payment.authorizationCode ?? "",
  });
  publish({ type: "booking.created", entity: "booking", entityId: String(booking._id), version: 1 });
  return toBookingDTO(booking);
}

export async function listUserBookings(userId: string): Promise<BookingDTO[]> {
  await connectDB();
  const bookings = (await Booking.find({ userId }).sort({ createdAt: -1 }).lean()) as BookingDoc[];
  return bookings.map(toBookingDTO);
}

export async function getBookingForUser(userId: string, bookingId: string): Promise<BookingDTO> {
  await connectDB();
  const booking = (await Booking.findById(bookingId).lean()) as BookingDoc | null;
  if (!booking || String(booking.userId) !== userId) throw notFound("Booking not found");
  return toBookingDTO(booking);
}

export async function cancelBooking(userId: string, bookingId: string): Promise<BookingDTO & { refundCents: number; refundId: string }> {
  await connectDB();
  const booking = (await Booking.findById(bookingId).lean()) as BookingDoc | null;
  if (!booking || String(booking.userId) !== userId) throw notFound("Booking not found");
  if (booking.status === "cancelled") throw conflict("This booking is already cancelled");
  if (booking.status === "completed") throw conflict("A completed stay cannot be cancelled");

  const room = (await Room.findById(booking.roomId).lean()) as RoomDoc | null;
  const policy = room?.cancellationPolicy ?? "free";
  const assessment = assessCancellation({ policy, checkIn: booking.checkIn });
  const refundCents = Math.round((booking.totalCents * assessment.refundBps) / 10_000);
  let refundId = "";
  if (refundCents > 0 && booking.authorizationCode) {
    const refund = await paymentAdapter.refund(booking.authorizationCode, refundCents);
    refundId = refund.refundId;
  }
  const updated = await Booking.findByIdAndUpdate(
    bookingId,
    { $set: { status: "cancelled", refundCents, refundId, cancelledAt: new Date() } },
    { new: true },
  ).lean();
  publish({ type: "booking.cancelled", entity: "booking", entityId: bookingId, version: 1, payload: { refundCents } });
  return { ...toBookingDTO(updated as BookingDoc), refundCents, refundId };
}

export async function modifyBooking(
  userId: string,
  bookingId: string,
  patch: { checkIn?: string; checkOut?: string },
): Promise<BookingDTO> {
  await connectDB();
  const booking = (await Booking.findById(bookingId).lean()) as BookingDoc | null;
  if (!booking || String(booking.userId) !== userId) throw notFound("Booking not found");
  if (booking.status !== "confirmed") throw conflict("Only confirmed bookings can be modified");
  const checkIn = patch.checkIn ?? booking.checkIn;
  const checkOut = patch.checkOut ?? booking.checkOut;
  validateStayDates(checkIn, checkOut);
  const room = (await Room.findById(booking.roomId).lean()) as RoomDoc | null;
  if (!room) throw notFound("Room no longer exists");
  await assertCapacity(room, checkIn, checkOut, booking.roomsCount, bookingId);

  const price = computePrice({
    nightlyCents: booking.nightlyCents,
    checkIn,
    checkOut,
    memberDiscountBps: booking.memberDiscountBps ?? 0,
    longStayDiscountsEnabled: room.longStayDiscountsEnabled ?? true,
  });
  const updated = await Booking.findByIdAndUpdate(
    bookingId,
    {
      $set: {
        checkIn,
        checkOut,
        nights: price.nights,
        subtotalCents: price.subtotalCents * booking.roomsCount,
        losDiscountCents: price.losDiscountCents * booking.roomsCount,
        losTierId: price.losTierId,
        losDiscountBps: price.losDiscountBps,
        discountCents: price.discountCents * booking.roomsCount,
        taxesCents: price.taxesCents * booking.roomsCount,
        serviceFeeCents: price.serviceFeeCents * booking.roomsCount,
        totalCents: price.totalCents * booking.roomsCount,
      },
    },
    { new: true },
  ).lean();
  publish({ type: "booking.modified", entity: "booking", entityId: bookingId, version: 1 });
  return toBookingDTO(updated as BookingDoc);
}

export async function listPartnerBookings(ownerId: string): Promise<BookingDTO[]> {
  await connectDB();
  const props = await Property.find({ ownerId }).select("_id").lean();
  const ids = props.map((p) => p._id);
  if (!ids.length) return [];
  const bookings = (await Booking.find({ propertyId: { $in: ids } }).sort({ createdAt: -1 }).limit(200).lean()) as BookingDoc[];
  return bookings.map(toBookingDTO);
}

export async function getLoyaltySummary(userId: string) {
  await connectDB();
  const user = (await User.findById(userId).lean()) as { name: string; email: string } | null;
  const nights = await completedNights(userId);
  const tier = tierForNights(nights);
  const bookings = await Booking.find({ userId, status: { $in: ["confirmed", "completed"] } }).select("nights totalCents").lean();
  const upcomingNights = bookings.reduce((s, b) => s + b.nights, 0);
  const lifetimeSpendCents = bookings.reduce((s, b) => s + b.totalCents, 0);
  return {
    user: user ? { name: user.name, email: user.email } : null,
    completedNights: nights,
    upcomingNights,
    lifetimeSpendCents,
    tier,
  };
}

export { rangesOverlap, nightsBetween, todayISO };
