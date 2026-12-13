"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import type { SearchResultItem } from "@/lib/domain/property-service";
import { Button, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { HeartIcon } from "@/components/icons";
import { PropertyCard } from "@/components/PropertyCard";
import { useCurrentUser } from "@/components/Header";

export default function WishlistPage() {
  const { user, loading } = useCurrentUser();
  const [items, setItems] = useState<SearchResultItem[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await apiFetch<SearchResultItem[]>("/api/wishlist");
        if (!cancelled) setItems(data);
      } catch (err) {
        if (!cancelled) setError(apiErrorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (loading) return <div className="py-10"><Skeleton className="h-64" /></div>;

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-12">
        <EmptyState
          icon={<HeartIcon size={36} />}
          title="Sign in to see your wishlist"
          message="Save properties you love and find them here later."
          action={<Link href="/login?next=/wishlist"><Button variant="accent">Sign in</Button></Link>}
        />
      </div>
    );
  }

  return (
    <div className="py-6">
      <h1 className="text-2xl font-bold text-text-primary">Your wishlist</h1>
      <p className="mt-1 text-sm text-text-secondary">Saved properties, ready when you are.</p>
      <div className="mt-5 flex flex-col gap-4">
        {error ? (
          <ErrorState message={error} onRetry={() => window.location.reload()} />
        ) : items === null ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-48" />)
        ) : items.length === 0 ? (
          <EmptyState
            icon={<HeartIcon size={36} />}
            title="Nothing saved yet"
            message="Tap the heart on any property to keep it here."
            action={<Link href="/search"><Button variant="accent">Browse stays</Button></Link>}
          />
        ) : (
          items.map((p) => <PropertyCard key={p.id} property={p} saved signedIn />)
        )}
      </div>
    </div>
  );
}
