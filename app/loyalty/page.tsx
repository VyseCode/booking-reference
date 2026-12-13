"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import { formatMoney } from "@/lib/domain/pricing";
import { LOYALTY_TIERS, loyaltyProgress, type LoyaltyTier } from "@/lib/domain/loyalty";
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { AwardIcon, CheckIcon } from "@/components/icons";
import { useCurrentUser } from "@/components/Header";
import { cn } from "@/lib/utils";

interface LoyaltyResponse {
  user: { name: string; email: string } | null;
  completedNights: number;
  upcomingNights: number;
  lifetimeSpendCents: number;
  tier: LoyaltyTier;
}

export default function LoyaltyPage() {
  const { user, loading } = useCurrentUser();
  const [data, setData] = useState<LoyaltyResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const d = await apiFetch<LoyaltyResponse>("/api/loyalty");
        if (!cancelled) setData(d);
      } catch (err) {
        if (!cancelled) setError(apiErrorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (loading) return <div className="py-10"><Skeleton className="h-80" /></div>;

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-12">
        <EmptyState
          icon={<AwardIcon size={36} />}
          title="TripNest Miles"
          message="Sign in to see your tier, progress and member prices. Completed nights move you up the ladder."
          action={<Link href="/login?next=/loyalty"><Button variant="accent">Sign in</Button></Link>}
        />
      </div>
    );
  }

  if (error) return <div className="py-10"><ErrorState message={error} onRetry={() => window.location.reload()} /></div>;
  if (!data) return <div className="py-10"><Skeleton className="h-80" /></div>;

  const progress = loyaltyProgress(data.completedNights);

  return (
    <div className="py-6">
      <div className="rounded-lg bg-brand-dark p-6 text-white">
        <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-white/70">
          <AwardIcon size={16} /> TripNest Miles
        </p>
        <h1 className="mt-2 text-2xl font-bold">Hello, {data.user?.name.split(" ")[0]} — you are {data.tier.name}</h1>
        <p className="mt-1 text-sm text-white/80">
          {data.completedNights} completed nights · {data.upcomingNights} upcoming nights · {formatMoney(data.lifetimeSpendCents)} lifetime spend (simulated)
        </p>
        <div className="mt-4 max-w-xl">
          <div className="h-3 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-valuenow={progress.progressBps} aria-valuemin={0} aria-valuemax={10000} aria-label="Progress to next tier">
            <div className="h-full rounded-full bg-search-accent transition-all" style={{ width: `${Math.max(2, progress.progressBps / 100)}%` }} />
          </div>
          <p className="mt-2 text-sm text-white/85">
            {progress.next
              ? `${progress.nightsToNext} more completed night${progress.nightsToNext === 1 ? "" : "s"} to reach ${progress.next.name} (${progress.next.discountBps / 100}% off member prices).`
              : "You have reached the top tier. Enjoy Platinum perks on every booking."}
          </p>
        </div>
        {data.tier.discountBps > 0 ? (
          <p className="mt-3">
            <Badge tone="gold">Member price active: {data.tier.discountBps / 100}% off applied at checkout</Badge>
          </p>
        ) : null}
      </div>

      <h2 className="mt-8 text-xl font-bold text-text-primary">Tiers & perks</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {LOYALTY_TIERS.map((tier) => {
          const isCurrent = tier.id === data.tier.id;
          return (
            <Card key={tier.id} className={cn("p-5", isCurrent && "border-2 border-gold")}>
              <div className="flex items-center justify-between">
                <p className="text-lg font-bold text-text-primary">{tier.name}</p>
                {isCurrent ? <Badge tone="gold">You</Badge> : null}
              </div>
              <p className="mt-1 text-sm text-text-secondary">
                {tier.minNights}+ completed nights · {tier.discountBps / 100}% off
              </p>
              <ul className="mt-3 flex flex-col gap-1.5">
                {tier.perks.map((perk) => (
                  <li key={perk} className="flex items-start gap-1.5 text-[13px] text-text-secondary">
                    <CheckIcon size={13} className="mt-0.5 shrink-0 text-success" /> {perk}
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>

      <Card className="mt-6 p-5">
        <h3 className="font-bold text-text-primary">How it works</h3>
        <p className="mt-2 text-sm leading-relaxed text-text-secondary">
          Your tier is computed from completed stays only — cancelled bookings do not count. The discount is applied automatically
          when you book while signed in, and the exact amount is shown in your price breakdown. Tiers never expire in this demo.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/search"><Button variant="accent" size="sm">Book a stay to earn nights</Button></Link>
          <Link href="/trips"><Button variant="secondary" size="sm">View my trips</Button></Link>
        </div>
      </Card>
    </div>
  );
}
