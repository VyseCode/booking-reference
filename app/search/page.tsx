"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import { SearchBox, type SearchBoxValues } from "@/components/SearchBox";
import { PropertyCard } from "@/components/PropertyCard";
import { Badge, Button, Checkbox, EmptyState, ErrorState, Select, Skeleton } from "@/components/ui";
import { SearchIcon } from "@/components/icons";
import type { SearchResultItem } from "@/lib/domain/property-service";
import { AMENITY_IDS, PROPERTY_TYPES } from "@/lib/domain/validation";
import { PERSONAS } from "@/lib/domain/travelers";
import { AMENITY_LABELS, PROPERTY_TYPE_LABELS } from "@/lib/utils";
import { useCurrentUser } from "@/components/Header";

interface SearchResponse {
  items: SearchResultItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  wishlistIds: string[];
}

const SORT_OPTIONS = [
  { value: "recommended", label: "Recommended" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "rating", label: "Review score" },
  { value: "stars", label: "Star rating" },
];

function SearchPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useCurrentUser();

  const initial = useMemo(() => {
    const get = (k: string) => searchParams.get(k) ?? undefined;
    return {
      q: get("q") ?? "",
      checkIn: get("checkIn"),
      checkOut: get("checkOut"),
      guests: Number(get("guests") ?? 2),
      rooms: Number(get("rooms") ?? 1),
      types: (get("types") ?? "").split(",").filter(Boolean),
      amenities: (get("amenities") ?? "").split(",").filter(Boolean),
      minPrice: get("minPrice") ? Number(get("minPrice")) : undefined,
      maxPrice: get("maxPrice") ? Number(get("maxPrice")) : undefined,
      minStars: get("minStars") ? Number(get("minStars")) : undefined,
      minScore: get("minScore") ? Number(get("minScore")) : undefined,
      freeCancellation: get("freeCancellation") === "true",
      persona: get("persona") ?? "",
      sort: get("sort") ?? "recommended",
      page: Number(get("page") ?? 1),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [q, setQ] = useState(initial.q);
  const [checkIn, setCheckIn] = useState(initial.checkIn ?? "");
  const [checkOut, setCheckOut] = useState(initial.checkOut ?? "");
  const [guests, setGuests] = useState(initial.guests);
  const [rooms, setRooms] = useState(initial.rooms);
  const [types, setTypes] = useState<string[]>(initial.types);
  const [amenities, setAmenities] = useState<string[]>(initial.amenities);
  const [minPrice, setMinPrice] = useState(initial.minPrice !== undefined ? String(initial.minPrice / 100) : "");
  const [maxPrice, setMaxPrice] = useState(initial.maxPrice !== undefined ? String(initial.maxPrice / 100) : "");
  const [minStars, setMinStars] = useState(initial.minStars ?? 0);
  const [minScore, setMinScore] = useState(initial.minScore ?? 0);
  const [freeCancellation, setFreeCancellation] = useState(initial.freeCancellation);
  const [persona, setPersona] = useState(initial.persona);
  const [sort, setSort] = useState(initial.sort);
  const [page, setPage] = useState(initial.page);

  const [results, setResults] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function buildQuery(p: number): string {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (checkIn) params.set("checkIn", checkIn);
    if (checkOut) params.set("checkOut", checkOut);
    params.set("guests", String(guests));
    params.set("rooms", String(rooms));
    if (types.length) params.set("types", types.join(","));
    if (amenities.length) params.set("amenities", amenities.join(","));
    if (minPrice) params.set("minPrice", String(Math.round(Number(minPrice) * 100)));
    if (maxPrice) params.set("maxPrice", String(Math.round(Number(maxPrice) * 100)));
    if (minStars) params.set("minStars", String(minStars));
    if (minScore) params.set("minScore", String(minScore));
    if (freeCancellation) params.set("freeCancellation", "true");
    if (persona) params.set("persona", persona);
    params.set("sort", sort);
    params.set("page", String(p));
    params.set("limit", "10");
    return params.toString();
  }

  async function runSearch(p: number) {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<SearchResponse>(`/api/properties?${buildQuery(p)}`);
      setResults(data);
      setPage(data.page);
    } catch (err) {
      setError(apiErrorMessage(err));
      setResults(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => { void runSearch(initial.page); }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applySearch(values: SearchBoxValues) {
    setQ(values.q);
    setCheckIn(values.checkIn);
    setCheckOut(values.checkOut);
    setGuests(values.guests);
    setRooms(values.rooms);
    setPage(1);
    // Re-run with new values after state settles via timeout 0.
    setTimeout(() => runSearch(1), 0);
    router.replace(`/search?${buildQuery(1)}`, { scroll: false });
  }

  function toggleIn(list: string[], value: string, setter: (v: string[]) => void) {
    setter(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  }

  const activePersona = PERSONAS.find((p) => p.id === persona);

  return (
    <div className="py-6">
      <div className="rounded-lg bg-brand p-4">
        <SearchBox
          initial={{ q, checkIn: checkIn || undefined, checkOut: checkOut || undefined, guests, rooms }}
          compact
          onSearch={applySearch}
        />
      </div>

      <div className="mt-6 flex flex-col gap-6 lg:flex-row">
        <aside className="w-full shrink-0 lg:w-64" aria-label="Filters">
          <div className="rounded-lg border border-border-subtle bg-bg-panel p-4 shadow-card lg:sticky lg:top-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-text-primary">Filter by:</h2>
              <button
                className="text-[13px] font-semibold text-accent hover:underline"
                onClick={() => {
                  setTypes([]);
                  setAmenities([]);
                  setMinPrice("");
                  setMaxPrice("");
                  setMinStars(0);
                  setMinScore(0);
                  setFreeCancellation(false);
                  setPersona("");
                  setTimeout(() => runSearch(1), 0);
                }}
              >
                Clear all
              </button>
            </div>

            <fieldset className="mt-4">
              <legend className="text-sm font-semibold text-text-primary">Traveling with</legend>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PERSONAS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={persona === p.id}
                    onClick={() => setPersona(persona === p.id ? "" : p.id)}
                    className={
                      persona === p.id
                        ? "rounded-full bg-brand px-3 py-1 text-[13px] font-semibold text-white"
                        : "rounded-full border border-border-strong px-3 py-1 text-[13px] font-medium text-text-primary hover:border-brand"
                    }
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {activePersona ? <p className="mt-2 text-xs text-text-muted">{activePersona.blurb}</p> : null}
            </fieldset>

            <fieldset className="mt-5 border-t border-border-subtle pt-4">
              <legend className="text-sm font-semibold text-text-primary">Property type</legend>
              <div className="mt-2 flex flex-col gap-2">
                {PROPERTY_TYPES.map((t) => (
                  <Checkbox
                    key={t}
                    id={`type-${t}`}
                    label={PROPERTY_TYPE_LABELS[t] ?? t}
                    checked={types.includes(t)}
                    onChange={() => toggleIn(types, t, setTypes)}
                  />
                ))}
              </div>
            </fieldset>

            <fieldset className="mt-5 border-t border-border-subtle pt-4">
              <legend className="text-sm font-semibold text-text-primary">Price (per night)</legend>
              <div className="mt-2 flex items-center gap-2">
                <input
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value.replace(/[^0-9.]/g, ""))}
                  inputMode="decimal"
                  placeholder="Min $"
                  aria-label="Minimum price"
                  className="h-9 w-full rounded-md border border-border-strong px-2 text-sm"
                />
                <span className="text-text-muted">–</span>
                <input
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value.replace(/[^0-9.]/g, ""))}
                  inputMode="decimal"
                  placeholder="Max $"
                  aria-label="Maximum price"
                  className="h-9 w-full rounded-md border border-border-strong px-2 text-sm"
                />
              </div>
            </fieldset>

            <fieldset className="mt-5 border-t border-border-subtle pt-4">
              <legend className="text-sm font-semibold text-text-primary">Star rating</legend>
              <div className="mt-2 flex flex-col gap-2">
                {[5, 4, 3].map((s) => (
                  <Checkbox key={s} id={`stars-${s}`} label={`${s} stars & up`} checked={minStars === s} onChange={(v) => setMinStars(v ? s : 0)} />
                ))}
              </div>
            </fieldset>

            <fieldset className="mt-5 border-t border-border-subtle pt-4">
              <legend className="text-sm font-semibold text-text-primary">Review score</legend>
              <div className="mt-2 flex flex-col gap-2">
                {[
                  { v: 9, label: "Wonderful: 9+" },
                  { v: 8, label: "Excellent: 8+" },
                  { v: 7, label: "Good: 7+" },
                ].map((o) => (
                  <Checkbox key={o.v} id={`score-${o.v}`} label={o.label} checked={minScore === o.v} onChange={(v) => setMinScore(v ? o.v : 0)} />
                ))}
              </div>
            </fieldset>

            <fieldset className="mt-5 border-t border-border-subtle pt-4">
              <legend className="text-sm font-semibold text-text-primary">Facilities</legend>
              <div className="mt-2 flex max-h-56 flex-col gap-2 overflow-y-auto pr-1">
                {AMENITY_IDS.map((a) => (
                  <Checkbox key={a} id={`amen-${a}`} label={AMENITY_LABELS[a] ?? a} checked={amenities.includes(a)} onChange={() => toggleIn(amenities, a, setAmenities)} />
                ))}
              </div>
            </fieldset>

            <div className="mt-5 border-t border-border-subtle pt-4">
              <Checkbox id="free-cancel" label="Free cancellation" checked={freeCancellation} onChange={setFreeCancellation} />
            </div>

            <Button variant="accent" className="mt-5 w-full" onClick={() => { setPage(1); runSearch(1); }} loading={loading}>
              Apply filters
            </Button>
          </div>
        </aside>

        <section className="min-w-0 flex-1" aria-label="Search results">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-bold text-text-primary">
              {q.trim() ? `${q.trim()}: ` : ""}
              {results ? `${results.total} propert${results.total === 1 ? "y" : "ies"} found` : "Searching…"}
            </h1>
            <label className="flex items-center gap-2 text-sm text-text-secondary">
              Sort by:
              <Select value={sort} onChange={(e) => { setSort(e.target.value); }} className="h-9 w-44" aria-label="Sort results">
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </Select>
            </label>
          </div>
          {activePersona ? (
            <p className="mt-2">
              <Badge tone="brand">Traveling with: {activePersona.label}</Badge>{" "}
              <span className="text-[13px] text-text-muted">Ranked for {activePersona.blurb.toLowerCase()}.</span>
            </p>
          ) : null}
          {checkIn && checkOut ? (
            <p className="mt-1 text-[13px] text-text-muted">
              Showing availability for {checkIn} → {checkOut} · {guests} guests · {rooms} room{rooms === 1 ? "" : "s"}
            </p>
          ) : null}

          <div className="mt-4 flex flex-col gap-4" aria-live="polite">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-48" />)
            ) : error ? (
              <ErrorState message={error} onRetry={() => runSearch(page)} />
            ) : results && results.items.length === 0 ? (
              <EmptyState
                icon={<SearchIcon size={36} />}
                title="No properties match your search"
                message="Try different dates, widen your price range, or remove a filter or two."
                action={
                  <Button variant="secondary" size="sm" onClick={() => { setTypes([]); setAmenities([]); setMinPrice(""); setMaxPrice(""); setMinStars(0); setMinScore(0); setFreeCancellation(false); setPersona(""); setTimeout(() => runSearch(1), 0); }}>
                    Clear filters
                  </Button>
                }
              />
            ) : (
              (results?.items ?? []).map((p) => (
                <PropertyCard
                  key={p.id}
                  property={p}
                  saved={results?.wishlistIds.includes(p.id) ?? false}
                  signedIn={Boolean(user)}
                  checkIn={checkIn || undefined}
                  checkOut={checkOut || undefined}
                  guests={guests}
                  rooms={rooms}
                />
              ))
            )}
          </div>

          {results && results.totalPages > 1 ? (
            <nav className="mt-6 flex items-center justify-center gap-2" aria-label="Pagination">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => runSearch(page - 1)}>
                Previous
              </Button>
              <span className="text-sm text-text-secondary">
                Page {results.page} of {results.totalPages}
              </span>
              <Button variant="secondary" size="sm" disabled={page >= results.totalPages} onClick={() => runSearch(page + 1)}>
                Next
              </Button>
            </nav>
          ) : null}
        </section>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="py-10"><Skeleton className="h-64" /></div>}>
      <SearchPageInner />
    </Suspense>
  );
}
