import { connectDB } from "@/lib/db";
import { Itinerary, Property, Room, type ItineraryDoc, type PropertyDoc, type RoomDoc } from "@/models";
import { notFound } from "@/lib/errors";
import { computePrice, nightsBetween } from "./pricing";
import { publish } from "@/lib/events";

export interface ItineraryLegDTO {
  propertyId: string;
  propertyName: string;
  city: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  fromPriceCents: number | null;
  lat?: number;
  lng?: number;
}

export interface ItineraryDTO {
  id: string;
  title: string;
  legs: ItineraryLegDTO[];
  totalNights: number;
  estimatedTotalCents: number;
  createdAt: string;
}

async function hydrate(doc: ItineraryDoc): Promise<ItineraryDTO> {
  const ids = doc.legs.map((l) => l.propertyId);
  const props = (await Property.find({ _id: { $in: ids } }).lean()) as PropertyDoc[];
  const byId = new Map(props.map((p) => [String(p._id), p]));
  const rooms = (await Room.find({ propertyId: { $in: ids } }).select("propertyId nightlyCents").lean()) as RoomDoc[];
  const minByProp = new Map<string, number>();
  for (const r of rooms) {
    const key = String(r.propertyId);
    const cur = minByProp.get(key);
    if (cur === undefined || r.nightlyCents < cur) minByProp.set(key, r.nightlyCents);
  }
  const legs: ItineraryLegDTO[] = doc.legs.map((leg) => {
    const p = byId.get(String(leg.propertyId));
    const nights = nightsBetween(leg.checkIn, leg.checkOut);
    const from = minByProp.get(String(leg.propertyId)) ?? null;
    return {
      propertyId: String(leg.propertyId),
      propertyName: p?.name ?? "Unknown property",
      city: p?.city ?? "",
      checkIn: leg.checkIn,
      checkOut: leg.checkOut,
      nights,
      fromPriceCents: from,
      lat: p?.lat ?? undefined,
      lng: p?.lng ?? undefined,
    };
  });
  const estimatedTotalCents = legs.reduce((sum, leg) => {
    if (leg.fromPriceCents === null) return sum;
    return sum + computePrice({ nightlyCents: leg.fromPriceCents, checkIn: leg.checkIn, checkOut: leg.checkOut }).totalCents;
  }, 0);
  return {
    id: String(doc._id),
    title: doc.title,
    legs,
    totalNights: legs.reduce((s, l) => s + l.nights, 0),
    estimatedTotalCents,
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function createItinerary(
  userId: string,
  input: { title: string; legs: { propertyId: string; checkIn: string; checkOut: string }[] },
): Promise<ItineraryDTO> {
  await connectDB();
  const ids = input.legs.map((l) => l.propertyId);
  const found = await Property.find({ _id: { $in: ids } }).select("_id").lean();
  if (found.length !== new Set(ids).size) throw notFound("One of the itinerary properties was not found");
  const doc = await Itinerary.create({ userId, title: input.title, legs: input.legs });
  publish({ type: "itinerary.created", entity: "itinerary", entityId: String(doc._id), version: 1 });
  return hydrate(doc);
}

export async function listItineraries(userId: string): Promise<ItineraryDTO[]> {
  await connectDB();
  const docs = (await Itinerary.find({ userId }).sort({ createdAt: -1 }).lean()) as ItineraryDoc[];
  return Promise.all(docs.map(hydrate));
}

export async function getItinerary(userId: string, id: string): Promise<ItineraryDTO> {
  await connectDB();
  const doc = (await Itinerary.findById(id).lean()) as ItineraryDoc | null;
  if (!doc || String(doc.userId) !== userId) throw notFound("Itinerary not found");
  return hydrate(doc);
}

export async function deleteItinerary(userId: string, id: string): Promise<void> {
  await connectDB();
  const doc = (await Itinerary.findById(id).lean()) as ItineraryDoc | null;
  if (!doc || String(doc.userId) !== userId) throw notFound("Itinerary not found");
  await Itinerary.deleteOne({ _id: id });
  publish({ type: "itinerary.deleted", entity: "itinerary", entityId: id, version: 1 });
}
