import type { Types } from "mongoose";

export type Id = Types.ObjectId | string;

export function idStr(id: Id): string {
  return String(id);
}

export interface PropertyDTO {
  id: string;
  name: string;
  type: string;
  city: string;
  country: string;
  address: string;
  description: string;
  stars: number;
  amenities: string[];
  gradient: string;
  lat?: number;
  lng?: number;
  reviewScore: number;
  reviewCount: number;
  ownerId: string;
  createdAt: string;
}

export interface RoomDTO {
  id: string;
  propertyId: string;
  name: string;
  capacity: number;
  beds: string;
  sizeSqm: number;
  nightlyCents: number;
  totalUnits: number;
  cancellationPolicy: "free" | "partial" | "none";
  breakfastIncluded: boolean;
  longStayDiscountsEnabled: boolean;
}

export interface BookingDTO {
  id: string;
  userId: string;
  propertyId: string;
  roomId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  roomsCount: number;
  isGroupBooking: boolean;
  groupLeadName: string;
  groupLeadEmail: string;
  guestName: string;
  guestEmail: string;
  specialRequests: string;
  status: string;
  confirmationCode: string;
  nightlyCents: number;
  nights: number;
  subtotalCents: number;
  losDiscountCents: number;
  losTierId: string | null;
  losDiscountBps: number;
  discountCents: number;
  taxesCents: number;
  serviceFeeCents: number;
  totalCents: number;
  memberDiscountBps: number;
  paymentBrand: string;
  paymentLast4: string;
  refundCents: number;
  createdAt: string;
}

export interface ReviewDTO {
  id: string;
  propertyId: string;
  bookingId: string;
  authorName: string;
  cleanliness: number;
  location: number;
  value: number;
  overall: number;
  title: string;
  body: string;
  createdAt: string;
}

export interface UserDTO {
  id: string;
  email: string;
  name: string;
  role: "traveler" | "partner";
  homeCity: string;
  bio: string;
  createdAt: string;
}

export function serialize<T extends Record<string, unknown>>(doc: T): T {
  if (doc && typeof (doc as { toJSON?: unknown }).toJSON === "function") {
    return (doc as unknown as { toJSON: () => T }).toJSON();
  }
  return doc;
}
