"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import { assessCancellation, formatMoney, scoreLabel, todayISO, addDaysISO } from "@/lib/domain/pricing";
import type { PropertyDTO, RoomDTO, ReviewDTO } from "@/lib/domain/types";
import { Badge, Button, Card, Divider, EmptyState, ErrorState, ScoreBadge, Select, Skeleton, Stars } from "@/components/ui";
import { BedIcon, CalendarIcon, CheckIcon, ChevronLeftIcon, ClockIcon, MapPinIcon, ShieldIcon, UsersIcon } from "@/components/icons";
import { PropertyGradient, WishlistButton } from "@/components/PropertyCard";
import { PriceCalendar } from "@/components/PriceCalendar";
import { AMENITY_LABELS, formatDateLong } from "@/lib/utils";
import { useCurrentUser } from "@/components/Header";

interface DetailResponse {
  property: PropertyDTO;
  rooms: RoomDTO[];
  reviews: ReviewDTO[];
}

function policyBadge(policy: RoomDTO["cancellationPolicy"], checkIn: string) {
  const a = assessCancellation({ policy, checkIn });
  if (a.kind === "free") return <Badge tone="success"><CheckIcon size={12} /> {a.label}</Badge>;
  if (a.kind === "partial") return <Badge tone="warning">{a.label}</Badge>;
  return <Badge tone="danger">{a.label}</Badge>;
}

