"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import { assessCancellation, computePrice, formatMoney, losTierForNights } from "@/lib/domain/pricing";
import type { BookingDTO, PropertyDTO, RoomDTO } from "@/lib/domain/types";
import { Badge, Button, Card, Divider, ErrorState, Field, Input, Skeleton, Textarea } from "@/components/ui";
import { CardIcon, CheckIcon, ShieldIcon } from "@/components/icons";
import { PropertyGradient } from "@/components/PropertyCard";
import { formatDateLong } from "@/lib/utils";
import { useCurrentUser } from "@/components/Header";

interface DetailResponse {
  property: PropertyDTO;
  rooms: RoomDTO[];
}

function BookInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, loading: userLoading } = useCurrentUser();

  const propertyId = searchParams.get("propertyId") ?? "";
  const roomId = searchParams.get("roomId") ?? "";
  const checkIn = searchParams.get("checkIn") ?? "";
  const checkOut = searchParams.get("checkOut") ?? "";
  const guests = Number(searchParams.get("guests") ?? 2);
  const roomsCount = Number(searchParams.get("rooms") ?? 1);

  const [detail, setDetail] = useState<DetailResponse | null>(null);
  const [loadError, setLoadError] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [isGroupBooking, setIsGroupBooking] = useState(roomsCount > 8);
  const [groupLeadName, setGroupLeadName] = useState("");
  const [groupLeadEmail, setGroupLeadEmail] = useState("");
  const [specialRequests, setSpecialRequests] = useState("");
  const [cardNumber, setCardNumber] = useState("4242 4242 4242 4242");
  const [cardholder, setCardholder] = useState("");
  const [expiry, setExpiry] = useState("12/28");
  const [cvc, setCvc] = useState("123");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<BookingDTO | null>(null);

  useEffect(() => {
    if (!propertyId) return;
    let cancelled = false;
    (async () => {
      try {
        const d = await apiFetch<DetailResponse>(`/api/properties/${propertyId}`);
        if (!cancelled) setDetail(d);
      } catch (err) {
        if (!cancelled) setLoadError(apiErrorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [propertyId]);

  // Guest fields fall back to the signed-in user's profile until edited
  // (null = untouched). Avoids setState-in-effect.
  const guestNameValue = guestName || user?.name || "";
  const guestEmailValue = guestEmail || user?.email || "";
  const cardholderValue = cardholder || user?.name || "";

  const room = useMemo(() => detail?.rooms.find((r) => r.id === roomId) ?? null, [detail, roomId]);
  const price = useMemo(() => {
    if (!room) return null;
    const p = computePrice({ nightlyCents: room.nightlyCents, checkIn, checkOut, longStayDiscountsEnabled: room.longStayDiscountsEnabled });
    return {
      ...p,
      subtotalCents: p.subtotalCents * roomsCount,
      losDiscountCents: p.losDiscountCents * roomsCount,
      taxesCents: p.taxesCents * roomsCount,
      serviceFeeCents: p.serviceFeeCents * roomsCount,
      totalCents: p.totalCents * roomsCount,
    };
  }, [room, checkIn, checkOut, roomsCount]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    setSubmitting(true);
    try {
      const created = await apiFetch<{ booking: BookingDTO }>("/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          propertyId,
          roomId,
          checkIn,
          checkOut,
          guests,
          roomsCount,
          isGroupBooking,
          groupLeadName: isGroupBooking ? groupLeadName.trim() || undefined : undefined,
          groupLeadEmail: isGroupBooking ? groupLeadEmail.trim().toLowerCase() || undefined : undefined,
          guestName: guestNameValue.trim(),
          guestEmail: guestEmailValue.trim().toLowerCase(),
          specialRequests: specialRequests.trim() || undefined,
          payment: {
            cardNumber: cardNumber.replace(/\s/g, ""),
            cardholder: cardholderValue.trim(),
            expiry: expiry.trim(),
            cvc: cvc.trim(),
          },
        }),
      });
      setConfirmation(created.booking);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (userLoading) {
    return (
      <div className="py-10">
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-12">
        <Card className="p-6 text-center">
          <h1 className="text-xl font-bold">Sign in to complete your booking</h1>
          <p className="mt-2 text-sm text-text-secondary">You need a TripNest account to reserve. It takes a minute.</p>
          <div className="mt-4 flex justify-center gap-2">
            <Link href={`/login?next=${encodeURIComponent(`/book?${searchParams.toString()}`)}`}>
              <Button variant="accent">Sign in</Button>
            </Link>
            <Link href={`/register?next=${encodeURIComponent(`/book?${searchParams.toString()}`)}`}>
              <Button variant="secondary">Create account</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="py-10">
        <ErrorState message={loadError} onRetry={() => window.location.reload()} />
      </div>
    );
  }
  if (!detail || !room || !price) {
    return (
      <div className="py-10">
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (confirmation) {
    const assessment = assessCancellation({ policy: room.cancellationPolicy, checkIn: confirmation.checkIn });
    return (
      <div className="mx-auto max-w-2xl py-10">
        <Card className="p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-success-bg text-success">
              <CheckIcon size={26} />
            </span>
            <div>
              <h1 className="text-2xl font-bold text-text-primary">Booking confirmed</h1>
              <p className="text-sm text-text-secondary">This is a simulated booking — no real payment was taken.</p>
            </div>
          </div>
          <div className="mt-5 rounded-md bg-bg-subtle p-4">
            <p className="text-sm text-text-secondary">Confirmation code</p>
            <p className="text-2xl font-bold tracking-wide text-brand">{confirmation.confirmationCode}</p>
          </div>
          <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-text-muted">Property</dt>
              <dd className="font-semibold">{detail.property.name}</dd>
            </div>
            <div>
              <dt className="text-text-muted">Room</dt>
              <dd className="font-semibold">{room.name}</dd>
            </div>
            <div>
              <dt className="text-text-muted">Check-in</dt>
              <dd className="font-semibold">{formatDateLong(confirmation.checkIn)}</dd>
            </div>
            <div>
              <dt className="text-text-muted">Check-out</dt>
              <dd className="font-semibold">{formatDateLong(confirmation.checkOut)}</dd>
            </div>
            <div>
              <dt className="text-text-muted">Guests</dt>
              <dd className="font-semibold">{confirmation.guests} guests · {confirmation.roomsCount} room(s)</dd>
            </div>
            {confirmation.isGroupBooking ? (
              <div>
                <dt className="text-text-muted">Group lead</dt>
                <dd className="font-semibold">{confirmation.groupLeadName} ({confirmation.groupLeadEmail})</dd>
              </div>
            ) : null}
            {confirmation.losDiscountCents > 0 ? (
              <div>
                <dt className="text-text-muted">Long-stay discount</dt>
                <dd className="font-semibold text-success">−{formatMoney(confirmation.losDiscountCents)} applied</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-text-muted">Paid (simulated)</dt>
              <dd className="font-semibold">{formatMoney(confirmation.totalCents)} · {confirmation.paymentBrand} •••• {confirmation.paymentLast4}</dd>
            </div>
          </dl>
          <p className="mt-4 flex items-start gap-2 rounded-md bg-success-bg p-3 text-sm text-success">
            <ShieldIcon size={16} className="mt-0.5 shrink-0" /> {assessment.detail}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/trips">
              <Button variant="accent">View my trips</Button>
            </Link>
            <Link href={`/properties/${propertyId}`}>
              <Button variant="secondary">Back to property</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const assessment = assessCancellation({ policy: room.cancellationPolicy, checkIn });

  return (
    <div className="py-6">
      <h1 className="text-2xl font-bold text-text-primary">Complete your booking</h1>
      <p className="mt-1 text-sm text-text-secondary">Step 1 of 1 · Guest details & simulated payment</p>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_360px]">
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Card className="p-5">
            <h2 className="text-base font-bold">Guest details</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="guestName" required>
                <Input id="guestName" value={guestNameValue} onChange={(e) => setGuestName(e.target.value)} required autoComplete="name" />
              </Field>
              <Field label="Email address" htmlFor="guestEmail" required hint="Your confirmation will be sent here (simulated).">
                <Input id="guestEmail" type="email" value={guestEmailValue} onChange={(e) => setGuestEmail(e.target.value)} required autoComplete="email" />
              </Field>
            </div>
            <div className="mt-4">
              <Field label="Special requests (optional)" htmlFor="specialRequests" hint="Early check-in, high floor, crib…">
                <Textarea id="specialRequests" value={specialRequests} onChange={(e) => setSpecialRequests(e.target.value)} />
              </Field>
            </div>
            <div className="mt-4 rounded-md bg-bg-subtle p-3">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-text-primary">
                <input
                  type="checkbox"
                  checked={isGroupBooking}
                  onChange={(e) => setIsGroupBooking(e.target.checked)}
                  className="h-4.5 w-4.5 accent-accent"
                />
                Booking for a group ({roomsCount} room{roomsCount === 1 ? "" : "s"} · {guests} guests)
              </label>
              {isGroupBooking ? (
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <Field label="Group lead name" htmlFor="groupLeadName" required hint="One payer for the whole group.">
                    <Input id="groupLeadName" value={groupLeadName} onChange={(e) => setGroupLeadName(e.target.value)} required autoComplete="name" />
                  </Field>
                  <Field label="Group lead email" htmlFor="groupLeadEmail" required>
                    <Input id="groupLeadEmail" type="email" value={groupLeadEmail} onChange={(e) => setGroupLeadEmail(e.target.value)} required autoComplete="email" />
                  </Field>
                </div>
              ) : null}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <CardIcon size={18} className="text-accent" /> Payment <Badge tone="warning">Simulated — test cards only</Badge>
            </h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field label="Card number" htmlFor="cardNumber" required hint="4242 4242 4242 4242 approves · 4000 0000 0000 0002 declines">
                <Input id="cardNumber" inputMode="numeric" value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} required autoComplete="cc-number" />
              </Field>
              <Field label="Name on card" htmlFor="cardholder" required>
                <Input id="cardholder" value={cardholderValue} onChange={(e) => setCardholder(e.target.value)} required autoComplete="cc-name" />
              </Field>
              <Field label="Expiry (MM/YY)" htmlFor="expiry" required>
                <Input id="expiry" value={expiry} onChange={(e) => setExpiry(e.target.value)} required autoComplete="cc-exp" />
              </Field>
              <Field label="CVC" htmlFor="cvc" required>
                <Input id="cvc" inputMode="numeric" value={cvc} onChange={(e) => setCvc(e.target.value)} required autoComplete="cc-csc" />
              </Field>
            </div>
            <p className="mt-3 text-xs text-text-muted">
              Test cards: <strong>4242 4242 4242 4242</strong> (approved) · <strong>4000 0000 0000 0002</strong> (declined) · <strong>4000 0000 0000 9995</strong> (insufficient funds).
            </p>
          </Card>

          {error ? (
            <p role="alert" className="rounded-md bg-danger-bg px-4 py-3 text-sm font-medium text-danger">
              {error}
            </p>
          ) : null}

          <Button type="submit" variant="accent" size="lg" loading={submitting} className="w-full sm:w-auto sm:px-10">
            Complete booking · {formatMoney(price.totalCents)}
          </Button>
        </form>

        <aside aria-label="Price summary">
          <Card className="overflow-hidden lg:sticky lg:top-4">
            <PropertyGradient gradient={detail.property.gradient} name={detail.property.name} className="h-36" />
            <div className="p-5">
              <h2 className="font-bold text-text-primary">{detail.property.name}</h2>
              <p className="text-sm text-text-secondary">{room.name}</p>
              <p className="mt-1 text-[13px] text-text-muted">
                {formatDateLong(checkIn)} → {formatDateLong(checkOut)} · {price.nights} nights
              </p>
              <Divider className="my-3" />
              <dl className="flex flex-col gap-1.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-text-secondary">{formatMoney(room.nightlyCents)} × {price.nights} nights × {roomsCount} room(s)</dt>
                  <dd>{formatMoney(price.subtotalCents + price.losDiscountCents)}</dd>
                </div>
                {price.losDiscountCents > 0 ? (
                  <div className="flex justify-between text-success">
                    <dt>{price.losLabel ?? losTierForNights(price.nights)?.label ?? "Long-stay discount"}</dt>
                    <dd>−{formatMoney(price.losDiscountCents)}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <dt className="text-text-secondary">Taxes & fees (12%)</dt>
                  <dd>{formatMoney(price.taxesCents)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-text-secondary">Service fee (2.5%)</dt>
                  <dd>{formatMoney(price.serviceFeeCents)}</dd>
                </div>
                {price.discountCents > 0 ? (
                  <div className="flex justify-between text-success">
                    <dt>TripNest Miles discount</dt>
                    <dd>−{formatMoney(price.discountCents)}</dd>
                  </div>
                ) : null}
              </dl>
              <Divider className="my-3" />
              <div className="flex justify-between text-base font-bold">
                <span>Total</span>
                <span>{formatMoney(price.totalCents)}</span>
              </div>
              <p className="mt-3 flex items-start gap-2 rounded-md bg-bg-subtle p-3 text-[13px] text-text-secondary">
                <ShieldIcon size={15} className="mt-0.5 shrink-0 text-accent" />
                <span>
                  <strong className="text-text-primary">{assessment.label}.</strong> {assessment.detail}
                </span>
              </p>
              <p className="mt-2 text-xs text-text-muted">
                {guests} guests · {roomsCount} room(s) · {room.beds} · sleeps {room.capacity}
              </p>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

export default function BookPage() {
  return (
    <Suspense fallback={<div className="py-10"><Skeleton className="h-96" /></div>}>
      <BookInner />
    </Suspense>
  );
}
