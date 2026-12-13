"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import type { UserDTO } from "@/lib/domain/types";
import { Button, Card, Field, Input, Skeleton } from "@/components/ui";
import { BuildingIcon, LogoMark, PlaneIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

function RegisterInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/";
  const [role, setRole] = useState<"traveler" | "partner">(searchParams.get("role") === "partner" ? "partner" : "traveler");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await apiFetch<{ user: UserDTO }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), email: email.trim().toLowerCase(), password, role }),
      });
      router.push(role === "partner" ? "/partner" : next);
      router.refresh();
      void data;
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-12">
      <div className="mb-6 text-center">
        <p className="flex items-center justify-center gap-2 text-2xl font-bold text-brand">
          <LogoMark size={28} /> TripNest
        </p>
        <h1 className="mt-3 text-xl font-bold text-text-primary">Create your account</h1>
        <p className="mt-1 text-sm text-text-secondary">Book stays, save favorites and earn Miles.</p>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Account type">
        <button
          type="button"
          role="radio"
          aria-checked={role === "traveler"}
          onClick={() => setRole("traveler")}
          className={cn(
            "flex items-center justify-center gap-2 rounded-lg border-2 px-3 py-3 text-sm font-semibold",
            role === "traveler" ? "border-accent bg-bg-subtle text-brand" : "border-border-subtle bg-white text-text-secondary hover:border-border-strong",
          )}
        >
          <PlaneIcon size={18} /> I travel
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={role === "partner"}
          onClick={() => setRole("partner")}
          className={cn(
            "flex items-center justify-center gap-2 rounded-lg border-2 px-3 py-3 text-sm font-semibold",
            role === "partner" ? "border-accent bg-bg-subtle text-brand" : "border-border-subtle bg-white text-text-secondary hover:border-border-strong",
          )}
        >
          <BuildingIcon size={18} /> I list properties
        </button>
      </div>

      <Card className="p-6">
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field label="Full name" htmlFor="name" required>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
          </Field>
          <Field label="Email address" htmlFor="email" required>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required />
          </Field>
          <Field label="Password" htmlFor="password" required hint="At least 8 characters with a letter and a number.">
            <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
          </Field>
          {error ? (
            <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm font-medium text-danger">{error}</p>
          ) : null}
          <Button type="submit" variant="accent" size="lg" loading={busy} className="w-full">
            {role === "partner" ? "Create partner account" : "Create account"}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-text-secondary">
          Already have an account?{" "}
          <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-accent hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md py-12"><Skeleton className="h-96" /></div>}>
      <RegisterInner />
    </Suspense>
  );
}
