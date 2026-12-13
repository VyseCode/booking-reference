/**
 * Pure pricing + date math. All money is integer cents.
 * No DB, no I/O — unit tested directly.
 */

export const TAX_RATE_BPS = 1200; // 12% taxes & fees
export const SERVICE_FEE_BPS = 250; // 2.5% service fee

export function nightsBetween(checkInISO: string, checkOutISO: string): number {
  const a = Date.parse(`${checkInISO}T00:00:00Z`);
  const b = Date.parse(`${checkOutISO}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

export function addDaysISO(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function todayISO(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Half-open overlap: [aStart,aEnd) vs [bStart,bEnd). Back-to-back stays do not overlap. */
export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export interface PriceBreakdown {
  nights: number;
  nightlyCents: number;
  subtotalCents: number;
  discountCents: number;
  taxesCents: number;
  serviceFeeCents: number;
  totalCents: number;
  memberDiscountBps: number;
}

export function computePrice(params: {
  nightlyCents: number;
  checkIn: string;
  checkOut: string;
  memberDiscountBps?: number;
}): PriceBreakdown {
  const nights = Math.max(0, nightsBetween(params.checkIn, params.checkOut));
  const subtotalCents = params.nightlyCents * nights;
  const memberDiscountBps = params.memberDiscountBps ?? 0;
  const discountCents = Math.round((subtotalCents * memberDiscountBps) / 10_000);
  const taxable = subtotalCents - discountCents;
  const taxesCents = Math.round((taxable * TAX_RATE_BPS) / 10_000);
  const serviceFeeCents = Math.round((taxable * SERVICE_FEE_BPS) / 10_000);
  return {
    nights,
    nightlyCents: params.nightlyCents,
    subtotalCents,
    discountCents,
    taxesCents,
    serviceFeeCents,
    totalCents: taxable + taxesCents + serviceFeeCents,
    memberDiscountBps,
  };
}

export type CancellationPolicyKind = "free" | "partial" | "none";

export interface CancellationAssessment {
  kind: CancellationPolicyKind;
  freeUntilISO: string | null;
  refundBps: number;
  label: string;
  detail: string;
}

/**
 * Cancellation rules (computed, never stored):
 * - free_cancellation rooms: full refund until 48h before check-in (date-granular: until 2 days before).
 * - partial rooms: 50% refund until 7 days before check-in, then 0%.
 * - non-refundable rooms: 0% always.
 */
export function assessCancellation(params: {
  policy: "free" | "partial" | "none";
  checkIn: string;
  nowISO?: string;
}): CancellationAssessment {
  const now = params.nowISO ?? todayISO();
  const { policy, checkIn } = params;
  if (policy === "free") {
    const freeUntil = addDaysISO(checkIn, -2);
    const eligible = now <= freeUntil;
    return {
      kind: eligible ? "free" : "none",
      freeUntilISO: freeUntil,
      refundBps: eligible ? 10_000 : 0,
      label: eligible ? "Free cancellation" : "Cancellation window closed",
      detail: eligible
        ? `Free cancellation until ${freeUntil}.`
        : `Free cancellation ended on ${freeUntil}; this stay is now non-refundable.`,
    };
  }
  if (policy === "partial") {
    const freeUntil = addDaysISO(checkIn, -7);
    const eligible = now <= freeUntil;
    return {
      kind: eligible ? "partial" : "none",
      freeUntilISO: freeUntil,
      refundBps: eligible ? 5_000 : 0,
      label: eligible ? "Partial refund available" : "Cancellation window closed",
      detail: eligible
        ? `50% refund if cancelled by ${freeUntil}.`
        : `The 50% refund window ended on ${freeUntil}.`,
    };
  }
  return {
    kind: "none",
    freeUntilISO: null,
    refundBps: 0,
    label: "Non-refundable",
    detail: "This rate is non-refundable. Cancellation returns no refund.",
  };
}

export function formatMoney(cents: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function scoreLabel(score: number): string {
  if (score >= 9) return "Wonderful";
  if (score >= 8) return "Excellent";
  if (score >= 7) return "Good";
  if (score >= 6) return "Pleasant";
  return "Reviewed";
}
