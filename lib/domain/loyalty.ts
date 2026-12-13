/**
 * TripNest Miles loyalty tiers (creative enhancement).
 * Tier is derived from completed-stay nights — never stored, always computed.
 */

export interface LoyaltyTier {
  id: "member" | "silver" | "gold" | "platinum";
  name: string;
  minNights: number;
  discountBps: number;
  perks: string[];
}

export const LOYALTY_TIERS: LoyaltyTier[] = [
  {
    id: "member",
    name: "Member",
    minNights: 0,
    discountBps: 0,
    perks: ["Member-only deals", "Trip price alerts"],
  },
  {
    id: "silver",
    name: "Silver",
    minNights: 5,
    discountBps: 500,
    perks: ["5% off member prices", "Free cancellation badge on eligible rates", "Priority support"],
  },
  {
    id: "gold",
    name: "Gold",
    minNights: 15,
    discountBps: 1000,
    perks: ["10% off member prices", "Late checkout when available", "Room upgrade lottery entry"],
  },
  {
    id: "platinum",
    name: "Platinum",
    minNights: 30,
    discountBps: 1500,
    perks: ["15% off member prices", "Guaranteed late checkout", "Welcome gift at partner properties"],
  },
];

export function tierForNights(nights: number): LoyaltyTier {
  let current = LOYALTY_TIERS[0];
  for (const tier of LOYALTY_TIERS) {
    if (nights >= tier.minNights) current = tier;
  }
  return current;
}

export function nextTier(nights: number): LoyaltyTier | null {
  for (const tier of LOYALTY_TIERS) {
    if (nights < tier.minNights) return tier;
  }
  return null;
}

export function loyaltyProgress(nights: number): {
  tier: LoyaltyTier;
  next: LoyaltyTier | null;
  nightsToNext: number;
  progressBps: number;
} {
  const tier = tierForNights(nights);
  const next = nextTier(nights);
  if (!next) return { tier, next: null, nightsToNext: 0, progressBps: 10_000 };
  const span = next.minNights - tier.minNights;
  const done = nights - tier.minNights;
  return {
    tier,
    next,
    nightsToNext: next.minNights - nights,
    progressBps: span > 0 ? Math.round((done / span) * 10_000) : 0,
  };
}
