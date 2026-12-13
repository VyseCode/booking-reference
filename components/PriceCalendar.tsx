"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import { formatMoney } from "@/lib/domain/pricing";
import { Badge, Skeleton } from "@/components/ui";
import { CalendarIcon, TagIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

export interface PriceCalendarDay {
  date: string;
  priceCents: number | null;
  soldOut: boolean;
}

function heatClass(price: number | null, min: number, max: number): string {
  if (price === null) return "bg-bg-subtle text-text-muted";
  if (max === min) return "bg-success-bg text-success";
  const ratio = (price - min) / (max - min);
  if (ratio < 0.25) return "bg-success-bg text-success";
  if (ratio < 0.55) return "bg-heat-low text-heat-low-text";
  if (ratio < 0.8) return "bg-warning-bg text-warning";
  return "bg-danger-bg text-danger";
}

export function PriceCalendar({ propertyId, checkIn, checkOut }: { propertyId: string; checkIn?: string; checkOut?: string }) {
  const [days, setDays] = useState<PriceCalendarDay[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const from = checkIn ?? new Date().toISOString().slice(0, 10);
        const data = await apiFetch<PriceCalendarDay[]>(`/api/properties/${propertyId}/price-calendar?from=${from}&days=30`);
        if (!cancelled) setDays(data);
      } catch (err) {
        if (!cancelled) setError(apiErrorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [propertyId, checkIn]);

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!days) return <Skeleton className="h-40" />;
  if (!days.length) return <p className="text-sm text-text-muted">No rooms listed yet for this property.</p>;

  const prices = days.map((d) => d.priceCents).filter((p): p is number => p !== null);
  const min = prices.length ? Math.min(...prices) : 0;
  const max = prices.length ? Math.max(...prices) : 0;
  const cheapest = days.filter((d) => d.priceCents === min && min > 0).slice(0, 3);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="flex items-center gap-2 text-base font-bold text-text-primary">
          <CalendarIcon size={18} className="text-accent" /> 30-day price calendar
        </h3>
        <Badge tone="gold">
          <TagIcon size={12} /> Cheapest-date finder
        </Badge>
      </div>
      <p className="mt-1 text-[13px] text-text-muted">
        Cheapest nightly rate per day (weekends +15%). Green is cheapest, red is priciest. Grey means sold out.
      </p>
      {cheapest.length ? (
        <p className="mt-2 text-sm text-text-secondary">
          Best dates:{" "}
          {cheapest.map((d, i) => (
            <span key={d.date}>
              {i > 0 ? ", " : ""}
              <Link
                href={`/properties/${propertyId}?checkIn=${d.date}`}
                className="font-semibold text-accent hover:underline"
              >
                {d.date} ({formatMoney(d.priceCents ?? 0)})
              </Link>
            </span>
          ))}
        </p>
      ) : null}
      <div className="mt-3 grid grid-cols-5 gap-1.5 sm:grid-cols-10" role="list" aria-label="Daily prices for the next 30 days">
        {days.map((d) => {
          const dayNum = Number(d.date.slice(8, 10));
          const isCheapest = d.priceCents !== null && d.priceCents === min;
          return (
            <div
              key={d.date}
              role="listitem"
              title={`${d.date}: ${d.soldOut ? "Sold out" : formatMoney(d.priceCents ?? 0)}`}
              className={cn("rounded-md px-1.5 py-2 text-center", heatClass(d.priceCents, min, max), isCheapest && "ring-2 ring-success")}
            >
              <p className="text-[11px] font-semibold uppercase">{d.date.slice(5, 10)}</p>
              <p className="text-[13px] font-bold">{d.soldOut ? "—" : formatMoney(d.priceCents ?? 0)}</p>
              <p className="text-[10px] text-text-muted">{d.soldOut ? "sold out" : `day ${dayNum}`}</p>
            </div>
          );
        })}
      </div>
      {checkOut ? <p className="mt-2 text-xs text-text-muted">Your selected check-out: {checkOut}</p> : null}
    </div>
  );
}
