export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function formatDateLong(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export function formatDateShort(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export const AMENITY_LABELS: Record<string, string> = {
  wifi: "Free Wi-Fi",
  pool: "Pool",
  spa: "Spa",
  parking: "Free parking",
  breakfast: "Breakfast",
  restaurant: "Restaurant",
  bar: "Bar",
  gym: "Fitness centre",
  kitchen: "Kitchen",
  "pets-allowed": "Pets allowed",
  "airport-shuttle": "Airport shuttle",
  "room-service": "24-hour room service",
  workspace: "Workspace",
  garden: "Garden",
  "family-rooms": "Family rooms",
  "air-conditioning": "Air conditioning",
  "hot-tub": "Hot tub",
  "beach-access": "Beach access",
};

export const PROPERTY_TYPE_LABELS: Record<string, string> = {
  hotel: "Hotels",
  apartment: "Apartments",
  resort: "Resorts",
  villa: "Villas",
  boutique: "Boutique hotels",
  hostel: "Hostels",
  cabin: "Cabins",
  riad: "Riads",
};
