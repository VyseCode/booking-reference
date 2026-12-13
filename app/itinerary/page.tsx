"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import { addDaysISO, formatMoney, todayISO } from "@/lib/domain/pricing";
import type { ItineraryDTO } from "@/lib/domain/itinerary-service";
import type { SearchResultItem } from "@/lib/domain/property-service";
import { Badge, Button, Card, Divider, EmptyState, ErrorState, Field, Input, Skeleton, Toast } from "@/components/ui";
import { CalendarIcon, MapPinIcon, PlusIcon, RouteIcon, TrashIcon } from "@/components/icons";
import { formatDateLong } from "@/lib/utils";
import { useCurrentUser } from "@/components/Header";

interface LegDraft {
  propertyId: string;
  checkIn: string;
  checkOut: string;
}

function RouteSchematic({ itinerary }: { itinerary: ItineraryDTO }) {
  const width = 640;
  const height = 220;
  const legs = itinerary.legs;
  const points = legs.map((leg, i) => {
    const x = legs.length === 1 ? width / 2 : 60 + (i * (width - 120)) / (legs.length - 1);
    const y = 60 + ((i * 53) % 3) * 45;
    return { x, y, leg };
  });
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full rounded-lg bg-bg-subtle" role="img" aria-label={`Route schematic for ${itinerary.title}`}>
      {points.slice(0, -1).map((p, i) => {
        const next = points[i + 1];
        return (
          <line key={i} x1={p.x} y1={p.y} x2={next.x} y2={next.y} stroke="var(--accent)" strokeWidth="2.5" strokeDasharray="7 5" strokeLinecap="round" />
        );
      })}
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="17" fill="var(--brand)" stroke="white" strokeWidth="3" />
          <text x={p.x} y={p.y + 5} textAnchor="middle" fill="white" fontSize="13" fontWeight="700">{i + 1}</text>
          <text x={p.x} y={p.y + 36} textAnchor="middle" fill="var(--text-primary)" fontSize="12" fontWeight="600">
            {p.leg.city || p.leg.propertyName}
          </text>
          <text x={p.x} y={p.y + 51} textAnchor="middle" fill="var(--text-muted)" fontSize="10">
            {p.leg.checkIn} → {p.leg.checkOut}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default function ItineraryPage() {
  const { user, loading } = useCurrentUser();
  const [itineraries, setItineraries] = useState<ItineraryDTO[] | null>(null);
  const [properties, setProperties] = useState<SearchResultItem[]>([]);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [title, setTitle] = useState("Spring multi-city trip");
  const [legs, setLegs] = useState<LegDraft[]>([
    { propertyId: "", checkIn: addDaysISO(todayISO(), 14), checkOut: addDaysISO(todayISO(), 17) },
  ]);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  async function loadItineraries() {
    try {
      const data = await apiFetch<ItineraryDTO[]>("/api/itineraries");
      setItineraries(data);
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => { void loadItineraries(); }, 0);
    (async () => {
      try {
        const data = await apiFetch<{ items: SearchResultItem[] }>("/api/properties?limit=50");
        setProperties(data.items);
        setLegs((prev) => prev.map((l, i) => (i === 0 && !l.propertyId && data.items[0] ? { ...l, propertyId: data.items[0].id } : l)));
      } catch {
        /* property picker will show empty state */
      }
    })();
    return () => clearTimeout(timer);
  }, [user]);

  const sortedLegs = useMemo(() => [...legs].sort((a, b) => a.checkIn.localeCompare(b.checkIn)), [legs]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (legs.some((l) => !l.propertyId)) {
      setFormError("Pick a property for every leg.");
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/api/itineraries", { method: "POST", body: JSON.stringify({ title: title.trim(), legs: sortedLegs }) });
      setToast("Itinerary saved.");
      await loadItineraries();
    } catch (err) {
      setFormError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    try {
      await apiFetch(`/api/itineraries/${id}`, { method: "DELETE" });
      setToast("Itinerary deleted.");
      await loadItineraries();
    } catch (err) {
      setToast(apiErrorMessage(err));
    }
  }

  if (loading) return <div className="py-10"><Skeleton className="h-80" /></div>;

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-12">
        <EmptyState
          icon={<RouteIcon size={36} />}
          title="Trip planner"
          message="Sign in to build multi-city routes with a schematic map and a total price estimate."
          action={<Link href="/login?next=/itinerary"><Button variant="accent">Sign in</Button></Link>}
        />
      </div>
    );
  }

  return (
    <div className="py-6">
      <h1 className="flex items-center gap-2 text-2xl font-bold text-text-primary">
        <RouteIcon size={26} className="text-accent" /> Trip planner
      </h1>
      <p className="mt-1 max-w-2xl text-sm text-text-secondary">
        Chain stays across cities into one route. Legs must be chronological and non-overlapping; we draw a schematic map and estimate the total from each property&apos;s cheapest room.
      </p>

      <div className="mt-5 grid gap-6 lg:grid-cols-[420px_1fr]">
        <Card className="h-fit p-5">
          <h2 className="text-base font-bold">New itinerary</h2>
          <form onSubmit={create} className="mt-3 flex flex-col gap-3" noValidate>
            <Field label="Trip title" htmlFor="itin-title" required>
              <Input id="itin-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </Field>
            {legs.map((leg, i) => (
              <div key={i} className="rounded-md border border-border-subtle p-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">Leg {i + 1}</p>
                  {legs.length > 1 ? (
                    <button type="button" aria-label={`Remove leg ${i + 1}`} className="text-danger hover:text-danger/80" onClick={() => setLegs(legs.filter((_, j) => j !== i))}>
                      <TrashIcon size={16} />
                    </button>
                  ) : null}
                </div>
                <div className="mt-2 flex flex-col gap-2">
                  <label className="text-[13px] font-medium text-text-secondary">
                    Property
                    <select
                      value={leg.propertyId}
                      onChange={(e) => setLegs(legs.map((l, j) => (j === i ? { ...l, propertyId: e.target.value } : l)))}
                      className="mt-1 h-10 w-full rounded-md border border-border-strong bg-white px-2 text-sm text-text-primary"
                      aria-label={`Property for leg ${i + 1}`}
                    >
                      <option value="">Choose a property…</option>
                      {properties.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} — {p.city}</option>
                      ))}
                    </select>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[13px] font-medium text-text-secondary">
                      Check-in
                      <Input type="date" value={leg.checkIn} onChange={(e) => setLegs(legs.map((l, j) => (j === i ? { ...l, checkIn: e.target.value } : l)))} className="mt-1" />
                    </label>
                    <label className="text-[13px] font-medium text-text-secondary">
                      Check-out
                      <Input type="date" value={leg.checkOut} onChange={(e) => setLegs(legs.map((l, j) => (j === i ? { ...l, checkOut: e.target.value } : l)))} className="mt-1" />
                    </label>
                  </div>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                const last = legs[legs.length - 1];
                const start = last?.checkOut ?? todayISO();
                setLegs([...legs, { propertyId: "", checkIn: start, checkOut: addDaysISO(start, 2) }]);
              }}
            >
              <PlusIcon size={14} /> Add leg
            </Button>
            {formError ? <p role="alert" className="text-sm font-medium text-danger">{formError}</p> : null}
            <Button type="submit" variant="accent" loading={busy}>Save itinerary</Button>
          </form>
        </Card>

        <div className="flex flex-col gap-4">
          {error ? (
            <ErrorState message={error} onRetry={loadItineraries} />
          ) : itineraries === null ? (
            Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-64" />)
          ) : itineraries.length === 0 ? (
            <EmptyState
              icon={<RouteIcon size={36} />}
              title="No itineraries yet"
              message="Build your first multi-city route with the form."
            />
          ) : (
            itineraries.map((itin) => (
              <Card key={itin.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-text-primary">{itin.title}</h3>
                    <p className="text-sm text-text-secondary">
                      {itin.legs.length} stops · {itin.totalNights} nights · est. {formatMoney(itin.estimatedTotalCents)} (cheapest rooms, incl. taxes)
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => remove(itin.id)} aria-label={`Delete ${itin.title}`}>
                    <TrashIcon size={16} /> Delete
                  </Button>
                </div>
                <div className="mt-3">
                  <RouteSchematic itinerary={itin} />
                </div>
                <Divider className="my-3" />
                <ol className="flex flex-col gap-2">
                  {itin.legs.map((leg, i) => (
                    <li key={i} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-2">
                        <Badge tone="brand">{i + 1}</Badge>
                        <Link href={`/properties/${leg.propertyId}`} className="font-semibold text-brand hover:underline">{leg.propertyName}</Link>
                        <span className="inline-flex items-center gap-1 text-text-muted"><MapPinIcon size={13} /> {leg.city}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-text-secondary">
                        <CalendarIcon size={13} /> {formatDateLong(leg.checkIn)} → {formatDateLong(leg.checkOut)} · {leg.nights}n
                        {leg.fromPriceCents !== null ? ` · from ${formatMoney(leg.fromPriceCents)}/night` : ""}
                      </span>
                    </li>
                  ))}
                </ol>
              </Card>
            ))
          )}
        </div>
      </div>
      {toast ? <Toast message={toast} /> : null}
    </div>
  );
}
