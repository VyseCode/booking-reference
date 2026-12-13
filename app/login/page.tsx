"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import type { UserDTO } from "@/lib/domain/types";
import { Button, Card, Field, Input, Skeleton } from "@/components/ui";
import { LogoMark } from "@/components/icons";

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await apiFetch<{ user: UserDTO }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });
      router.push(data.user.role === "partner" && next === "/" ? "/partner" : next);
      router.refresh();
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
        <h1 className="mt-3 text-xl font-bold text-text-primary">Sign in</h1>
        <p className="mt-1 text-sm text-text-secondary">Access your trips, wishlist and Miles.</p>
      </div>
      <Card className="p-6">
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field label="Email address" htmlFor="email" required>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required />
          </Field>
          <Field label="Password" htmlFor="password" required>
            <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </Field>
          {error ? (
            <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm font-medium text-danger">{error}</p>
          ) : null}
          <Button type="submit" variant="accent" size="lg" loading={busy} className="w-full">
            Sign in
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-text-secondary">
          New to TripNest?{" "}
          <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-semibold text-accent hover:underline">
            Create an account
          </Link>
        </p>
        <div className="mt-5 rounded-md bg-bg-subtle p-3 text-[13px] text-text-secondary">
          <p className="font-semibold text-text-primary">Demo accounts</p>
          <p className="mt-1">Traveler: <code>traveler@tripnest.demo</code> / <code>Demo1234!</code></p>
          <p>Partner: <code>partner@tripnest.demo</code> / <code>Demo1234!</code></p>
        </div>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md py-12"><Skeleton className="h-80" /></div>}>
      <LoginInner />
    </Suspense>
  );
}
