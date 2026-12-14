import { connectDB } from "@/lib/db";
import { Booking, Property, Review, Room, type PropertyDoc, type RoomDoc } from "@/models";
import { badRequest, forbidden, notFound } from "@/lib/errors";
import { escapeRegex } from "./validation";
import { personaById, personaBoost } from "./travelers";
import { addDaysISO, nightsBetween, rangesOverlap, todayISO } from "./pricing";
import type { PropertyDTO, RoomDTO } from "./types";
import { publish } from "@/lib/events";

export function toPropertyDTO(p: PropertyDoc): PropertyDTO {
  return {
    id: String(p._id),
    name: p.name,
    type: p.type,
    city: p.city,
    country: p.country,
    address: p.address,
    description: p.description,
    stars: p.stars,
    amenities: p.amenities ?? [],
    gradient: p.gradient ?? "",
    lat: p.lat ?? undefined,
    lng: p.lng ?? undefined,
    reviewScore: p.reviewScore ?? 0,
    reviewCount: p.reviewCount ?? 0,
    checkInTime: p.checkInTime ?? "15:00",
    checkOutTime: p.checkOutTime ?? "11:00",
    houseRules: p.houseRules ?? [],
    arrivalInstructions: p.arrivalInstructions ?? "",
    quietHours: p.quietHours ?? "",
    ownerId: String(p.ownerId),
    createdAt: p.createdAt.toISOString(),
  };
}

export function toRoomDTO(r: RoomDoc): RoomDTO {
  return {
    id: String(r._id),
    propertyId: String(r.propertyId),
    name: r.name,
    capacity: r.capacity,
    beds: r.beds,
    sizeSqm: r.sizeSqm,
    nightlyCents: r.nightlyCents,
    totalUnits: r.totalUnits,
    cancellationPolicy: r.cancellationPolicy as RoomDTO["cancellationPolicy"],
    breakfastIncluded: r.breakfastIncluded ?? false,
  };
}

export interface SearchParams {
  q?: string;
  city?: string;
  checkIn?: string;
  checkOut?: string;
  guests: number;
  rooms: number;
  types?: string[];
  amenities?: string[];
  minPrice?: number;
  maxPrice?: number;
  minStars?: number;
  minScore?: number;
  freeCancellation?: boolean;
  persona?: string;
  sort: string;
  page: number;
  limit: number;
}

export interface SearchResultItem extends PropertyDTO {
  fromPriceCents: number | null;
  available: boolean | null;
  personaBoost: number;
}

