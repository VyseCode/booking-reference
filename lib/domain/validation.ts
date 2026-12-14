import { z } from "zod";

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Enter a valid email address"));

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long")
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Password needs a letter and a number");

export const dateISO = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), "Invalid date");

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Name is too short").max(80),
    email: emailSchema,
    password: passwordSchema,
    role: z.enum(["traveler", "partner"]).default("traveler"),
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1).max(128),
  })
  .strict();

export const AMENITY_IDS = [
  "wifi",
  "pool",
  "spa",
  "parking",
  "breakfast",
  "restaurant",
  "bar",
  "gym",
  "kitchen",
  "pets-allowed",
  "airport-shuttle",
  "room-service",
  "workspace",
  "garden",
  "family-rooms",
  "air-conditioning",
  "hot-tub",
  "beach-access",
] as const;

export const PROPERTY_TYPES = [
  "hotel",
  "apartment",
  "resort",
  "villa",
  "boutique",
  "hostel",
  "cabin",
  "riad",
] as const;

export const searchQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    city: z.string().trim().max(80).optional(),
    checkIn: dateISO.optional(),
    checkOut: dateISO.optional(),
    guests: z.coerce.number().int().min(1).max(16).default(2),
    rooms: z.coerce.number().int().min(1).max(8).default(1),
    types: z.string().max(200).optional(),
    amenities: z.string().max(300).optional(),
    minPrice: z.coerce.number().int().min(0).max(10_000_000).optional(),
    maxPrice: z.coerce.number().int().min(0).max(10_000_000).optional(),
    minStars: z.coerce.number().int().min(1).max(5).optional(),
    minScore: z.coerce.number().min(0).max(10).optional(),
    freeCancellation: z.enum(["true", "false"]).optional(),
    persona: z.enum(["couple", "family", "business", "pets", "solo"]).optional(),
    sort: z.enum(["recommended", "price-asc", "price-desc", "rating", "stars"]).default("recommended"),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
  .refine((v) => !v.checkIn || !v.checkOut || v.checkOut > v.checkIn, {
    message: "Check-out must be after check-in",
    path: ["checkOut"],
  });

/** HH:MM 24-hour clock time, e.g. "15:00". Display-only — no timezone conversion. */
export const timeHHMM = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM (24-hour)");

export const createPropertySchema = z
  .object({
    name: z.string().trim().min(3).max(120),
    type: z.enum(PROPERTY_TYPES),
    city: z.string().trim().min(2).max(80),
    country: z.string().trim().min(2).max(80),
    address: z.string().trim().min(5).max(200),
    description: z.string().trim().min(20).max(4000),
    stars: z.number().int().min(1).max(5),
    amenities: z.array(z.enum(AMENITY_IDS)).max(18).default([]),
    gradient: z.string().trim().max(120).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    // Arrival policies (issue #6)
    checkInTime: timeHHMM.default("15:00"),
    checkOutTime: timeHHMM.default("11:00"),
    houseRules: z.array(z.string().trim().min(1).max(120)).max(12).default([]),
    arrivalInstructions: z.string().trim().max(2000).default(""),
    quietHours: z.string().trim().max(20).default(""),
  })
  .strict();

export const updatePropertySchema = createPropertySchema
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "No fields to update" });

export const createRoomSchema = z
  .object({
    propertyId: objectId,
    name: z.string().trim().min(2).max(120),
    capacity: z.number().int().min(1).max(16),
    beds: z.string().trim().min(1).max(80),
    sizeSqm: z.number().int().min(8).max(1000),
    nightlyCents: z.number().int().min(100).max(10_000_000),
    totalUnits: z.number().int().min(1).max(200).default(1),
    cancellationPolicy: z.enum(["free", "partial", "none"]).default("free"),
    breakfastIncluded: z.boolean().default(false),
  })
  .strict();

export const updateRoomSchema = createRoomSchema
  .omit({ propertyId: true })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "No fields to update" });

export const createBookingSchema = z
  .object({
    propertyId: objectId,
    roomId: objectId,
    checkIn: dateISO,
    checkOut: dateISO,
    guests: z.number().int().min(1).max(16),
    roomsCount: z.number().int().min(1).max(8).default(1),
    guestName: z.string().trim().min(2).max(80),
    guestEmail: emailSchema,
    specialRequests: z.string().trim().max(1000).optional(),
    payment: z
      .object({
        cardNumber: z.string().trim().min(12).max(19),
        cardholder: z.string().trim().min(2).max(80),
        expiry: z.string().regex(/^\d{2}\/\d{2}$/, "Use MM/YY"),
        cvc: z.string().regex(/^\d{3,4}$/, "Invalid CVC"),
      })
      .strict(),
  })
  .strict()
  .refine((v) => v.checkOut > v.checkIn, { message: "Check-out must be after check-in", path: ["checkOut"] });

export const modifyBookingSchema = z
  .object({
    checkIn: dateISO.optional(),
    checkOut: dateISO.optional(),
  })
  .strict()
  .refine((v) => v.checkIn !== undefined || v.checkOut !== undefined, {
    message: "Provide new dates",
  });

export const createReviewSchema = z
  .object({
    bookingId: objectId,
    cleanliness: z.number().int().min(1).max(10),
    location: z.number().int().min(1).max(10),
    value: z.number().int().min(1).max(10),
    title: z.string().trim().min(3).max(120),
    body: z.string().trim().min(10).max(2000),
  })
  .strict();

export const createItinerarySchema = z
  .object({
    title: z.string().trim().min(2).max(120),
    legs: z
      .array(
        z
          .object({
            propertyId: objectId,
            checkIn: dateISO,
            checkOut: dateISO,
          })
          .strict()
          .refine((v) => v.checkOut > v.checkIn, { message: "Leg check-out must be after check-in" }),
      )
      .min(1)
      .max(10),
  })
  .strict()
  .refine((v) => {
    const sorted = [...v.legs].sort((a, b) => a.checkIn.localeCompare(b.checkIn));
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].checkIn < sorted[i - 1].checkOut) return false;
    }
    return true;
  }, { message: "Itinerary legs must not overlap and must be chronological" });

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    homeCity: z.string().trim().max(80).optional(),
    bio: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "No fields to update" });

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function clampInt(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.floor(value)));
}
