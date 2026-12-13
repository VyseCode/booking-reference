"use client";

import Link from "next/link";
import { useState } from "react";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import type { UserDTO } from "@/lib/domain/types";
import { Avatar, Button, Card, Divider, EmptyState, Field, Input, Skeleton, Textarea, Toast } from "@/components/ui";
import { UserIcon } from "@/components/icons";
import { useCurrentUser } from "@/components/Header";

export default function AccountPage() {
  const { user, loading, setUser } = useCurrentUser();
  const [name, setName] = useState<string | null>(null);
  const [homeCity, setHomeCity] = useState<string | null>(null);
  const [bio, setBio] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // Form fields initialize from the loaded user on first render with a user
  // (null = untouched, fall back to the server values). Avoids setState-in-effect.
  const nameValue = name ?? user?.name ?? "";
  const homeCityValue = homeCity ?? user?.homeCity ?? "";
  const bioValue = bio ?? user?.bio ?? "";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const updated = await apiFetch<UserDTO>("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ name: nameValue.trim(), homeCity: homeCityValue.trim(), bio: bioValue.trim() }),
      });
      setUser(updated);
      setToast("Profile saved.");
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="py-10"><Skeleton className="h-80" /></div>;

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-12">
        <EmptyState
          icon={<UserIcon size={36} />}
          title="Sign in to manage your account"
          message="Your profile, trips and Miles are tied to your account."
          action={<Link href="/login?next=/account"><Button variant="accent">Sign in</Button></Link>}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl py-8">
      <h1 className="text-2xl font-bold text-text-primary">Account settings</h1>
      <Card className="mt-5 p-6">
        <div className="flex items-center gap-4">
          <Avatar name={user.name} size={56} />
          <div>
            <p className="text-lg font-bold">{user.name}</p>
            <p className="text-sm text-text-secondary">{user.email}</p>
            <p className="text-sm capitalize text-text-muted">{user.role} account · member since {new Date(user.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" })}</p>
          </div>
        </div>
        <Divider className="my-5" />
        <form onSubmit={save} className="flex flex-col gap-4" noValidate>
          <Field label="Full name" htmlFor="acc-name" required>
            <Input id="acc-name" value={nameValue} onChange={(e) => setName(e.target.value)} required />
          </Field>
          <Field label="Home city" htmlFor="acc-city" hint="Shown on your reviews.">
            <Input id="acc-city" value={homeCityValue} onChange={(e) => setHomeCity(e.target.value)} placeholder="e.g. Lisbon" />
          </Field>
          <Field label="Bio" htmlFor="acc-bio">
            <Textarea id="acc-bio" value={bioValue} onChange={(e) => setBio(e.target.value)} placeholder="A line about how you travel…" />
          </Field>
          {error ? <p role="alert" className="text-sm font-medium text-danger">{error}</p> : null}
          <div>
            <Button type="submit" variant="accent" loading={busy}>Save changes</Button>
          </div>
        </form>
      </Card>

      <Card className="mt-4 p-6">
        <h2 className="text-base font-bold">Quick links</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/trips"><Button variant="secondary" size="sm">My trips</Button></Link>
          <Link href="/wishlist"><Button variant="secondary" size="sm">Wishlist</Button></Link>
          <Link href="/loyalty"><Button variant="secondary" size="sm">TripNest Miles</Button></Link>
          <Link href="/itinerary"><Button variant="secondary" size="sm">Trip planner</Button></Link>
        </div>
      </Card>
      {toast ? <Toast message={toast} /> : null}
    </div>
  );
}
