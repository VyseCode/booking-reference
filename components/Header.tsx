"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import type { UserDTO } from "@/lib/domain/types";
import { Avatar, Button } from "@/components/ui";
import { AwardIcon, BuildingIcon, ChevronDownIcon, HeartIcon, HomeIcon, LogoMark, PlaneIcon, RouteIcon, UserIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

export function useCurrentUser() {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await apiFetch<{ user: UserDTO | null }>("/api/auth/me");
        if (!cancelled) setUser(data.user);
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return { user, loading, setUser };
}

export function Header({ user, onSignOut }: { user: UserDTO | null; onSignOut?: () => void }) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  async function signOut() {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      /* cookie may already be gone */
    }
    setMenuOpen(false);
    onSignOut?.();
    router.push("/");
    router.refresh();
  }

  return (
    <header className="bg-brand text-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex items-center gap-2 text-xl font-bold tracking-tight" aria-label="TripNest home">
          <LogoMark size={26} />
          TripNest
          <span className="hidden rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide sm:inline">Demo</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          <Link href="/" className="rounded-md px-3 py-2 text-sm font-medium hover:bg-white/10">Stays</Link>
          <Link href="/itinerary" className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium hover:bg-white/10">
            <RouteIcon size={16} /> Trip planner
          </Link>
          <Link href="/loyalty" className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium hover:bg-white/10">
            <AwardIcon size={16} /> TripNest Miles
          </Link>
          {user?.role === "partner" ? (
            <Link href="/partner" className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium hover:bg-white/10">
              <BuildingIcon size={16} /> Partner hub
            </Link>
          ) : (
            <Link href="/register?role=partner" className="rounded-md px-3 py-2 text-sm font-medium hover:bg-white/10">
              List your property
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Link href="/wishlist" className="hidden h-9 w-9 items-center justify-center rounded-full hover:bg-white/10 sm:inline-flex" aria-label="Wishlist">
                <HeartIcon size={19} />
              </Link>
              <Link href="/trips" className="hidden h-9 w-9 items-center justify-center rounded-full hover:bg-white/10 sm:inline-flex" aria-label="My trips">
                <PlaneIcon size={19} />
              </Link>
              <div className="relative" ref={menuRef}>
                <button
                  className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 hover:bg-white/10"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((v) => !v)}
                >
                  <Avatar name={user.name} size={32} />
                  <span className="hidden max-w-[120px] truncate text-sm font-medium sm:block">{user.name.split(" ")[0]}</span>
                  <ChevronDownIcon size={16} />
                </button>
                {menuOpen ? (
                  <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-56 overflow-hidden rounded-lg bg-white text-text-primary shadow-pop" role="menu">
                    <div className="border-b border-border-subtle px-4 py-3">
                      <p className="truncate text-sm font-semibold">{user.name}</p>
                      <p className="truncate text-xs text-text-muted">{user.email}</p>
                      <p className="mt-1 text-xs capitalize text-text-secondary">{user.role} account</p>
                    </div>
                    <Link href="/trips" className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-bg-hover" role="menuitem" onClick={() => setMenuOpen(false)}>
                      <PlaneIcon size={16} /> My trips
                    </Link>
                    <Link href="/wishlist" className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-bg-hover" role="menuitem" onClick={() => setMenuOpen(false)}>
                      <HeartIcon size={16} /> Wishlist
                    </Link>
                    <Link href="/itinerary" className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-bg-hover" role="menuitem" onClick={() => setMenuOpen(false)}>
                      <RouteIcon size={16} /> Trip planner
                    </Link>
                    <Link href="/loyalty" className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-bg-hover" role="menuitem" onClick={() => setMenuOpen(false)}>
                      <AwardIcon size={16} /> TripNest Miles
                    </Link>
                    {user.role === "partner" ? (
                      <Link href="/partner" className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-bg-hover" role="menuitem" onClick={() => setMenuOpen(false)}>
                        <BuildingIcon size={16} /> Partner hub
                      </Link>
                    ) : null}
                    <Link href="/account" className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-bg-hover" role="menuitem" onClick={() => setMenuOpen(false)}>
                      <UserIcon size={16} /> Account settings
                    </Link>
                    <button className="flex w-full items-center gap-2.5 border-t border-border-subtle px-4 py-2.5 text-left text-sm text-danger hover:bg-danger-bg" role="menuitem" onClick={signOut}>
                      Sign out
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <Link href="/register?role=partner" className="hidden rounded-md px-3 py-2 text-sm font-medium hover:bg-white/10 lg:block">
                List your property
              </Link>
              <Link href="/register">
                <Button variant="secondary" size="sm" className="border-white bg-white text-brand hover:bg-bg-subtle">
                  Register
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="secondary" size="sm" className="border-white bg-white text-brand hover:bg-bg-subtle">
                  Sign in
                </Button>
              </Link>
            </>
          )}
        </div>
      </div>
      <nav className={cn("flex gap-1 overflow-x-auto px-4 pb-3 md:hidden")} aria-label="Mobile">
        <Link href="/" className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/40 px-3 py-1.5 text-[13px] font-medium">
          <HomeIcon size={14} /> Stays
        </Link>
        <Link href="/trips" className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/40 px-3 py-1.5 text-[13px] font-medium">
          <PlaneIcon size={14} /> Trips
        </Link>
        <Link href="/wishlist" className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/40 px-3 py-1.5 text-[13px] font-medium">
          <HeartIcon size={14} /> Wishlist
        </Link>
        <Link href="/itinerary" className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/40 px-3 py-1.5 text-[13px] font-medium">
          <RouteIcon size={14} /> Planner
        </Link>
        <Link href="/loyalty" className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/40 px-3 py-1.5 text-[13px] font-medium">
          <AwardIcon size={14} /> Miles
        </Link>
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-16 bg-brand-dark text-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="flex items-center gap-2 text-lg font-bold">
            <LogoMark size={22} /> TripNest
          </p>
          <p className="mt-2 text-sm text-white/70">
            A fictional travel-booking reference experience. Inspired by modern booking sites; not affiliated with any real brand.
          </p>
        </div>
        <nav aria-label="Explore">
          <p className="mb-2 text-sm font-semibold">Explore</p>
          <ul className="space-y-1.5 text-sm text-white/80">
            <li><Link className="hover:underline" href="/search">Search stays</Link></li>
            <li><Link className="hover:underline" href="/itinerary">Trip planner</Link></li>
            <li><Link className="hover:underline" href="/loyalty">TripNest Miles</Link></li>
            <li><Link className="hover:underline" href="/wishlist">Wishlist</Link></li>
          </ul>
        </nav>
        <nav aria-label="Your trips">
          <p className="mb-2 text-sm font-semibold">Your trips</p>
          <ul className="space-y-1.5 text-sm text-white/80">
            <li><Link className="hover:underline" href="/trips">My trips</Link></li>
            <li><Link className="hover:underline" href="/account">Account settings</Link></li>
            <li><Link className="hover:underline" href="/register?role=partner">List your property</Link></li>
          </ul>
        </nav>
        <div>
          <p className="mb-2 text-sm font-semibold">Good to know</p>
          <ul className="space-y-1.5 text-sm text-white/80">
            <li>Payments are simulated — use test cards.</li>
            <li>All properties, people and prices are fictional.</li>
            <li>Demo accounts are listed in the README.</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/15 py-4 text-center text-xs text-white/60">
        TripNest is an independent reference implementation for learning. Not affiliated with or endorsed by Booking.com.
      </div>
    </footer>
  );
}
