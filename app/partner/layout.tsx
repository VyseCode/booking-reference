"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BuildingIcon, CalendarIcon, HomeIcon, PlusIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/partner", label: "Dashboard", icon: <HomeIcon size={17} /> },
  { href: "/partner/properties/new", label: "Add property", icon: <PlusIcon size={17} /> },
  { href: "/partner/bookings", label: "Bookings", icon: <CalendarIcon size={17} /> },
];

export default function PartnerLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="flex flex-col gap-0 lg:flex-row">
      <aside className="shrink-0 border-b border-border-subtle bg-bg-panel lg:min-h-[calc(100vh-64px)] lg:w-60 lg:border-b-0 lg:border-r" aria-label="Partner navigation">
        <div className="p-4">
          <p className="flex items-center gap-2 text-base font-bold text-text-primary">
            <BuildingIcon size={20} className="text-accent" /> Partner hub
          </p>
          <p className="mt-1 text-xs text-text-muted">List properties, manage rooms, watch bookings roll in.</p>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible" aria-label="Partner">
          {NAV.map((item) => {
            const active = item.href === "/partner" ? pathname === "/partner" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-medium",
                  active ? "bg-brand text-white" : "text-text-secondary hover:bg-bg-hover hover:text-text-primary",
                )}
              >
                {item.icon} {item.label}
              </Link>
            );
          })}
        </nav>
        <p className="hidden px-4 pb-4 text-xs text-text-muted lg:block">
          Partner tools are simulated — payouts and messaging are not included.
        </p>
      </aside>
      <div className="min-w-0 flex-1 px-4 py-6 lg:px-6">{children}</div>
    </div>
  );
}
