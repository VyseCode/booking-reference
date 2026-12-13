import { connectDB } from "@/lib/db";
import { Booking, Review, User, type BookingDoc, type ReviewDoc } from "@/models";
import { conflict, notFound } from "@/lib/errors";
import { recomputeReviewStats } from "./property-service";
import type { ReviewDTO } from "./types";
import { publish } from "@/lib/events";
import { todayISO } from "./pricing";

export function toReviewDTO(r: ReviewDoc): ReviewDTO {
  return {
    id: String(r._id),
    propertyId: String(r.propertyId),
    bookingId: String(r.bookingId),
    authorName: r.authorName,
    cleanliness: r.cleanliness,
    location: r.location,
    value: r.value,
    overall: r.overall,
    title: r.title,
    body: r.body,
    createdAt: r.createdAt.toISOString(),
  };
}

export async function createReview(
  userId: string,
  input: { bookingId: string; cleanliness: number; location: number; value: number; title: string; body: string },
): Promise<ReviewDTO> {
  await connectDB();
  const booking = (await Booking.findById(input.bookingId).lean()) as BookingDoc | null;
  if (!booking || String(booking.userId) !== userId) throw notFound("Booking not found");
  // Post-stay only: checkout must be in the past (or booking marked completed).
  const stayed = booking.status === "completed" || booking.checkOut <= todayISO();
  if (!stayed) throw conflict("You can review this property after your stay ends");
  const existing = await Review.findOne({ bookingId: input.bookingId }).select("_id").lean();
  if (existing) throw conflict("You have already reviewed this stay");
  const user = (await User.findById(userId).select("name").lean()) as { name: string } | null;
  const overall = Math.round(((input.cleanliness + input.location + input.value) / 3) * 10) / 10;
  const review = await Review.create({
    propertyId: booking.propertyId,
    bookingId: booking._id,
    userId,
    authorName: user?.name ?? booking.guestName,
    cleanliness: input.cleanliness,
    location: input.location,
    value: input.value,
    overall,
    title: input.title,
    body: input.body,
  });
  await recomputeReviewStats(String(booking.propertyId));
  publish({ type: "review.created", entity: "review", entityId: String(review._id), version: 1 });
  return toReviewDTO(review);
}

export async function listPropertyReviews(propertyId: string, limit = 20): Promise<ReviewDTO[]> {
  await connectDB();
  const reviews = (await Review.find({ propertyId }).sort({ createdAt: -1 }).limit(limit).lean()) as ReviewDoc[];
  return reviews.map(toReviewDTO);
}