export async function searchProperties(params: SearchParams): Promise<{
  items: SearchResultItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (params.city) filter.city = { $regex: escapeRegex(params.city), $options: "i" };
  if (params.q) {
    const rx = new RegExp(escapeRegex(params.q), "i");
    filter.$or = [{ name: rx }, { city: rx }, { description: rx }];
  }
  if (params.types && params.types.length) filter.type = { $in: params.types };
  if (params.minStars) filter.stars = { $gte: params.minStars };
  if (params.minScore !== undefined) filter.reviewScore = { $gte: params.minScore };

  const persona = params.persona ? personaById(params.persona) : null;
  if (persona && persona.requiredAmenities.length) {
    filter.amenities = { $all: persona.requiredAmenities };
  }
  if (params.amenities && params.amenities.length) {
    const existing = (filter.amenities as { $all?: string[] } | undefined)?.$all ?? [];
    filter.amenities = { $all: [...existing, ...params.amenities] };
  }

  // Candidate fetch (bounded): properties are a small catalog; price/availability applied in-memory.
  const candidates = (await Property.find(filter)
    .select("name type city country address description stars amenities gradient lat lng reviewScore reviewCount checkInTime checkOutTime houseRules arrivalInstructions quietHours ownerId createdAt")
    .lean()) as PropertyDoc[];
  if (!candidates.length) {
    return { items: [], total: 0, page: params.page, limit: params.limit, totalPages: 1 };
  }
  const ids = candidates.map((c) => c._id);
  const rooms = (await Room.find({ propertyId: { $in: ids } })
    .select("propertyId nightlyCents capacity cancellationPolicy totalUnits")
    .lean()) as RoomDoc[];

  const roomsByProperty = new Map<string, RoomDoc[]>();
  for (const r of rooms) {
    const key = String(r.propertyId);
    const arr = roomsByProperty.get(key) ?? [];
    arr.push(r);
    roomsByProperty.set(key, arr);
  }

  // Availability: overlapping confirmed/completed bookings per room.
  const bookedByRoom = new Map<string, { checkIn: string; checkOut: string; roomsCount: number }[]>();
  if (params.checkIn && params.checkOut) {
    const bookings = await Booking.find({
      propertyId: { $in: ids },
      status: { $in: ["confirmed", "completed"] },
      checkIn: { $lt: params.checkOut },
      checkOut: { $gt: params.checkIn },
    })
      .select("roomId checkIn checkOut roomsCount")
      .lean();
    for (const b of bookings) {
      const key = String(b.roomId);
      const arr = bookedByRoom.get(key) ?? [];
      arr.push({ checkIn: b.checkIn, checkOut: b.checkOut, roomsCount: b.roomsCount });
      bookedByRoom.set(key, arr);
    }
  }

  const items: SearchResultItem[] = [];
  for (const p of candidates) {
    const propRooms = roomsByProperty.get(String(p._id)) ?? [];
    const fitting = propRooms.filter((r) => r.capacity >= params.guests);
    const pool = fitting.length ? fitting : propRooms;
    if (!pool.length) continue;
    const fromPriceCents = Math.min(...pool.map((r) => r.nightlyCents));
    if (params.minPrice !== undefined && fromPriceCents < params.minPrice) continue;
    if (params.maxPrice !== undefined && fromPriceCents > params.maxPrice) continue;
    if (params.freeCancellation && !pool.some((r) => r.cancellationPolicy === "free")) continue;

    let available: boolean | null = null;
    if (params.checkIn && params.checkOut) {
      available = pool.some((r) => {
        const overlapping = (bookedByRoom.get(String(r._id)) ?? []).reduce((sum, b) => sum + b.roomsCount, 0);
        return overlapping + params.rooms <= r.totalUnits;
      });
      if (!available) continue;
    }
    const boost = persona ? personaBoost(persona, p.amenities ?? [], p.type) : 0;
    items.push({ ...toPropertyDTO(p), fromPriceCents, available, personaBoost: boost });
  }

  const byPrice = (a: SearchResultItem, b: SearchResultItem) => (a.fromPriceCents ?? 0) - (b.fromPriceCents ?? 0);
  switch (params.sort) {
    case "price-asc":
      items.sort(byPrice);
      break;
    case "price-desc":
      items.sort((a, b) => byPrice(b, a));
      break;
    case "rating":
      items.sort((a, b) => b.reviewScore - a.reviewScore || b.reviewCount - a.reviewCount);
      break;
    case "stars":
      items.sort((a, b) => b.stars - a.stars || b.reviewScore - a.reviewScore);
      break;
    default:
      items.sort(
        (a, b) =>
          b.personaBoost - a.personaBoost ||
          b.reviewScore * Math.log10(b.reviewCount + 1) - a.reviewScore * Math.log10(a.reviewCount + 1),
      );
  }

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / params.limit));
  const page = Math.min(params.page, totalPages);
  const start = (page - 1) * params.limit;
  return { items: items.slice(start, start + params.limit), total, page, limit: params.limit, totalPages };
}

export async function getPropertyById(id: string): Promise<PropertyDTO | null> {
  await connectDB();
  const p = (await Property.findById(id).lean()) as PropertyDoc | null;
  return p ? toPropertyDTO(p) : null;
}

export async function listRoomsForProperty(propertyId: string): Promise<RoomDTO[]> {
  await connectDB();
  const rooms = (await Room.find({ propertyId }).sort({ nightlyCents: 1 }).lean()) as RoomDoc[];
  return rooms.map(toRoomDTO);
}

