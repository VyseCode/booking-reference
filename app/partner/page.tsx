"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import { formatMoney } from "@/lib/domain/pricing";
import type { BookingDTO, PropertyDTO } from "@/lib/domain/types";
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { BuildingIcon, CalendarIcon, EyeIcon, PlusIcon } from "@/components/icons";
import { PropertyGradient } from "@/components/PropertyCard";
import { Stars } from "@/components/ui";
import { useCurrentUser } from "@/components/Header";

interface PartnerOverview {
  properties: PropertyDTO[];
  bookings: BookingDTO[];
}

export default function PartnerDashboardPage() {
  const { user, loading } = useCurrentUser();
  const [data, setData] = useState<PartnerOverview | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const d = await apiFetch<PartnerOverview>("/api/partner/overview");
        if (!cancelled) setData(d);
      } catch (err) {
        if (!cancelled) setError(apiErrorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (loading) return <Skeleton className="h-80" />;

  if (!user) {
    return (
      <EmptyState
        icon={<BuildingIcon size={36} />}
        title="Partner sign-in required"
        message="Sign in with a partner account to manage properties."
        action={<Link href="/login?next=/partner"><Button variant="accent">Sign in</Button></Link>}
      />
    );
  }

  if (user.role !== "partner") {
    return (
      <EmptyState
        icon={<BuildingIcon size={36} />}
        title="You are signed in as a traveler"
        message="The partner hub needs a partner account. Create one from the register page."
        action={<Link href="/register?role=partner"><Button variant="accent">Create partner account</Button></Link>}
      />
    );
  }

  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  if (!data) return <Skeleton className="h-80" />;

  const activeBookings = data.bookings.filter((b) => b.status === "confirmed");
  const revenueCents = data.bookings.filter((b) => b.status !== "cancelled").reduce((s, b) => s + b.totalCents, 0);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Dashboard</h1>
          <p className="text-sm text-text-secondary">Welcome back, {user.name.split(" ")[0]}. Here is your portfolio at a glance.</p>
        </div>
        <Link href="/partner/properties/new">
          <Button variant="accent"><PlusIcon size={16} /> Add property</Button>
        </Link>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">Properties</p>
          <p className="mt-1 text-2xl font-bold">{data.properties.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">Upcoming bookings</p>
          <p className="mt-1 text-2xl font-bold">{activeBookings.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">Gross booked value</p>
          <p className="mt-1 text-2xl font-bold">{formatMoney(revenueCents)}</p>
          <p className="text-xs text-text-muted">Simulated — no payouts in this demo.</p>
        </Card>
      </div>

      <h2 className="mt-7 text-lg font-bold text-text-primary">Your properties</h2>
      {data.properties.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            icon={<BuildingIcon size={36} />}
            title="No properties yet"
            message="List your first property and add rooms to start receiving bookings."
            action={<Link href="/partner/properties/new"><Button variant="accent">Add a property</Button></Link>}
          />
        </div>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {data.properties.map((p) => (
            <Card key={p.id} className="overflow-hidden">
              <PropertyGradient gradient={p.gradient} name={p.name} className="h-32" />
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-text-primary">{p.name}</p>
                  <Stars count={p.stars} size={12} />
                </div>
                <p className="text-sm text-text-secondary">{p.city}, {p.country} · {p.type}</p>
                <p className="mt-1 text-[13px] text-text-muted">
                  {p.reviewCount > 0 ? `${p.reviewScore.toFixed(1)} from ${p.reviewCount} reviews` : "No reviews yet"}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={`/partner/properties/${p.id}`}>
                    <Button variant="secondary" size="sm"><CalendarIcon size={14} /> Manage rooms</Button>
                  </Link>
                  <Link href={`/properties/${p.id}`}>
                    <Button variant="ghost" size="sm"><EyeIcon size={14} /> View listing</Button>
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="mt-7 flex items-center justify-between">
        <h2 className="text-lg font-bold text-text-primary">Recent bookings</h2>
        <Link href="/partner/bookings" className="text-sm font-semibold text-accent hover:underline">View all</Link>
      </div>
      {data.bookings.length === 0 ? (
        <p className="mt-2 text-sm text-text-muted">No bookings yet. Share your listing link to get the first reservation.</p>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          {data.bookings.slice(0, 5).map((b) => (
            <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-bg-panel px-4 py-3 shadow-card">
              <div>
                <p className="text-sm font-semibold">{b.guestName} <span className="font-normal text-text-muted">· {b.confirmationCode}</span></p>
                <p className="text-[13px] text-text-muted">{b.checkIn} → {b.checkOut} · {b.guests} guests · {formatMoney(b.totalCents)}</p>
              </div>
              {b.status === "confirmed" ? <Badge tone="success">Confirmed</Badge> : b.status === "cancelled" ? <Badge tone="danger">Cancelled</Badge> : <Badge tone="brand">Completed</Badge>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
