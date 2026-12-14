"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import { assessCancellation, formatMoney, todayISO } from "@/lib/domain/pricing";
import type { BookingDTO } from "@/lib/domain/types";
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, Modal, ScoreBadge, Skeleton, Toast } from "@/components/ui";
import { CalendarIcon, CheckIcon, PlaneIcon, ShieldIcon } from "@/components/icons";
import { PropertyGradient } from "@/components/PropertyCard";
import { formatDateLong } from "@/lib/utils";
import { useCurrentUser } from "@/components/Header";

interface EnrichedBooking extends BookingDTO {
  propertyName: string;
  propertyCity: string;
  propertyGradient: string;
  roomName: string;
  cancellationPolicy: "free" | "partial" | "none";
  reviewScore: number;
  checkInTime?: string;
  checkOutTime?: string;
  houseRules?: string[];
  arrivalInstructions?: string;
  quietHours?: string;
}

function statusBadge(status: string) {
  if (status === "confirmed") return <Badge tone="success">Confirmed</Badge>;
  if (status === "cancelled") return <Badge tone="danger">Cancelled</Badge>;
  return <Badge tone="brand">Completed</Badge>;
}

export default function TripsPage() {
  const { user, loading: userLoading } = useCurrentUser();
  const [bookings, setBookings] = useState<EnrichedBooking[] | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [busyId, setBusyId] = useState("");
  const [modifyTarget, setModifyTarget] = useState<EnrichedBooking | null>(null);
  const [newCheckIn, setNewCheckIn] = useState("");
  const [newCheckOut, setNewCheckOut] = useState("");
  const [modifyError, setModifyError] = useState("");
  const [reviewTarget, setReviewTarget] = useState<EnrichedBooking | null>(null);
  const [reviewForm, setReviewForm] = useState({ cleanliness: 9, location: 9, value: 9, title: "", body: "" });
  const [reviewError, setReviewError] = useState("");

  async function load() {
    try {
      const list = await apiFetch<EnrichedBooking[]>("/api/bookings");
      setBookings(list);
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(timer);
  }, [user]);

  async function cancel(booking: EnrichedBooking) {
    if (!window.confirm(`Cancel booking ${booking.confirmationCode}? The refund follows the room's cancellation policy.`)) return;
    setBusyId(booking.id);
    try {
      const updated = await apiFetch<BookingDTO & { refundCents: number }>(`/api/bookings/${booking.id}/cancel`, { method: "POST" });
      setToast(
        updated.refundCents > 0
          ? `Cancelled. Simulated refund of ${formatMoney(updated.refundCents)} issued.`
          : "Cancelled. No refund applies under this rate's policy.",
      );
      await load();
    } catch (err) {
      setToast(apiErrorMessage(err));
    } finally {
      setBusyId("");
    }
  }

  async function submitModify() {
    if (!modifyTarget) return;
    setModifyError("");
    try {
      await apiFetch(`/api/bookings/${modifyTarget.id}/modify`, {
        method: "PATCH",
        body: JSON.stringify({ checkIn: newCheckIn || undefined, checkOut: newCheckOut || undefined }),
      });
      setToast("Booking dates updated. Price recalculated server-side.");
      setModifyTarget(null);
      await load();
    } catch (err) {
      setModifyError(apiErrorMessage(err));
    }
  }

  async function submitReview() {
    if (!reviewTarget) return;
    setReviewError("");
    try {
      await apiFetch("/api/reviews", {
        method: "POST",
        body: JSON.stringify({ bookingId: reviewTarget.id, ...reviewForm }),
      });
      setToast("Thanks! Your review is live on the property page.");
      setReviewTarget(null);
      await load();
    } catch (err) {
      setReviewError(apiErrorMessage(err));
    }
  }

  if (userLoading) return <div className="py-10"><Skeleton className="h-64" /></div>;

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-12">
        <EmptyState
          icon={<PlaneIcon size={36} />}
          title="Sign in to see your trips"
          message="Your bookings, cancellations and reviews live here."
          action={
            <Link href="/login?next=/trips">
              <Button variant="accent">Sign in</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const today = todayISO();
  const upcoming = (bookings ?? []).filter((b) => b.status === "confirmed" && b.checkOut >= today);
  const past = (bookings ?? []).filter((b) => b.status === "completed" || (b.status === "confirmed" && b.checkOut < today));
  const cancelled = (bookings ?? []).filter((b) => b.status === "cancelled");

  function BookingCard({ booking }: { booking: EnrichedBooking }) {
    const assessment = assessCancellation({ policy: booking.cancellationPolicy, checkIn: booking.checkIn });
    const canReview = booking.status === "completed" || booking.checkOut <= today;
    return (
      <Card className="overflow-hidden">
        <div className="flex flex-col sm:flex-row">
          <PropertyGradient gradient={booking.propertyGradient} name={booking.propertyName} className="h-36 w-full shrink-0 sm:h-auto sm:w-52" />
          <div className="min-w-0 flex-1 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link href={`/properties/${booking.propertyId}`} className="text-base font-bold text-brand hover:underline">
                {booking.propertyName}
              </Link>
              {statusBadge(booking.status)}
            </div>
            <p className="text-sm text-text-secondary">
              {booking.propertyCity} · {booking.roomName}
            </p>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-text-secondary">
              <span className="inline-flex items-center gap-1.5"><CalendarIcon size={14} /> {formatDateLong(booking.checkIn)} → {formatDateLong(booking.checkOut)}</span>
              <span>{booking.nights} nights · {booking.guests} guests · {booking.roomsCount} room(s)</span>
              <span className="font-semibold text-text-primary">{formatMoney(booking.totalCents)}</span>
            </div>
            <p className="mt-1 text-[13px] text-text-muted">
              Confirmation <span className="font-semibold text-text-primary">{booking.confirmationCode}</span> · {booking.paymentBrand} •••• {booking.paymentLast4}
              {booking.memberDiscountBps > 0 ? ` · Miles discount ${booking.memberDiscountBps / 100}% applied` : ""}
            </p>
            {booking.status === "confirmed" ? (
              <p className="mt-2 flex items-start gap-1.5 text-[13px] text-text-secondary">
                <ShieldIcon size={14} className="mt-0.5 shrink-0 text-accent" />
                <span><strong>{assessment.label}.</strong> {assessment.detail}</span>
              </p>
            ) : null}
            {booking.status === "cancelled" ? (
              <p className="mt-2 text-[13px] text-text-secondary">
                Refund issued (simulated): <strong>{formatMoney(booking.refundCents)}</strong>
              </p>
            ) : null}
            {booking.status !== "cancelled" ? (
              <div className="mt-3 rounded-md bg-bg-subtle p-3 text-[13px] text-text-secondary">
                <p className="font-semibold text-text-primary">
                  Arrival · check-in from {booking.checkInTime ?? "15:00"} · check-out until {booking.checkOutTime ?? "11:00"}
                  {booking.quietHours ? ` · quiet hours ${booking.quietHours}` : ""}
                </p>
                {booking.arrivalInstructions ? <p className="mt-1 leading-relaxed">{booking.arrivalInstructions}</p> : null}
                {booking.houseRules && booking.houseRules.length ? (
                  <p className="mt-1">
                    <span className="font-semibold text-text-primary">House rules:</span> {booking.houseRules.join(" · ")}
                  </p>
                ) : null}
              </div>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {booking.status === "confirmed" ? (
                <>
                  <Button variant="secondary" size="sm" onClick={() => { setModifyTarget(booking); setNewCheckIn(booking.checkIn); setNewCheckOut(booking.checkOut); setModifyError(""); }}>
                    Modify dates
                  </Button>
                  <Button variant="danger" size="sm" loading={busyId === booking.id} onClick={() => cancel(booking)}>
                    Cancel booking
                  </Button>
                </>
              ) : null}
              {canReview && booking.status !== "cancelled" ? (
                <Button variant="accent" size="sm" onClick={() => { setReviewTarget(booking); setReviewError(""); setReviewForm({ cleanliness: 9, location: 9, value: 9, title: "", body: "" }); }}>
                  Write a review
                </Button>
              ) : null}
              <Link href={`/properties/${booking.propertyId}`}>
                <Button variant="ghost" size="sm">View property</Button>
              </Link>
            </div>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="py-6">
      <h1 className="text-2xl font-bold text-text-primary">My trips</h1>
      <p className="mt-1 text-sm text-text-secondary">Manage bookings, modify dates, cancel with policy-based refunds, and review past stays.</p>

      {error ? (
        <div className="mt-4"><ErrorState message={error} onRetry={load} /></div>
      ) : bookings === null ? (
        <div className="mt-4 flex flex-col gap-3"><Skeleton className="h-44" /><Skeleton className="h-44" /></div>
      ) : bookings.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={<PlaneIcon size={36} />}
            title="No trips yet"
            message="When you book a stay it will appear here with your confirmation code."
            action={<Link href="/search"><Button variant="accent">Find a stay</Button></Link>}
          />
        </div>
      ) : (
        <div className="mt-5 flex flex-col gap-8">
          {upcoming.length ? (
            <section aria-label="Upcoming trips">
              <h2 className="text-lg font-bold">Upcoming</h2>
              <div className="mt-3 flex flex-col gap-3">{upcoming.map((b) => <BookingCard key={b.id} booking={b} />)}</div>
            </section>
          ) : null}
          {past.length ? (
            <section aria-label="Past trips">
              <h2 className="text-lg font-bold">Past stays</h2>
              <div className="mt-3 flex flex-col gap-3">{past.map((b) => <BookingCard key={b.id} booking={b} />)}</div>
            </section>
          ) : null}
          {cancelled.length ? (
            <section aria-label="Cancelled bookings">
              <h2 className="text-lg font-bold">Cancelled</h2>
              <div className="mt-3 flex flex-col gap-3">{cancelled.map((b) => <BookingCard key={b.id} booking={b} />)}</div>
            </section>
          ) : null}
        </div>
      )}

      <Modal open={Boolean(modifyTarget)} onClose={() => setModifyTarget(null)} title="Modify booking dates">
        {modifyTarget ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-text-secondary">
              {modifyTarget.propertyName} · {modifyTarget.confirmationCode}. Availability is re-checked and the price is recalculated on the server.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="New check-in" htmlFor="mod-checkin">
                <Input id="mod-checkin" type="date" value={newCheckIn} min={today} onChange={(e) => setNewCheckIn(e.target.value)} />
              </Field>
              <Field label="New check-out" htmlFor="mod-checkout">
                <Input id="mod-checkout" type="date" value={newCheckOut} min={newCheckIn || today} onChange={(e) => setNewCheckOut(e.target.value)} />
              </Field>
            </div>
            {modifyError ? <p role="alert" className="text-sm font-medium text-danger">{modifyError}</p> : null}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setModifyTarget(null)}>Cancel</Button>
              <Button variant="accent" onClick={submitModify}>Save dates</Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal open={Boolean(reviewTarget)} onClose={() => setReviewTarget(null)} title="Review your stay" wide>
        {reviewTarget ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-text-secondary">
              {reviewTarget.propertyName} · {formatDateLong(reviewTarget.checkIn)} → {formatDateLong(reviewTarget.checkOut)}
            </p>
            <div className="grid gap-4 sm:grid-cols-3">
              {(
                [
                  ["cleanliness", "Cleanliness"],
                  ["location", "Location"],
                  ["value", "Value for money"],
                ] as const
              ).map(([key, label]) => (
                <Field key={key} label={`${label} (1–10)`} htmlFor={`rev-${key}`}>
                  <Input
                    id={`rev-${key}`}
                    type="number"
                    min={1}
                    max={10}
                    value={reviewForm[key]}
                    onChange={(e) => setReviewForm((f) => ({ ...f, [key]: Number(e.target.value) }))}
                  />
                </Field>
              ))}
            </div>
            <div className="flex items-center gap-2 text-sm text-text-secondary">
              <CheckIcon size={15} className="text-success" />
              Overall score: <ScoreBadge score={(reviewForm.cleanliness + reviewForm.location + reviewForm.value) / 3} size="sm" />
            </div>
            <Field label="Headline" htmlFor="rev-title" required>
              <Input id="rev-title" value={reviewForm.title} onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))} placeholder="Sum up your stay" />
            </Field>
            <Field label="Your review" htmlFor="rev-body" required>
              <Input id="rev-body" value={reviewForm.body} onChange={(e) => setReviewForm((f) => ({ ...f, body: e.target.value }))} placeholder="What was great? Anything to flag?" />
            </Field>
            {reviewError ? <p role="alert" className="text-sm font-medium text-danger">{reviewError}</p> : null}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setReviewTarget(null)}>Cancel</Button>
              <Button variant="accent" onClick={submitReview}>Post review</Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {toast ? <Toast message={toast} /> : null}
    </div>
  );
}
