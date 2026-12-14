import mongoose, { Schema, type InferSchemaType, type Model, type Types } from "mongoose";
import { AMENITY_IDS, PROPERTY_TYPES } from "@/lib/domain/validation";

function cached<T>(name: string, schema: Schema<T>): Model<T> {
  return (mongoose.models[name] as Model<T> | undefined) ?? mongoose.model<T>(name, schema);
}

/* ---------------- User ---------------- */
const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["traveler", "partner"], default: "traveler", required: true },
    homeCity: { type: String, trim: true, maxlength: 80, default: "" },
    bio: { type: String, trim: true, maxlength: 500, default: "" },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
userSchema.index({ role: 1, createdAt: -1 });
export type UserDoc = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId };
export const User = cached("User", userSchema);

/* ---------------- Property ---------------- */
const propertySchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    type: { type: String, enum: PROPERTY_TYPES, required: true },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    country: { type: String, required: true, trim: true, maxlength: 80 },
    address: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    stars: { type: Number, required: true, min: 1, max: 5 },
    amenities: { type: [String], enum: AMENITY_IDS, default: [] },
    gradient: { type: String, trim: true, maxlength: 120, default: "linear-gradient(135deg,#003580,#0071c5)" },
    lat: { type: Number, min: -90, max: 90 },
    lng: { type: Number, min: -180, max: 180 },
    reviewScore: { type: Number, default: 0, min: 0, max: 10 },
    reviewCount: { type: Number, default: 0, min: 0 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
propertySchema.index({ city: 1, reviewScore: -1, _id: -1 });
propertySchema.index({ type: 1, stars: -1 });
propertySchema.index({ ownerId: 1, createdAt: -1 });
propertySchema.index({ name: "text", city: "text", description: "text" });
export type PropertyDoc = InferSchemaType<typeof propertySchema> & { _id: Types.ObjectId };
export const Property = cached("Property", propertySchema);

/* ---------------- Room ---------------- */
const roomSchema = new Schema(
  {
    propertyId: { type: Schema.Types.ObjectId, ref: "Property", required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    capacity: { type: Number, required: true, min: 1, max: 16 },
    beds: { type: String, required: true, trim: true, maxlength: 80 },
    sizeSqm: { type: Number, required: true, min: 8, max: 1000 },
    nightlyCents: { type: Number, required: true, min: 100, max: 10_000_000 },
    totalUnits: { type: Number, required: true, min: 1, max: 200, default: 1 },
    cancellationPolicy: { type: String, enum: ["free", "partial", "none"], default: "free", required: true },
    breakfastIncluded: { type: Boolean, default: false },
    // Long-stay discounts (issue #7): partner opt-in per room; default on.
    longStayDiscountsEnabled: { type: Boolean, default: true },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
roomSchema.index({ propertyId: 1, nightlyCents: 1 });
export type RoomDoc = InferSchemaType<typeof roomSchema> & { _id: Types.ObjectId };
export const Room = cached("Room", roomSchema);

/* ---------------- Booking ---------------- */
const bookingSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    propertyId: { type: Schema.Types.ObjectId, ref: "Property", required: true },
    roomId: { type: Schema.Types.ObjectId, ref: "Room", required: true },
    checkIn: { type: String, required: true },
    checkOut: { type: String, required: true },
    guests: { type: Number, required: true, min: 1, max: 60 },
    roomsCount: { type: Number, required: true, min: 1, max: 30, default: 1 },
    // Group bookings (issue #7): lead-booker details for >8-room bookings.
    isGroupBooking: { type: Boolean, default: false },
    groupLeadName: { type: String, trim: true, maxlength: 80, default: "" },
    groupLeadEmail: { type: String, trim: true, lowercase: true, default: "" },
    guestName: { type: String, required: true, trim: true, maxlength: 80 },
    guestEmail: { type: String, required: true, trim: true, lowercase: true },
    specialRequests: { type: String, trim: true, maxlength: 1000, default: "" },
    status: { type: String, enum: ["confirmed", "cancelled", "completed"], default: "confirmed", required: true },
    confirmationCode: { type: String, required: true, unique: true },
    nightlyCents: { type: Number, required: true },
    nights: { type: Number, required: true },
    subtotalCents: { type: Number, required: true },
    // Length-of-stay discount snapshot (issue #7); subtotalCents is post-LOS.
    losDiscountCents: { type: Number, default: 0 },
    losTierId: { type: String, enum: ["weekly", "monthly", null], default: null },
    losDiscountBps: { type: Number, default: 0 },
    discountCents: { type: Number, required: true, default: 0 },
    taxesCents: { type: Number, required: true },
    serviceFeeCents: { type: Number, required: true },
    totalCents: { type: Number, required: true },
    memberDiscountBps: { type: Number, default: 0 },
    paymentBrand: { type: String, default: "Card" },
    paymentLast4: { type: String, default: "" },
    authorizationCode: { type: String, default: "" },
    refundCents: { type: Number, default: 0 },
    refundId: { type: String, default: "" },
    cancelledAt: { type: Date },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
bookingSchema.index({ userId: 1, createdAt: -1, _id: -1 });
bookingSchema.index({ propertyId: 1, status: 1, checkIn: 1 });
bookingSchema.index({ roomId: 1, status: 1, checkIn: 1, checkOut: 1 });
export type BookingDoc = InferSchemaType<typeof bookingSchema> & { _id: Types.ObjectId };
export const Booking = cached("Booking", bookingSchema);

/* ---------------- Review ---------------- */
const reviewSchema = new Schema(
  {
    propertyId: { type: Schema.Types.ObjectId, ref: "Property", required: true },
    bookingId: { type: Schema.Types.ObjectId, ref: "Booking", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    authorName: { type: String, required: true, trim: true, maxlength: 80 },
    cleanliness: { type: Number, required: true, min: 1, max: 10 },
    location: { type: Number, required: true, min: 1, max: 10 },
    value: { type: Number, required: true, min: 1, max: 10 },
    overall: { type: Number, required: true, min: 1, max: 10 },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
reviewSchema.index({ propertyId: 1, createdAt: -1, _id: -1 });
reviewSchema.index({ bookingId: 1 }, { unique: true });
export type ReviewDoc = InferSchemaType<typeof reviewSchema> & { _id: Types.ObjectId };
export const Review = cached("Review", reviewSchema);

/* ---------------- Wishlist ---------------- */
const wishlistSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    propertyId: { type: Schema.Types.ObjectId, ref: "Property", required: true },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
wishlistSchema.index({ userId: 1, propertyId: 1 }, { unique: true });
wishlistSchema.index({ userId: 1, createdAt: -1 });
export type WishlistDoc = InferSchemaType<typeof wishlistSchema> & { _id: Types.ObjectId };
export const Wishlist = cached("Wishlist", wishlistSchema);

/* ---------------- Itinerary (creative) ---------------- */
const itineraryLegSchema = new Schema(
  {
    propertyId: { type: Schema.Types.ObjectId, ref: "Property", required: true },
    checkIn: { type: String, required: true },
    checkOut: { type: String, required: true },
  },
  { _id: false, strict: true },
);
const itinerarySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    legs: { type: [itineraryLegSchema], required: true },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
itinerarySchema.index({ userId: 1, createdAt: -1, _id: -1 });
export type ItineraryDoc = InferSchemaType<typeof itinerarySchema> & { _id: Types.ObjectId };
export const Itinerary = cached("Itinerary", itinerarySchema);
