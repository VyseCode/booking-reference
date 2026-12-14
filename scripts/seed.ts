/**
 * Idempotent seed for TripNest (booking_ref only).
 * Every document carries a unique seedKey and is written with
 * updateOne({ seedKey }, { $setOnInsert: doc }, { upsert: true }).
 * Running seed twice is a no-op (counts identical, zero duplicates).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Load .env.local (tsx does not do this automatically outside Next).
try {
  const envText = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
  for (const line of envText.split("\n")) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
} catch {
  /* fall through to process env / defaults in lib/env */
}

import { connectDB, dbName } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { Booking, Itinerary, Property, Review, Room, User, Wishlist } from "@/models";
import { computePrice, addDaysISO, todayISO } from "@/lib/domain/pricing";
import { recomputeReviewStats } from "@/lib/domain/property-service";
import type { Types } from "mongoose";

const DEMO_PASSWORD = "Demo1234!";

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(42);

/** Deterministic fictional arrival policies per property type (issue #6). */
function policiesFor(type: string): {
  checkInTime: string;
  checkOutTime: string;
  houseRules: string[];
  arrivalInstructions: string;
  quietHours: string;
} {
  const base = {
    checkInTime: "15:00",
    checkOutTime: "11:00",
    houseRules: ["No smoking indoors", "Quiet hours after 22:00"],
    arrivalInstructions:
      "Check in at the reception desk with your confirmation code. Free parking is available behind the building; the key card is issued at check-in.",
    quietHours: "22:00–07:00",
  };
  switch (type) {
    case "apartment":
      return {
        ...base,
        checkInTime: "16:00",
        houseRules: ["No parties or events", "Shoes off indoors please", "Quiet hours after 22:00"],
        arrivalInstructions:
          "Self check-in: the lockbox by the front door holds the keys — the code is in your confirmation message. Please lock up and drop the keys back in the lockbox on departure.",
        quietHours: "22:00–08:00",
      };
    case "villa":
      return {
        ...base,
        checkInTime: "16:00",
        checkOutTime: "10:00",
        houseRules: ["No parties or events", "Pool towels provided — please do not take them to the beach", "Quiet hours after 23:00"],
        arrivalInstructions:
          "The caretaker meets guests at the gate from 16:00. Drive through the olive grove to the house; parking for two cars is beside the pool house.",
        quietHours: "23:00–08:00",
      };
    case "hostel":
      return {
        ...base,
        checkInTime: "14:00",
        checkOutTime: "10:00",
        houseRules: ["Quiet hours after 23:00", "No outside alcohol in dorms", "Lockers: bring your own padlock"],
        arrivalInstructions:
          "Reception is staffed 08:00–23:00. Show your confirmation at the desk; luggage storage is free in the basement room before check-in.",
        quietHours: "23:00–07:00",
      };
    case "cabin":
      return {
        ...base,
        checkInTime: "16:00",
        checkOutTime: "10:00",
        houseRules: ["Wood stove: dry wood only, never leave unattended", "Dogs on leash outdoors", "Quiet hours after 22:00"],
        arrivalInstructions:
          "Follow the forest road signs to the cabin. Keys are in the lockbox on the porch (code in your confirmation). Firewood is stacked by the door.",
        quietHours: "22:00–07:00",
      };
    case "riad":
      return {
        ...base,
        houseRules: ["Shoes off in the courtyard lounge", "Rooftop terrace closes at 23:00", "Quiet hours after 22:00"],
        arrivalInstructions:
          "A porter meets you at the medina gate — look for the TripNest sign. The riad is a 5-minute walk through the lanes; luggage help is included.",
        quietHours: "22:00–07:00",
      };
    case "resort":
      return {
        ...base,
        checkInTime: "15:00",
        checkOutTime: "12:00",
        houseRules: ["Pool hours 08:00–20:00", "Wristbands required in the resort grounds", "Quiet hours after 23:00"],
        arrivalInstructions:
          "Check in at the main lobby pavilion. Valet parking is free; golf buggies run to the villas every 10 minutes.",
        quietHours: "23:00–07:00",
      };
    default: // hotel, boutique
      return base;
  }
}

