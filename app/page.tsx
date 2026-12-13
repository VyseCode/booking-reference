"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import { SearchBox } from "@/components/SearchBox";
import { PropertyCard } from "@/components/PropertyCard";
import { ErrorState, Skeleton } from "@/components/ui";
import { AwardIcon, CalendarIcon, MapPinIcon, RouteIcon, ShieldIcon, SparkleIcon } from "@/components/icons";
import type { SearchResultItem } from "@/lib/domain/property-service";
import { PERSONAS } from "@/lib/domain/travelers";
import { useCurrentUser } from "@/components/Header";

interface HomeData {
  featured: SearchResultItem[];
  cities: { city: string; count: number }[];
  wishlistIds: string[];
}

const personaIcons: Record<string, React.ReactNode> = {
  couple: <SparkleIcon size={22} />,
  family: <MapPinIcon size={22} />,
  business: <CalendarIcon size={22} />,
  pets: <ShieldIcon size={22} />,
  solo: <AwardIcon size={22} />,
};

export default function HomePage() {
  const { user } = useCurrentUser();
  const [data, setData] = useState<HomeData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const home = await apiFetch<HomeData>("/api/home");
        if (!cancelled) setData(home);
      } catch (err) {
        if (!cancelled) setError(apiErrorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <section className="bg-brand text-white">
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-10">
          <h1 className="max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">Find your next stay, trip by trip</h1>
          <p className="mt-2 max-w-xl text-[15px] text-white/85">
            Search fictional hotels, apartments, villas and riads across five cities — with honest prices, real availability and free-cancellation badges.
          </p>
          <div className="mt-6 max-w-4xl">
            <SearchBox />
          </div>
          <div className="mt-4 flex flex-wrap gap-2 text-[13px]">
            <span className="rounded-full bg-white/15 px-3 py-1">Free cancellation on many rates</span>
            <span className="rounded-full bg-white/15 px-3 py-1">No prepayment needed on most stays</span>
            <span className="rounded-full bg-white/15 px-3 py-1">TripNest Miles member prices</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8" aria-label="Browse by city">
        <h2 className="text-xl font-bold text-text-primary">Browse by destination</h2>
        {error ? (
          <div className="mt-4">
            <ErrorState message={error} onRetry={() => window.location.reload()} />
          </div>
        ) : !data ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {data.cities.map((c) => (
              <Link
                key={c.city}
                href={`/search?q=${encodeURIComponent(c.city)}`}
                className="group rounded-lg border border-border-subtle bg-bg-panel p-4 shadow-card transition-colors hover:border-accent"
              >
                <MapPinIcon size={22} className="text-accent" />
                <p className="mt-2 font-bold text-text-primary group-hover:text-accent">{c.city}</p>
                <p className="text-[13px] text-text-muted">{c.count} properties</p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-4" aria-label="Traveling with">
        <h2 className="text-xl font-bold text-text-primary">Traveling with…</h2>
        <p className="mt-1 text-sm text-text-secondary">Pick a travel style and we will rank stays that fit — pets, family space, business-ready Wi-Fi and more.</p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {PERSONAS.map((p) => (
            <Link
              key={p.id}
              href={`/search?persona=${p.id}`}
              className="rounded-lg border border-border-subtle bg-bg-panel p-4 shadow-card transition-colors hover:border-accent"
            >
              <span className="text-accent">{personaIcons[p.id]}</span>
              <p className="mt-2 font-bold text-text-primary">{p.label}</p>
              <p className="text-[13px] text-text-muted">{p.blurb}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8" aria-label="Featured properties">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-xl font-bold text-text-primary">Featured stays</h2>
          <Link href="/search" className="text-sm font-semibold text-accent hover:underline">
            View all stays
          </Link>
        </div>
        <div className="mt-4 flex flex-col gap-4">
          {!data && !error
            ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-48" />)
            : (data?.featured ?? []).map((p) => (
                <PropertyCard key={p.id} property={p} saved={data?.wishlistIds.includes(p.id) ?? false} signedIn={Boolean(user)} />
              ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-10" aria-label="TripNest extras">
        <div className="grid gap-3 sm:grid-cols-3">
          <Link href="/itinerary" className="rounded-lg bg-brand p-5 text-white shadow-card hover:bg-brand-light">
            <RouteIcon size={26} />
            <p className="mt-2 text-lg font-bold">Trip planner</p>
            <p className="text-sm text-white/80">Chain stays across cities into one route with a schematic map and total estimate.</p>
          </Link>
          <Link href="/loyalty" className="rounded-lg bg-gold-dark p-5 text-white shadow-card hover:bg-gold">
            <AwardIcon size={26} />
            <p className="mt-2 text-lg font-bold">TripNest Miles</p>
            <p className="text-sm text-white/85">Earn tiers from completed nights and unlock member prices up to 15% off.</p>
          </Link>
          <Link href="/search" className="rounded-lg border border-border-subtle bg-bg-panel p-5 shadow-card hover:border-accent">
            <CalendarIcon size={26} className="text-accent" />
            <p className="mt-2 text-lg font-bold text-text-primary">Price calendar</p>
            <p className="text-sm text-text-secondary">Open any property to see a 30-day cheapest-date heatmap before you book.</p>
          </Link>
        </div>
      </section>
    </div>
  );
}