export async function getPropertyDetail(id: string) {
  await connectDB();
  const p = (await Property.findById(id).lean()) as PropertyDoc | null;
  if (!p) return null;
  const [rooms, reviews] = await Promise.all([
    Room.find({ propertyId: id }).sort({ nightlyCents: 1 }).lean(),
    Review.find({ propertyId: id }).sort({ createdAt: -1 }).limit(20).lean(),
  ]);
  return {
    property: toPropertyDTO(p),
    rooms: (rooms as RoomDoc[]).map(toRoomDTO),
    reviews: reviews.map((r) => ({
      id: String(r._id),
      authorName: r.authorName,
      cleanliness: r.cleanliness,
      location: r.location,
      value: r.value,
      overall: r.overall,
      title: r.title,
      body: r.body,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

export interface DayAvailability {
  date: string;
  availableUnits: number;
  totalUnits: number;
  soldOut: boolean;
}

export async function getRoomAvailability(
  propertyId: string,
  roomId: string,
  fromISO: string,
  days: number,
): Promise<DayAvailability[]> {
  await connectDB();
  const room = (await Room.findOne({ _id: roomId, propertyId }).lean()) as RoomDoc | null;
  if (!room) throw notFound("Room not found");
  const endISO = addDaysISO(fromISO, days);
  const bookings = await Booking.find({
    roomId,
    status: { $in: ["confirmed", "completed"] },
    checkIn: { $lt: endISO },
    checkOut: { $gt: fromISO },
  })
    .select("checkIn checkOut roomsCount")
    .lean();
  const out: DayAvailability[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDaysISO(fromISO, i);
    const used = bookings
      .filter((b) => b.checkIn <= date && date < b.checkOut)
      .reduce((s, b) => s + b.roomsCount, 0);
    const availableUnits = Math.max(0, room.totalUnits - used);
    out.push({ date, availableUnits, totalUnits: room.totalUnits, soldOut: availableUnits === 0 });
  }
  return out;
}

export interface PriceCalendarDay {
  date: string;
  /** Cheapest nightly price across rooms available that night; null when sold out. */
  priceCents: number | null;
  soldOut: boolean;
}

/** Creative: 30-day cheapest-date finder. Weekend nights carry a +15% uplift. */
export async function getPriceCalendar(propertyId: string, fromISO: string, days = 30): Promise<PriceCalendarDay[]> {
  await connectDB();
  const rooms = (await Room.find({ propertyId }).select("nightlyCents totalUnits").lean()) as RoomDoc[];
  if (!rooms.length) return [];
  const endISO = addDaysISO(fromISO, days);
  const bookings = await Booking.find({
    propertyId,
    status: { $in: ["confirmed", "completed"] },
    checkIn: { $lt: endISO },
    checkOut: { $gt: fromISO },
  })
    .select("roomId checkIn checkOut roomsCount")
    .lean();
  const usedByRoomDate = new Map<string, number>();
  for (const b of bookings) {
    for (let d = b.checkIn; d < b.checkOut; d = addDaysISO(d, 1)) {
      const key = `${b.roomId}|${d}`;
      usedByRoomDate.set(key, (usedByRoomDate.get(key) ?? 0) + b.roomsCount);
    }
  }
  const out: PriceCalendarDay[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDaysISO(fromISO, i);
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    const weekend = dow === 5 || dow === 6;
    let best: number | null = null;
    for (const r of rooms) {
      const used = usedByRoomDate.get(`${r._id}|${date}`) ?? 0;
      if (used >= r.totalUnits) continue;
      const price = weekend ? Math.round(r.nightlyCents * 1.15) : r.nightlyCents;
      if (best === null || price < best) best = price;
    }
    out.push({ date, priceCents: best, soldOut: best === null });
  }
  return out;
}

export async function recomputeReviewStats(propertyId: string): Promise<void> {
  const reviews = await Review.find({ propertyId }).select("overall").lean();
  const count = reviews.length;
  const avg = count ? reviews.reduce((s, r) => s + r.overall, 0) / count : 0;
  await Property.findByIdAndUpdate(propertyId, {
    $set: { reviewScore: Math.round(avg * 10) / 10, reviewCount: count },
  });
}

export async function createProperty(
  ownerId: string,
  input: {
    name: string;
    type: string;
    city: string;
    country: string;
    address: string;
    description: string;
    stars: number;
    amenities: string[];
    gradient?: string;
    lat?: number;
    lng?: number;
    checkInTime?: string;
    checkOutTime?: string;
    houseRules?: string[];
    arrivalInstructions?: string;
    quietHours?: string;
  },
): Promise<PropertyDTO> {
  await connectDB();
  const property = await Property.create({ ...input, ownerId });
  publish({ type: "property.created", entity: "property", entityId: String(property._id), version: 1 });
  return toPropertyDTO(property);
}

export async function updateProperty(
  ownerId: string,
  propertyId: string,
  patch: Partial<{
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
    checkInTime: string;
    checkOutTime: string;
    houseRules: string[];
    arrivalInstructions: string;
    quietHours: string;
  }>,
): Promise<PropertyDTO> {
  await connectDB();
  const property = (await Property.findById(propertyId).lean()) as PropertyDoc | null;
  if (!property) throw notFound("Property not found");
  if (String(property.ownerId) !== ownerId) throw forbidden("You do not own this property");
  const updated = await Property.findByIdAndUpdate(propertyId, { $set: patch }, { new: true }).lean();
  publish({ type: "property.updated", entity: "property", entityId: propertyId, version: 1 });
  return toPropertyDTO(updated as PropertyDoc);
}

export async function deleteProperty(ownerId: string, propertyId: string): Promise<void> {
  await connectDB();
  const property = (await Property.findById(propertyId).lean()) as PropertyDoc | null;
  if (!property) throw notFound("Property not found");
  if (String(property.ownerId) !== ownerId) throw forbidden("You do not own this property");
  await Property.deleteOne({ _id: propertyId });
  await Room.deleteMany({ propertyId });
  publish({ type: "property.deleted", entity: "property", entityId: propertyId, version: 1 });
}

export async function listPartnerProperties(ownerId: string): Promise<PropertyDTO[]> {
  await connectDB();
  const props = (await Property.find({ ownerId }).sort({ createdAt: -1 }).lean()) as PropertyDoc[];
  return props.map(toPropertyDTO);
}

export async function createRoom(
  ownerId: string,
  input: {
    propertyId: string;
    name: string;
    capacity: number;
    beds: string;
    sizeSqm: number;
    nightlyCents: number;
    totalUnits: number;
    cancellationPolicy: "free" | "partial" | "none";
    breakfastIncluded: boolean;
  },
): Promise<RoomDTO> {
  await connectDB();
  const property = (await Property.findById(input.propertyId).lean()) as PropertyDoc | null;
  if (!property) throw notFound("Property not found");
  if (String(property.ownerId) !== ownerId) throw forbidden("You do not own this property");
  const room = await Room.create(input);
  publish({ type: "room.created", entity: "room", entityId: String(room._id), version: 1 });
  return toRoomDTO(room);
}

export async function updateRoom(
  ownerId: string,
  roomId: string,
  patch: Partial<{
    name: string;
    capacity: number;
    beds: string;
    sizeSqm: number;
    nightlyCents: number;
    totalUnits: number;
    cancellationPolicy: "free" | "partial" | "none";
    breakfastIncluded: boolean;
  }>,
): Promise<RoomDTO> {
  await connectDB();
  const room = (await Room.findById(roomId).lean()) as RoomDoc | null;
  if (!room) throw notFound("Room not found");
  const property = (await Property.findById(room.propertyId).lean()) as PropertyDoc | null;
  if (!property || String(property.ownerId) !== ownerId) throw forbidden("You do not own this room");
  const updated = await Room.findByIdAndUpdate(roomId, { $set: patch }, { new: true }).lean();
  publish({ type: "room.updated", entity: "room", entityId: roomId, version: 1 });
  return toRoomDTO(updated as RoomDoc);
}

export async function deleteRoom(ownerId: string, roomId: string): Promise<void> {
  await connectDB();
  const room = (await Room.findById(roomId).lean()) as RoomDoc | null;
  if (!room) throw notFound("Room not found");
  const property = (await Property.findById(room.propertyId).lean()) as PropertyDoc | null;
  if (!property || String(property.ownerId) !== ownerId) throw forbidden("You do not own this room");
  await Room.deleteOne({ _id: roomId });
  publish({ type: "room.deleted", entity: "room", entityId: roomId, version: 1 });
}

export async function listCities(): Promise<string[]> {
  await connectDB();
  const cities = await Property.distinct("city");
  return cities.sort();
}

export function validateStayDates(checkIn: string, checkOut: string): void {
  if (nightsBetween(checkIn, checkOut) < 1) throw badRequest("Check-out must be after check-in");
  if (checkIn < todayISO()) throw badRequest("Check-in cannot be in the past");
}

export { rangesOverlap };
