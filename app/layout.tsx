import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "TripNest — Book stays, plan trips",
  description:
    "TripNest is a fictional booking reference experience: search stays, compare rooms, book with simulated payments, plan multi-stop trips and earn TripNest Miles.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
