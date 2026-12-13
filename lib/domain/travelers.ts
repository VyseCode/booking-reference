/**
 * "Traveling with" personas (creative enhancement).
 * Each persona maps to amenity/type boosts applied during search ranking + filtering.
 */

export type TravelerPersona = "couple" | "family" | "business" | "pets" | "solo";

export interface PersonaProfile {
  id: TravelerPersona;
  label: string;
  blurb: string;
  /** Amenities that must be present for a property to match the persona filter. */
  requiredAmenities: string[];
  /** Amenities that boost ranking when present. */
  preferredAmenities: string[];
  /** Property types boosted in ranking. */
  preferredTypes: string[];
}

export const PERSONAS: PersonaProfile[] = [
  {
    id: "couple",
    label: "Couple",
    blurb: "Romantic stays, breakfast included, spa vibes",
    requiredAmenities: [],
    preferredAmenities: ["spa", "breakfast", "restaurant", "bar"],
    preferredTypes: ["boutique", "hotel"],
  },
  {
    id: "family",
    label: "Family",
    blurb: "Space to spread out, kitchens, kid-friendly",
    requiredAmenities: [],
    preferredAmenities: ["kitchen", "pool", "parking", "family-rooms"],
    preferredTypes: ["apartment", "villa", "resort"],
  },
  {
    id: "business",
    label: "Business",
    blurb: "Fast Wi-Fi, desks, early check-in",
    requiredAmenities: ["wifi"],
    preferredAmenities: ["workspace", "gym", "airport-shuttle", "room-service"],
    preferredTypes: ["hotel", "apartment"],
  },
  {
    id: "pets",
    label: "With pets",
    blurb: "Pet-friendly properties only",
    requiredAmenities: ["pets-allowed"],
    preferredAmenities: ["garden", "parking"],
    preferredTypes: ["villa", "apartment", "cabin"],
  },
  {
    id: "solo",
    label: "Solo",
    blurb: "Great value, central, highly rated",
    requiredAmenities: [],
    preferredAmenities: ["wifi", "breakfast"],
    preferredTypes: ["hostel", "hotel", "boutique"],
  },
];

export function personaById(id: string): PersonaProfile | null {
  return PERSONAS.find((p) => p.id === id) ?? null;
}

/** Ranking boost: +2 per preferred amenity present, +3 for preferred type. */
export function personaBoost(persona: PersonaProfile, amenities: string[], type: string): number {
  let boost = 0;
  for (const a of persona.preferredAmenities) {
    if (amenities.includes(a)) boost += 2;
  }
  if (persona.preferredTypes.includes(type)) boost += 3;
  return boost;
}