function PropertyDetailInner() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useCurrentUser();
  const propertyId = params.id;

  const today = todayISO();
  const [data, setData] = useState<DetailResponse | null>(null);
  const [error, setError] = useState("");
  const [checkIn, setCheckIn] = useState(searchParams.get("checkIn") ?? addDaysISO(today, 7));
  const [checkOut, setCheckOut] = useState(searchParams.get("checkOut") ?? addDaysISO(today, 9));
  const [guests, setGuests] = useState(Number(searchParams.get("guests") ?? 2));
  const [roomsCount, setRoomsCount] = useState(Number(searchParams.get("rooms") ?? 1));
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const detail = await apiFetch<DetailResponse>(`/api/properties/${propertyId}`);
        if (cancelled) return;
        setData(detail);
        if (detail.rooms.length) setSelectedRoomId(detail.rooms[0].id);
        if (user) {
          try {
            const wl = await apiFetch<string[]>("/api/wishlist");
            if (!cancelled) setSaved(wl.includes(propertyId));
          } catch {
            /* wishlist is optional context */
          }
        }
      } catch (err) {
        if (!cancelled) setError(apiErrorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyId]);

  const selectedRoom = useMemo(() => data?.rooms.find((r) => r.id === selectedRoomId) ?? null, [data, selectedRoomId]);
  const nights = useMemo(() => {
    const a = Date.parse(`${checkIn}T00:00:00Z`);
    const b = Date.parse(`${checkOut}T00:00:00Z`);
    return Number.isNaN(a) || Number.isNaN(b) ? 0 : Math.round((b - a) / 86_400_000);
  }, [checkIn, checkOut]);

  function reserve() {
    if (!selectedRoom) return;
    const qs = new URLSearchParams({
      propertyId,
      roomId: selectedRoom.id,
      checkIn,
      checkOut,
      guests: String(guests),
      rooms: String(roomsCount),
    });
    router.push(`/book?${qs.toString()}`);
  }

  if (error) {
    return (
      <div className="py-10">
        <ErrorState message={error} onRetry={() => window.location.reload()} />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="py-6">
        <Skeleton className="h-64" />
        <Skeleton className="mt-4 h-40" />
        <Skeleton className="mt-4 h-40" />
      </div>
    );
  }

  const { property, rooms, reviews } = data;
  const categoryAvg = (key: "cleanliness" | "location" | "value") =>
    reviews.length ? Math.round((reviews.reduce((s, r) => s + r[key], 0) / reviews.length) * 10) / 10 : 0;

  return (
    <div className="py-6">
      <Link href="/search" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
        <ChevronLeftIcon size={16} /> Back to search results
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{property.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-text-secondary">
            <Stars count={property.stars} />
            <span className="inline-flex items-center gap-1">
              <MapPinIcon size={14} /> {property.address}, {property.city}, {property.country}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {property.reviewCount > 0 ? (
            <div className="flex items-center gap-2">
              <div className="text-right">
                <p className="text-sm font-semibold">{scoreLabel(property.reviewScore)}</p>
                <p className="text-xs text-text-muted">{property.reviewCount} reviews</p>
              </div>
              <ScoreBadge score={property.reviewScore} size="lg" />
            </div>
          ) : null}
          <WishlistButton propertyId={property.id} initialSaved={saved} signedIn={Boolean(user)} size={22} />
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <PropertyGradient gradient={property.gradient} name={property.name} className="h-52 rounded-lg sm:col-span-2 sm:h-72" />
        <div className="grid gap-3">
          <PropertyGradient gradient={property.gradient} name={`${property.name} — exterior`} className="h-24 rounded-lg sm:h-[8.5rem]" />
          <PropertyGradient gradient={property.gradient} name={`${property.name} — rooms`} className="h-24 rounded-lg sm:h-[8.5rem]" />
        </div>
      </div>
      <p className="mt-1.5 text-xs text-text-muted">Photos are gradient placeholders in this fictional demo.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          <Card className="p-5">
            <h2 className="text-lg font-bold text-text-primary">About this property</h2>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">{property.description}</p>
            <h3 className="mt-5 text-sm font-bold text-text-primary">Most popular facilities</h3>
            <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
              {property.amenities.map((a) => (
                <li key={a} className="flex items-center gap-1.5 text-sm text-text-secondary">
                  <CheckIcon size={14} className="text-success" /> {AMENITY_LABELS[a] ?? a}
                </li>
              ))}
            </ul>
            <Divider className="my-4" />
            <div className="grid gap-3 text-sm sm:grid-cols-3">
              <div className="flex gap-2">
                <ClockIcon size={18} className="mt-0.5 shrink-0 text-accent" />
                <div>
                  <p className="font-semibold">Check-in</p>
                  <p className="text-text-secondary">From {property.checkInTime}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <ClockIcon size={18} className="mt-0.5 shrink-0 text-accent" />
                <div>
                  <p className="font-semibold">Check-out</p>
                  <p className="text-text-secondary">Until {property.checkOutTime}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <ShieldIcon size={18} className="mt-0.5 shrink-0 text-accent" />
                <div>
                  <p className="font-semibold">Cancellation</p>
                  <p className="text-text-secondary">Varies by room — see badges below</p>
                </div>
              </div>
            </div>
          </Card>

          <Card className="mt-4 p-5">
            <h2 className="text-lg font-bold text-text-primary">Good to know</h2>
            <p className="mt-1 text-xs text-text-muted">Times are shown as local HH:MM at the property (display-only in this demo).</p>
            <div className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <h3 className="font-semibold text-text-primary">Check-in / check-out</h3>
                <p className="mt-1 text-text-secondary">
                  Check-in from <strong className="text-text-primary">{property.checkInTime}</strong> · Check-out until{" "}
                  <strong className="text-text-primary">{property.checkOutTime}</strong>
                </p>
                {property.quietHours ? (
                  <p className="mt-1 text-text-secondary">
                    Quiet hours: <strong className="text-text-primary">{property.quietHours}</strong>
                  </p>
                ) : null}
              </div>
              <div>
                <h3 className="font-semibold text-text-primary">House rules</h3>
                {property.houseRules.length ? (
                  <ul className="mt-1 flex flex-col gap-1">
                    {property.houseRules.map((rule) => (
                      <li key={rule} className="flex items-start gap-1.5 text-text-secondary">
                        <CheckIcon size={14} className="mt-0.5 shrink-0 text-success" /> {rule}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-text-secondary">No specific house rules listed by this property.</p>
                )}
              </div>
            </div>
            {property.arrivalInstructions ? (
              <div className="mt-4 rounded-md bg-bg-subtle p-3">
                <h3 className="text-sm font-semibold text-text-primary">Arrival instructions</h3>
                <p className="mt-1 text-sm leading-relaxed text-text-secondary">{property.arrivalInstructions}</p>
              </div>
            ) : null}
          </Card>

          <Card className="mt-4 p-5">
            <PriceCalendar propertyId={property.id} checkIn={checkIn} checkOut={checkOut} />
          </Card>

          <section className="mt-6" aria-label="Rooms">
            <h2 className="text-xl font-bold text-text-primary">Choose your room</h2>
            <p className="mt-1 text-sm text-text-secondary">
              {formatDateLong(checkIn)} → {formatDateLong(checkOut)} · {nights} night{nights === 1 ? "" : "s"} · {guests} guests · {roomsCount} room{roomsCount === 1 ? "" : "s"}
            </p>
            <div className="mt-3 flex flex-col gap-3">
              {rooms.length === 0 ? (
                <EmptyState title="No rooms listed yet" message="This property has not added any rooms. Check back soon." />
              ) : (
                rooms.map((room) => {
                  const fits = room.capacity * roomsCount >= guests;
                  const selected = room.id === selectedRoomId;
                  return (
                    <article
                      key={room.id}
                      className={
                        selected
                          ? "rounded-lg border-2 border-accent bg-bg-panel p-4 shadow-card"
                          : "rounded-lg border border-border-subtle bg-bg-panel p-4 shadow-card"
                      }
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-text-primary">{room.name}</h3>
                          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-text-secondary">
                            <span className="inline-flex items-center gap-1"><UsersIcon size={14} /> Sleeps {room.capacity}</span>
                            <span className="inline-flex items-center gap-1"><BedIcon size={14} /> {room.beds}</span>
                            <span>{room.sizeSqm} m²</span>
                            {room.breakfastIncluded ? <Badge tone="success">Breakfast included</Badge> : null}
                          </div>
                          <div className="mt-2">{policyBadge(room.cancellationPolicy, checkIn)}</div>
                          <p className="mt-1 text-xs text-text-muted">{assessCancellation({ policy: room.cancellationPolicy, checkIn }).detail}</p>
                          {!fits ? <p className="mt-1 text-[13px] font-medium text-danger">Too small for {guests} guests in {roomsCount} room(s) — add a room or pick a bigger one.</p> : null}
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-text-muted">{formatMoney(room.nightlyCents)} / night</p>
                          <p className="text-lg font-bold text-text-primary">{formatMoney(room.nightlyCents * Math.max(nights, 0) * roomsCount)}</p>
                          <p className="text-xs text-text-muted">for {Math.max(nights, 0)} nights · before taxes</p>
                          <button
                            type="button"
                            onClick={() => setSelectedRoomId(room.id)}
                            aria-pressed={selected}
                            className={
                              selected
                                ? "mt-2 rounded-md bg-success px-3 py-1.5 text-[13px] font-semibold text-white"
                                : "mt-2 rounded-md border border-accent px-3 py-1.5 text-[13px] font-semibold text-accent hover:bg-bg-subtle"
                            }
                          >
                            {selected ? "Selected" : "Select room"}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>

          <section className="mt-8" aria-label="Guest reviews">
            <h2 className="text-xl font-bold text-text-primary">Guest reviews</h2>
            {reviews.length === 0 ? (
              <div className="mt-3">
                <EmptyState title="No reviews yet" message="Be the first to review this property after your stay." />
              </div>
            ) : (
              <>
                <div className="mt-3 grid grid-cols-3 gap-3">
                  {(
                    [
                      ["Cleanliness", categoryAvg("cleanliness")],
                      ["Location", categoryAvg("location")],
                      ["Value", categoryAvg("value")],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label} className="rounded-lg border border-border-subtle bg-bg-panel p-3 text-center shadow-card">
                      <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{label}</p>
                      <p className="mt-1 text-lg font-bold text-text-primary">{value.toFixed(1)}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-col gap-3">
                  {reviews.map((r) => (
                    <article key={r.id} className="rounded-lg border border-border-subtle bg-bg-panel p-4 shadow-card">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-text-primary">{r.authorName}</p>
                          <p className="text-xs text-text-muted">{new Date(r.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
                        </div>
                        <ScoreBadge score={r.overall} size="sm" />
                      </div>
                      <p className="mt-2 text-sm font-semibold text-text-primary">{r.title}</p>
                      <p className="mt-1 text-sm text-text-secondary">{r.body}</p>
                      <p className="mt-2 text-xs text-text-muted">
                        Cleanliness {r.cleanliness} · Location {r.location} · Value {r.value}
                      </p>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-4 lg:self-start" aria-label="Booking summary">
          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
              <CalendarIcon size={18} className="text-accent" /> Book your stay
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="text-[13px] font-medium text-text-secondary">
                Check-in
                <input
                  type="date"
                  value={checkIn}
                  min={today}
                  onChange={(e) => {
                    setCheckIn(e.target.value);
                    if (checkOut <= e.target.value) setCheckOut(addDaysISO(e.target.value, 1));
                  }}
                  className="mt-1 h-10 w-full rounded-md border border-border-strong px-2 text-sm text-text-primary"
                />
              </label>
              <label className="text-[13px] font-medium text-text-secondary">
                Check-out
                <input
                  type="date"
                  value={checkOut}
                  min={checkIn ? addDaysISO(checkIn, 1) : today}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-border-strong px-2 text-sm text-text-primary"
                />
              </label>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="text-[13px] font-medium text-text-secondary">
                Guests
                <Select value={guests} onChange={(e) => setGuests(Number(e.target.value))} className="mt-1" aria-label="Guests">
                  {Array.from({ length: 16 }).map((_, i) => (
                    <option key={i + 1} value={i + 1}>{i + 1}</option>
                  ))}
                </Select>
              </label>
              <label className="text-[13px] font-medium text-text-secondary">
                Rooms
                <Select value={roomsCount} onChange={(e) => setRoomsCount(Number(e.target.value))} className="mt-1" aria-label="Rooms">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <option key={i + 1} value={i + 1}>{i + 1}</option>
                  ))}
                </Select>
              </label>
            </div>

            {selectedRoom ? (
              <div className="mt-4 rounded-md bg-bg-subtle p-3 text-sm">
                <p className="font-semibold text-text-primary">{selectedRoom.name}</p>
                <div className="mt-2 flex justify-between text-text-secondary">
                  <span>{formatMoney(selectedRoom.nightlyCents)} × {nights} nights × {roomsCount} room{roomsCount === 1 ? "" : "s"}</span>
                  <span>{formatMoney(selectedRoom.nightlyCents * nights * roomsCount)}</span>
                </div>
                <div className="mt-1 flex justify-between text-text-secondary">
                  <span>Taxes & fees (est.)</span>
                  <span>{formatMoney(Math.round(selectedRoom.nightlyCents * nights * roomsCount * 0.145))}</span>
                </div>
                <Divider className="my-2" />
                <div className="flex justify-between font-bold text-text-primary">
                  <span>Estimated total</span>
                  <span>{formatMoney(Math.round(selectedRoom.nightlyCents * nights * roomsCount * 1.145))}</span>
                </div>
                <p className="mt-1 text-xs text-text-muted">Exact taxes and any TripNest Miles discount are calculated at checkout.</p>
              </div>
            ) : (
              <p className="mt-3 text-sm text-text-muted">Select a room to see your price.</p>
            )}

            <Button variant="accent" size="lg" className="mt-4 w-full" disabled={!selectedRoom || nights < 1} onClick={reserve}>
              Reserve
            </Button>
            <p className="mt-2 text-center text-xs text-text-muted">You will not be charged yet — payment is simulated.</p>
          </Card>
        </aside>
      </div>
    </div>
  );
}

export default function PropertyDetailPage() {
  return (
    <Suspense fallback={<div className="py-10"><Skeleton className="h-64" /></div>}>
      <PropertyDetailInner />
    </Suspense>
  );
}
