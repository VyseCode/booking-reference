"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Footer, Header, useCurrentUser } from "@/components/Header";

export function AppShell({ children }: { children: ReactNode }) {
  const { user, setUser } = useCurrentUser();
  const pathname = usePathname();
  const isPartnerArea = pathname.startsWith("/partner");

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={user} onSignOut={() => setUser(null)} />
      {!isPartnerArea ? (
        <div className="bg-warning-bg px-4 py-1.5 text-center text-xs font-medium text-warning" role="note">
          Demo experience — payments are simulated with test cards. No real charges, ever.
        </div>
      ) : null}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4">{children}</main>
      <Footer />
    </div>
  );
}
