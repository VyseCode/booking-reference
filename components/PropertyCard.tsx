"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import { formatMoney, scoreLabel } from "@/lib/domain/pricing";
import type { SearchResultItem } from "@/lib/domain/property-service";
import { Badge, ScoreBadge, Stars } from "@/components/ui";
import { CheckIcon, HeartIcon, MapPinIcon } from "@/components/icons";
import { AMENITY_LABELS } from "@/lib/utils";
import { cn } from "@/lib/utils";

export function PropertyGradient({ gradient, name, className }: { gradient: string; name: string; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden", className)} style={{ background: gradient }} aria-hidden>
      <svg className="absolute inset-0 h-full w-full opacity-25" preserveAspectRatio="none" viewBox="0 0 400 300">
        <circle cx="320" cy="60" r="90" fill="white" />
        <circle cx="60" cy="240" r="70" fill="white" />
        <path d="M0 230 Q120 170 220 215 T400 200 V300 H0 Z" fill="white" opacity="0.5" />
      </svg>
      <span className="absolute bottom-2 left-3 max-w-[80%] truncate text-xs font-semibold text-white/90">{name}</span>
    </div>
  );
}

export function WishlistButton({
  propertyId,
  initialSaved,
  signedIn,
  size = 20,
}: {
  propertyId: string;
  initialSaved: boolean;
  signedIn: boolean;
  size?: number;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (saved) {
        await apiFetch(`/api/wishlist/${propertyId}`, { method: "DELETE" });
        setSaved(false);
      } else {
        await apiFetch(`/api/wishlist/${propertyId}`, { method: "POST" });
        setSaved(true);
      }
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={saved}
        aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-card transition-transform active:scale-90",
          saved ? "text-danger" : "text-text-secondary hover:text-danger",
        )}
      >
        <HeartIcon size={size} filled={saved} />
      </button>
      {error ? <span className="mt-1 max-w-[140px] text-right text-[11px] text-danger">{error}</span> : null}
    </span>
  );
}

export function PropertyCard({
  property,
  saved,
  signedIn,
  checkIn,
  checkOut,
  guests,
  rooms,
}: {
  property: SearchResultItem;
  saved: boolean;
  signedIn: boolean;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  rooms?: number;
}) {
  const detailParams = new URLSearchParams();
  if (checkIn) detailParams.set("checkIn", checkIn);
  if (checkOut) detailParams.set("checkOut", checkOut);
  if (guests) detailParams.set("guests", String(guests));
  if (rooms) detailParams.set("rooms", String(rooms));
  const href = `/properties/${property.id}${detailParams.toString() ? `?${detailParams.toString()}` : ""}`;
  const topAmenities = property.amenities.slice(0, 3);

  return (
    <article className="tn-animate-in flex flex-col gap-4 rounded-lg border border-border-subtle bg-bg-panel p-4 shadow-card sm:flex-row">
      <Link href={href} className="relative shrink-0 sm:w-60" aria-label={`View ${property.name}`}>
        <PropertyGradient gradient={property.gradient} name={property.name} className="h-44 w-full rounded-md sm:h-full sm:min-h-[180px]" />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={href} className="text-lg font-bold text-brand hover:text-accent hover:underline">
              {property.name}
            </Link>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <Stars count={property.stars} />
              <span className="inline-flex items-center gap-1 text-[13px] text-text-secondary">
                <MapPinIcon size={13} /> {property.city}, {property.country}
              </span>
            </div>
          </div>
          <WishlistButton propertyId={property.id} initialSaved={saved} signedIn={signedIn} />
        </div>

        <p className="mt-2 line-clamp-2 text-sm text-text-secondary">{property.description}</p>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {topAmenities.map((a) => (
            <Badge key={a} tone="neutral">
              <CheckIcon size={11} /> {AMENITY_LABELS[a] ?? a}
            </Badge>
          ))}
          {property.amenities.length > 3 ? <Badge tone="neutral">+{property.amenities.length - 3} more</Badge> : null}
        </div>

        <div className="mt-3 flex flex-wrap items-end justify-between gap-3 border-t border-border-subtle pt-3">
          <div className="flex items-center gap-2">
            {property.reviewCount > 0 ? (
              <>
                <ScoreBadge score={property.reviewScore} />
                <div>
                  <p className="text-sm font-semibold text-text-primary">{scoreLabel(property.reviewScore)}</p>
                  <p className="text-xs text-text-muted">{property.reviewCount} reviews</p>
                </div>
              </>
            ) : (
              <Badge tone="warning">New to TripNest</Badge>
            )}
          </div>
          <div className="text-right">
            {property.fromPriceCents !== null ? (
              <>
                <p className="text-xs text-text-muted">1 night, {guests ?? 2} guests</p>
                <p className="text-lg font-bold text-text-primary">{formatMoney(property.fromPriceCents)}</p>
                <p className="text-xs text-text-muted">+ taxes and fees</p>
              </>
            ) : (
              <p className="text-sm text-text-muted">Price on request</p>
            )}
            <Link href={href} className="mt-1 inline-block rounded-md bg-accent px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-accent-dark">
              See availability
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