interface PropertySpec {
  key: string;
  name: string;
  type: string;
  city: string;
  country: string;
  address: string;
  description: string;
  stars: number;
  amenities: string[];
  gradient: string;
  lat: number;
  lng: number;
  baseCents: number;
}

const G = {
  blue: "linear-gradient(135deg,#003580,#0071c5)",
  teal: "linear-gradient(135deg,#0b6e4f,#34a853)",
  plum: "linear-gradient(135deg,#7b2d8b,#c86dd7)",
  amber: "linear-gradient(135deg,#b3541e,#f2a65a)",
  sea: "linear-gradient(135deg,#134e5e,#71b280)",
  slate: "linear-gradient(135deg,#232526,#414345)",
  rose: "linear-gradient(135deg,#8e2a4a,#e06a8a)",
  sand: "linear-gradient(135deg,#8a6d1d,#d9b64a)",
};

const PROPERTIES: PropertySpec[] = [
  // Lisbon (5)
  { key: "lisbon-harbor-lights", name: "Harbor Lights Hotel", type: "hotel", city: "Lisbon", country: "Portugal", address: "Rua das Flores 12, Baixa", description: "A bright harbor-view hotel two streets from the tram lines, with a rooftop terrace, generous breakfasts and soundproofed rooms made for slow Lisbon mornings.", stars: 4, amenities: ["wifi", "breakfast", "restaurant", "bar", "air-conditioning", "room-service"], gradient: G.blue, lat: 38.71, lng: -9.14, baseCents: 12900 },
  { key: "lisbon-alfama-loft", name: "Alfama Tile Loft", type: "apartment", city: "Lisbon", country: "Portugal", address: "Travessa de Santa Luzia 4, Alfama", description: "A sunlit loft in a tiled Alfama townhouse with a full kitchen, washer, and a tiny balcony over the old town lanes. Fado drifts up from the square below.", stars: 3, amenities: ["wifi", "kitchen", "workspace", "air-conditioning"], gradient: G.amber, lat: 38.711, lng: -9.126, baseCents: 8900 },
  { key: "lisbon-palacio-garden", name: "Palácio Garden Suites", type: "boutique", city: "Lisbon", country: "Portugal", address: "Avenida da Liberdade 88", description: "Elegant suites around a jasmine courtyard on the avenue, with a small spa, afternoon tea service and staff who remember how you take your coffee.", stars: 5, amenities: ["wifi", "spa", "garden", "breakfast", "restaurant", "room-service", "air-conditioning"], gradient: G.teal, lat: 38.72, lng: -9.145, baseCents: 21900 },
  { key: "lisbon-backpackers", name: "Lisbon Backpackers Central", type: "hostel", city: "Lisbon", country: "Portugal", address: "Rua Garrett 31, Chiado", description: "A friendly central hostel with private doubles, a communal kitchen, free walking tours and lockers big enough for a full backpacking rig.", stars: 2, amenities: ["wifi", "kitchen", "workspace"], gradient: G.slate, lat: 38.71, lng: -9.142, baseCents: 4900 },
  { key: "lisbon-river-villa", name: "Riverbend Villa with Pool", type: "villa", city: "Lisbon", country: "Portugal", address: "Estrada do Rio 7, Belém", description: "A whitewashed villa near the river with a private pool, shaded garden terrace and room for six. The tram to the center stops at the gate.", stars: 4, amenities: ["wifi", "pool", "parking", "kitchen", "garden", "pets-allowed", "family-rooms"], gradient: G.sea, lat: 38.697, lng: -9.206, baseCents: 18900 },
  // Kyoto (5)
  { key: "kyoto-maple-inn", name: "Maple Court Inn", type: "boutique", city: "Kyoto", country: "Japan", address: "Sakura Lane 3, Gion", description: "A calm machiya-style inn around a maple courtyard, tatami lounge, seasonal kaiseki breakfasts and bicycles for temple-hopping at dawn.", stars: 4, amenities: ["wifi", "breakfast", "garden", "air-conditioning"], gradient: G.rose, lat: 35.003, lng: 135.775, baseCents: 14900 },
  { key: "kyoto-station-hotel", name: "Kyoto Station Grand", type: "hotel", city: "Kyoto", country: "Japan", address: "1 Ekimae-cho, Shimogyo", description: "A polished high-rise hotel steps from the station platforms: fast lifts, a gym, a business lounge and rooms with mountain views on clear days.", stars: 5, amenities: ["wifi", "gym", "restaurant", "bar", "workspace", "room-service", "air-conditioning", "airport-shuttle"], gradient: G.blue, lat: 34.985, lng: 135.759, baseCents: 19900 },
  { key: "kyoto-riverside-apartment", name: "Riverside Machiya Apartment", type: "apartment", city: "Kyoto", country: "Japan", address: "Kamo River Walk 19", description: "A renovated machiya apartment on the river path with a deep soaking tub, full kitchen and futon room plus a western bedroom for mixed groups.", stars: 3, amenities: ["wifi", "kitchen", "workspace", "air-conditioning"], gradient: G.teal, lat: 35.01, lng: 135.77, baseCents: 9900 },
  { key: "kyoto-bamboo-cabin", name: "Bamboo Grove Cabin", type: "cabin", city: "Kyoto", country: "Japan", address: "Arashiyama Forest Road 2", description: "A cedar cabin at the edge of the bamboo grove with a wood stove, outdoor hot tub and forest trails from the back door. Dogs welcome by arrangement.", stars: 4, amenities: ["wifi", "hot-tub", "garden", "parking", "pets-allowed", "kitchen"], gradient: G.sea, lat: 35.017, lng: 135.671, baseCents: 13900 },
  { key: "kyoto-solo-pods", name: "Kyoto Solo Pods & Lounge", type: "hostel", city: "Kyoto", country: "Japan", address: "Nakagyo Arcade 8", description: "Smart capsule-style pods with blackout curtains, a quiet lounge, laundry and a famously helpful night desk. Great value for solo travelers.", stars: 3, amenities: ["wifi", "workspace", "air-conditioning"], gradient: G.slate, lat: 35.005, lng: 135.768, baseCents: 5900 },
  // Marrakech (4)
  { key: "marrakech-riad-saffron", name: "Riad Saffron Courtyard", type: "riad", city: "Marrakech", country: "Morocco", address: "Derb el Ferrane 14, Medina", description: "A classic riad around an orange-tree courtyard: zellige tiles, a rooftop terrace for mint tea at sunset, and hammam treatments on request.", stars: 5, amenities: ["wifi", "pool", "spa", "breakfast", "restaurant", "garden", "air-conditioning", "airport-shuttle"], gradient: G.amber, lat: 31.629, lng: -7.981, baseCents: 16900 },
  { key: "marrakech-medina-apartment", name: "Medina Family Apartment", type: "apartment", city: "Marrakech", country: "Morocco", address: "Rue de la Kasbah 22", description: "A spacious two-bedroom apartment a short walk from the souks, with a roof terrace, full kitchen and a washing machine for longer family stays.", stars: 3, amenities: ["wifi", "kitchen", "family-rooms", "air-conditioning", "workspace"], gradient: G.sand, lat: 31.622, lng: -7.988, baseCents: 7900 },
  { key: "marrakech-palm-resort", name: "Palm Grove Resort & Spa", type: "resort", city: "Marrakech", country: "Morocco", address: "Route de Fès, Palmeraie", description: "Low-rise resort villas among the palms with two pools, a spa pavilion, tennis courts and shuttle buses into the medina throughout the day.", stars: 5, amenities: ["wifi", "pool", "spa", "parking", "breakfast", "restaurant", "bar", "gym", "garden", "family-rooms", "air-conditioning", "airport-shuttle"], gradient: G.teal, lat: 31.66, lng: -7.96, baseCents: 24900 },
  { key: "marrakech-desert-camp", name: "Atlas Foothills Desert Camp", type: "cabin", city: "Marrakech", country: "Morocco", address: "Agafay Desert Road, Km 28", description: "Canvas suites and stone cabins in the Agafay hills with camel rides at golden hour, communal fire-pit dinners and very dark skies.", stars: 4, amenities: ["pool", "restaurant", "parking", "garden", "pets-allowed"], gradient: G.sand, lat: 31.55, lng: -7.85, baseCents: 11900 },
  // Barcelona (4)
  { key: "barcelona-eixample-hotel", name: "Eixample Modernista Hotel", type: "hotel", city: "Barcelona", country: "Spain", address: "Carrer de Mallorca 210, Eixample", description: "A modernista townhouse hotel with mosaic floors, a shaded interior patio and a breakfast of pan con tomate, eggs and strong coffee.", stars: 4, amenities: ["wifi", "breakfast", "bar", "air-conditioning", "room-service"], gradient: G.plum, lat: 41.391, lng: 2.164, baseCents: 15900 },
  { key: "barcelona-gothic-loft", name: "Gothic Quarter Loft", type: "apartment", city: "Barcelona", country: "Spain", address: "Carrer del Call 5, Barri Gòtic", description: "Vaulted ceilings and a stone staircase in the old Jewish quarter, with a chef's kitchen and windows over a quiet medieval lane.", stars: 4, amenities: ["wifi", "kitchen", "workspace", "air-conditioning"], gradient: G.amber, lat: 41.382, lng: 2.176, baseCents: 10900 },
  { key: "barcelona-beach-resort", name: "Mar Bella Beach Resort", type: "resort", city: "Barcelona", country: "Spain", address: "Passeig Marítim 44, Poblenou", description: "Beachfront resort with direct sand access, a lagoon pool, kids' club and sunset cocktails on the terrace. Board rentals at the desk.", stars: 5, amenities: ["wifi", "pool", "spa", "parking", "breakfast", "restaurant", "bar", "gym", "beach-access", "family-rooms", "air-conditioning"], gradient: G.sea, lat: 41.398, lng: 2.208, baseCents: 22900 },
  { key: "barcelona-pets-villa", name: "Garden Villa for Dogs & Humans", type: "villa", city: "Barcelona", country: "Spain", address: "Carrer de les Roses 9, Gràcia", description: "A garden villa in Gràcia with a fenced yard, dog shower, and a kitchen built for long lunches. Vet and dog-walking contacts in the welcome book.", stars: 3, amenities: ["wifi", "parking", "kitchen", "garden", "pets-allowed", "family-rooms"], gradient: G.teal, lat: 41.403, lng: 2.156, baseCents: 13900 },
  // Copenhagen (4)
  { key: "copenhagen-harbor-hotel", name: "Nyhavn Harbor Hotel", type: "hotel", city: "Copenhagen", country: "Denmark", address: "Nyhavn 17", description: "Colorful townhouses on the canal, a herring-and-rye breakfast, and harbor boats that leave from the dock outside. Hygge, delivered.", stars: 4, amenities: ["wifi", "breakfast", "restaurant", "bar", "air-conditioning"], gradient: G.blue, lat: 55.679, lng: 12.591, baseCents: 17900 },
  { key: "copenhagen-design-apartment", name: "Design Apartment near Lakes", type: "apartment", city: "Copenhagen", country: "Denmark", address: "Sortedam Dossering 3", description: "A light-filled design apartment by the lakes with Danish oak floors, a reading nook, bikes included and a bakery on the corner.", stars: 4, amenities: ["wifi", "kitchen", "workspace", "air-conditioning"], gradient: G.slate, lat: 55.693, lng: 12.565, baseCents: 12900 },
  { key: "copenhagen-cozy-cabin", name: "Hygge Cabin on the Water", type: "cabin", city: "Copenhagen", country: "Denmark", address: "Refshalevej 163", description: "A timber cabin on the harbor edge with a wood-fired sauna, wool blankets and a rowboat for slow evenings. Winter swimmers welcome.", stars: 3, amenities: ["wifi", "hot-tub", "garden", "parking", "pets-allowed", "kitchen"], gradient: G.sea, lat: 55.692, lng: 12.615, baseCents: 9900 },
  { key: "copenhagen-boutique", name: "Little Mermaid Boutique", type: "boutique", city: "Copenhagen", country: "Denmark", address: "Sankt Annæ Plads 2", description: "A small boutique hotel near the Little Mermaid with curated Danish design, a candlelit lounge and bicycles for the harbor circuit.", stars: 5, amenities: ["wifi", "spa", "breakfast", "bar", "gym", "air-conditioning", "room-service"], gradient: G.rose, lat: 55.685, lng: 12.598, baseCents: 20900 },
];

