"use client";

import { useEffect, useState } from "react";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import { formatMoney } from "@/lib/domain/pricing";
import type { BookingDTO } from "@/lib/domain/types";
import { Badge, Card, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { CalendarIcon } from "@/components/icons";
import { formatDateLong } from "@/lib/utils";

interface PartnerBooking extends BookingDTO {
  propertyName: string;
  roomName: string;
}

export default function PartnerBookingsPage() {
  const [bookings, setBookings] = useState<PartnerBooking[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await apiFetch<PartnerBooking[]>("/api/partner/bookings");
        if (!cancelled) setBookings(data);
      } catch (err) {
        if (!cancelled) setError(apiErrorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  if (!bookings) return <Skeleton className="h-80" />;

  return (
    <div>
      <h1 className="text-2xl font-bold text-text-primary">Bookings</h1>
      <p className="mt-1 text-sm text-text-secondary">Reservations across all your properties (simulated view).</p>
      {bookings.length === 0 ? (
        <div className="mt-4">
          <EmptyState icon={<CalendarIcon size={36} />} title="No bookings yet" message="When travelers book your properties, reservations appear here." />
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-3">
          {bookings.map((b) => (
            <Card key={b.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-text-primary">{b.propertyName}</p>
                  <p className="text-sm text-text-secondary">{b.roomName} · {b.guestName} ({b.guestEmail})</p>
                </div>
                {b.status === "confirmed" ? <Badge tone="success">Confirmed</Badge> : b.status === "cancelled" ? <Badge tone="danger">Cancelled</Badge> : <Badge tone="brand">Completed</Badge>}
              </div>
              <p className="mt-2 text-sm text-text-secondary">
                {formatDateLong(b.checkIn)} → {formatDateLong(b.checkOut)} · {b.nights} nights · {b.guests} guests · {b.roomsCount} room(s)
              </p>
              <p className="mt-1 text-sm">
                <span className="font-semibold">{formatMoney(b.totalCents)}</span>{" "}
                <span className="text-text-muted">· code {b.confirmationCode} · booked {new Date(b.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