async function upsertBySeedKey(model: typeof User, seedKey: string, doc: Record<string, unknown>) {
  await model.updateOne({ seedKey }, { $setOnInsert: doc }, { upsert: true });
  return model.findOne({ seedKey }).lean() as Promise<{ _id: Types.ObjectId } & Record<string, unknown>>;
}

async function main() {
  await connectDB();
  const name = dbName();
  if (name !== "booking_ref" || process.env.NODE_ENV === "production") {
    throw new Error(`Refusing to seed unexpected database: ${name}`);
  }
  const today = todayISO();
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  // Users
  const traveler = await upsertBySeedKey(User, "user-traveler-demo", {
    seedKey: "user-traveler-demo", email: "traveler@tripnest.demo", name: "Maya Traveler",
    passwordHash, role: "traveler", homeCity: "Lisbon", bio: "Slow traveler collecting riads, cabins and harbor towns.",
  });
  const partner = await upsertBySeedKey(User, "user-partner-demo", {
    seedKey: "user-partner-demo", email: "partner@tripnest.demo", name: "Omar Partner",
    passwordHash, role: "partner", homeCity: "Marrakech", bio: "Hosts riads and apartments across five cities.",
  });
  const guest2 = await upsertBySeedKey(User, "user-guest-2", {
    seedKey: "user-guest-2", email: "guest2@tripnest.demo", name: "Jonas Lindqvist",
    passwordHash, role: "traveler", homeCity: "Copenhagen", bio: "Weekend cabin hunter.",
  });
  const guest3 = await upsertBySeedKey(User, "user-guest-3", {
    seedKey: "user-guest-3", email: "guest3@tripnest.demo", name: "Priya Nair",
    passwordHash, role: "traveler", homeCity: "Kyoto", bio: "Business trips, boutique hotels.",
  });

  // Properties + rooms
  const propIdByKey = new Map<string, Types.ObjectId>();
  const roomIdByKey = new Map<string, Types.ObjectId>();
  for (const spec of PROPERTIES) {
    const prop = await upsertBySeedKey(Property, `property-${spec.key}`, {
      seedKey: `property-${spec.key}`, ownerId: partner._id, name: spec.name, type: spec.type,
      city: spec.city, country: spec.country, address: spec.address, description: spec.description,
      stars: spec.stars, amenities: spec.amenities, gradient: spec.gradient, lat: spec.lat, lng: spec.lng,
      reviewScore: 0, reviewCount: 0, ...policiesFor(spec.type),
    });
    // Backfill arrival policies on pre-existing seeded docs (issue #6):
    // only fills fields that are still empty, so partner edits are never clobbered
    // and re-running seed stays a no-op.
    const arrivalPolicies = policiesFor(spec.type);
    await Property.updateOne(
      { _id: prop._id, $or: [{ checkInTime: { $exists: false } }, { checkInTime: "" }, { checkInTime: null }] },
      { $set: { checkInTime: arrivalPolicies.checkInTime } },
    );
    await Property.updateOne(
      { _id: prop._id, $or: [{ checkOutTime: { $exists: false } }, { checkOutTime: "" }, { checkOutTime: null }] },
      { $set: { checkOutTime: arrivalPolicies.checkOutTime } },
    );
    await Property.updateOne(
      { _id: prop._id, $or: [{ houseRules: { $exists: false } }, { houseRules: { $size: 0 } }] },
      { $set: { houseRules: arrivalPolicies.houseRules } },
    );
    await Property.updateOne(
      { _id: prop._id, $or: [{ arrivalInstructions: { $exists: false } }, { arrivalInstructions: "" }, { arrivalInstructions: null }] },
      { $set: { arrivalInstructions: arrivalPolicies.arrivalInstructions } },
    );
    await Property.updateOne(
      { _id: prop._id, $or: [{ quietHours: { $exists: false } }, { quietHours: "" }, { quietHours: null }] },
      { $set: { quietHours: arrivalPolicies.quietHours } },
    );
    propIdByKey.set(spec.key, prop._id as Types.ObjectId);

    const policies = ["free", "partial", "none"] as const;
    const roomSpecs = [
      { suffix: "standard", name: "Standard Double Room", capacity: 2, beds: "1 queen bed", sizeSqm: 24, nightlyCents: spec.baseCents, totalUnits: 4, cancellationPolicy: "free" as const, breakfastIncluded: spec.amenities.includes("breakfast") },
      { suffix: "family", name: "Family Room with Terrace", capacity: 4, beds: "1 king bed + 2 twin beds", sizeSqm: 42, nightlyCents: Math.round(spec.baseCents * 1.6), totalUnits: 2, cancellationPolicy: policies[Math.floor(rand() * 3)], breakfastIncluded: false },
      { suffix: "suite", name: "Signature Suite", capacity: 3, beds: "1 king bed", sizeSqm: 55, nightlyCents: Math.round(spec.baseCents * 2.2), totalUnits: 1, cancellationPolicy: "partial" as const, breakfastIncluded: true },
    ];
    for (const rs of roomSpecs) {
      const key = `room-${spec.key}-${rs.suffix}`;
      const room = await upsertBySeedKey(Room, key, {
        seedKey: key, propertyId: prop._id, name: rs.name, capacity: rs.capacity, beds: rs.beds,
        sizeSqm: rs.sizeSqm, nightlyCents: rs.nightlyCents, totalUnits: rs.totalUnits,
        cancellationPolicy: rs.cancellationPolicy, breakfastIncluded: rs.breakfastIncluded,
      });
      roomIdByKey.set(key, room._id as Types.ObjectId);
    }
  }

  function bookingDoc(seedKey: string, userId: Types.ObjectId, propKey: string, roomSuffix: string, inOff: number, outOff: number, opts: { status?: string; guests?: number; roomsCount?: number; code: string; discountBps?: number; guestName: string; guestEmail: string }) {
    const roomKey = `room-${propKey}-${roomSuffix}`;
    const spec = PROPERTIES.find((p) => p.key === propKey)!;
    const nightly = roomSuffix === "standard" ? spec.baseCents : roomSuffix === "family" ? Math.round(spec.baseCents * 1.6) : Math.round(spec.baseCents * 2.2);
    const checkIn = addDaysISO(today, inOff);
    const checkOut = addDaysISO(today, outOff);
    const price = computePrice({ nightlyCents: nightly, checkIn, checkOut, memberDiscountBps: opts.discountBps ?? 0 });
    const rc = opts.roomsCount ?? 1;
    return {
      seedKey, userId, propertyId: propIdByKey.get(propKey), roomId: roomIdByKey.get(roomKey),
      checkIn, checkOut, guests: opts.guests ?? 2, roomsCount: rc,
      guestName: opts.guestName, guestEmail: opts.guestEmail, specialRequests: "",
      status: opts.status ?? "confirmed", confirmationCode: opts.code,
      nightlyCents: nightly, nights: price.nights,
      subtotalCents: price.subtotalCents * rc, discountCents: price.discountCents * rc,
      taxesCents: price.taxesCents * rc, serviceFeeCents: price.serviceFeeCents * rc,
      totalCents: price.totalCents * rc, memberDiscountBps: opts.discountBps ?? 0,
      paymentBrand: "Visa", paymentLast4: "4242", authorizationCode: `AUTH-SEED${opts.code}`,
      refundCents: 0, refundId: "",
    };
  }

  // Bookings: demo traveler has 3 completed past stays (8 nights -> Silver),
  // 1 upcoming confirmed, 1 cancelled. One completed stay is left unreviewed
  // so the smoke test can post a review through the API.
  const b1 = await upsertBySeedKey(Booking, "booking-seed-1", bookingDoc("booking-seed-1", traveler._id as Types.ObjectId, "lisbon-harbor-lights", "standard", -40, -37, { status: "completed", code: "TN-SEED001", guestName: "Maya Traveler", guestEmail: "traveler@tripnest.demo" }));
  const b2 = await upsertBySeedKey(Booking, "booking-seed-2", bookingDoc("booking-seed-2", traveler._id as Types.ObjectId, "kyoto-maple-inn", "standard", -25, -22, { status: "completed", code: "TN-SEED002", guestName: "Maya Traveler", guestEmail: "traveler@tripnest.demo" }));
  await upsertBySeedKey(Booking, "booking-seed-3", bookingDoc("booking-seed-3", traveler._id as Types.ObjectId, "marrakech-riad-saffron", "family", -12, -10, { status: "completed", code: "TN-SEED003", guestName: "Maya Traveler", guestEmail: "traveler@tripnest.demo" }));
  await upsertBySeedKey(Booking, "booking-seed-4", bookingDoc("booking-seed-4", traveler._id as Types.ObjectId, "barcelona-eixample-hotel", "standard", 14, 17, { status: "confirmed", code: "TN-SEED004", discountBps: 500, guestName: "Maya Traveler", guestEmail: "traveler@tripnest.demo" }));
  await upsertBySeedKey(Booking, "booking-seed-5", bookingDoc("booking-seed-5", traveler._id as Types.ObjectId, "copenhagen-harbor-hotel", "standard", 30, 32, { status: "cancelled", code: "TN-SEED005", guestName: "Maya Traveler", guestEmail: "traveler@tripnest.demo" }));
  // Other guests' completed stays (review authors)
  const b6 = await upsertBySeedKey(Booking, "booking-seed-6", bookingDoc("booking-seed-6", guest2._id as Types.ObjectId, "lisbon-harbor-lights", "family", -20, -18, { status: "completed", code: "TN-SEED006", guests: 3, guestName: "Jonas Lindqvist", guestEmail: "guest2@tripnest.demo" }));
  const b7 = await upsertBySeedKey(Booking, "booking-seed-7", bookingDoc("booking-seed-7", guest3._id as Types.ObjectId, "kyoto-station-hotel", "standard", -15, -13, { status: "completed", code: "TN-SEED007", guests: 1, guestName: "Priya Nair", guestEmail: "guest3@tripnest.demo" }));
  const b8 = await upsertBySeedKey(Booking, "booking-seed-8", bookingDoc("booking-seed-8", guest2._id as Types.ObjectId, "copenhagen-cozy-cabin", "standard", -8, -6, { status: "completed", code: "TN-SEED008", guests: 2, guestName: "Jonas Lindqvist", guestEmail: "guest2@tripnest.demo" }));

  // Reviews (b3 intentionally left unreviewed for smoke)
  async function seedReview(seedKey: string, booking: { _id: Types.ObjectId; propertyId: Types.ObjectId }, userId: Types.ObjectId, authorName: string, scores: [number, number, number], title: string, body: string) {
    const overall = Math.round(((scores[0] + scores[1] + scores[2]) / 3) * 10) / 10;
    await upsertBySeedKey(Review, seedKey, {
      seedKey, propertyId: booking.propertyId, bookingId: booking._id, userId, authorName,
      cleanliness: scores[0], location: scores[1], value: scores[2], overall, title, body,
    });
    await recomputeReviewStats(String(booking.propertyId));
  }
  await seedReview("review-seed-1", b1 as never, traveler._id as Types.ObjectId, "Maya Traveler", [9, 10, 8], "Perfect harbor mornings", "Breakfast on the terrace watching the boats was the highlight of our Lisbon trip. Rooms are quiet and the staff remembered our names.");
  await seedReview("review-seed-2", b2 as never, traveler._id as Types.ObjectId, "Maya Traveler", [10, 9, 9], "Calm in the middle of Gion", "The maple courtyard at dawn, the kaiseki breakfast, the bicycles — everything felt considered. Book the standard room and thank me later.");
  await seedReview("review-seed-6", b6 as never, guest2._id as Types.ObjectId, "Jonas Lindqvist", [8, 9, 8], "Great base for Lisbon", "Family room was spacious and quiet. Tram stop is right there. Would happily return with the kids.");
  await seedReview("review-seed-7", b7 as never, guest3._id as Types.ObjectId, "Priya Nair", [9, 10, 7], "Business trip, zero friction", "Fast lifts, proper desk, excellent Wi-Fi and the station is a two-minute walk. The gym is small but well kept.");
  await seedReview("review-seed-8", b8 as never, guest2._id as Types.ObjectId, "Jonas Lindqvist", [9, 8, 9], "Sauna, sea, silence", "Wood-fired sauna after a harbor swim, then wool blankets and board games. Exactly the hygge reset we needed.");

  // Wishlist + itinerary for demo traveler
  await upsertBySeedKey(Wishlist, "wishlist-seed-1", { seedKey: "wishlist-seed-1", userId: traveler._id, propertyId: propIdByKey.get("kyoto-bamboo-cabin") });
  await upsertBySeedKey(Wishlist, "wishlist-seed-2", { seedKey: "wishlist-seed-2", userId: traveler._id, propertyId: propIdByKey.get("marrakech-riad-saffron") });
  await upsertBySeedKey(Itinerary, "itinerary-seed-1", {
    seedKey: "itinerary-seed-1", userId: traveler._id, title: "Iberia & islands sampler",
    legs: [
      { propertyId: propIdByKey.get("lisbon-river-villa"), checkIn: addDaysISO(today, 40), checkOut: addDaysISO(today, 44) },
      { propertyId: propIdByKey.get("barcelona-gothic-loft"), checkIn: addDaysISO(today, 44), checkOut: addDaysISO(today, 47) },
    ],
  });

  const counts = {
    users: await User.countDocuments({ seedKey: { $exists: true } }),
    properties: await Property.countDocuments({ seedKey: { $exists: true } }),
    rooms: await Room.countDocuments({ seedKey: { $exists: true } }),
    bookings: await Booking.countDocuments({ seedKey: { $exists: true } }),
    reviews: await Review.countDocuments({ seedKey: { $exists: true } }),
    wishlist: await Wishlist.countDocuments({ seedKey: { $exists: true } }),
    itineraries: await Itinerary.countDocuments({ seedKey: { $exists: true } }),
  };
  console.log("Seed complete (idempotent):", JSON.stringify(counts, null, 2));
  console.log("Demo traveler: traveler@tripnest.demo / Demo1234!");
  console.log("Demo partner:  partner@tripnest.demo / Demo1234!");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
