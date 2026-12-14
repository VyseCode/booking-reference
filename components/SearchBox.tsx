"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui";
import { CalendarIcon, MapPinIcon, MinusIcon, PlusIcon, SearchIcon, UsersIcon } from "@/components/icons";
import { addDaysISO, todayISO } from "@/lib/domain/pricing";
import { cn } from "@/lib/utils";

export interface SearchBoxValues {
  q: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  rooms: number;
}

export function defaultSearchValues(): SearchBoxValues {
  const today = todayISO();
  return { q: "", checkIn: addDaysISO(today, 7), checkOut: addDaysISO(today, 9), guests: 2, rooms: 1 };
}

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-sm text-text-primary">{label}</span>
      <span className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-accent text-accent disabled:border-border-subtle disabled:text-text-muted"
        >
          <MinusIcon size={14} />
        </button>
        <span className="w-6 text-center text-sm font-semibold" aria-live="polite">{value}</span>
        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-accent text-accent disabled:border-border-subtle disabled:text-text-muted"
        >
          <PlusIcon size={14} />
        </button>
      </span>
    </div>
  );
}

export function SearchBox({
  initial,
  compact,
  onSearch,
}: {
  initial?: Partial<SearchBoxValues>;
  compact?: boolean;
  onSearch?: (v: SearchBoxValues) => void;
}) {
  const router = useRouter();
  const defaults = useMemo(() => defaultSearchValues(), []);
  const [q, setQ] = useState(initial?.q ?? "");
  const [checkIn, setCheckIn] = useState(initial?.checkIn ?? defaults.checkIn);
  const [checkOut, setCheckOut] = useState(initial?.checkOut ?? defaults.checkOut);
  const [guests, setGuests] = useState(initial?.guests ?? 2);
  const [rooms, setRooms] = useState(initial?.rooms ?? 1);
  const [guestsOpen, setGuestsOpen] = useState(false);
  const [error, setError] = useState("");

  const today = todayISO();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (checkOut <= checkIn) {
      setError("Check-out must be after check-in.");
      return;
    }
    if (checkIn < today) {
      setError("Check-in cannot be in the past.");
      return;
    }
    setError("");
    const values: SearchBoxValues = { q: q.trim(), checkIn, checkOut, guests, rooms };
    if (onSearch) {
      onSearch(values);
      return;
    }
    const params = new URLSearchParams();
    if (values.q) params.set("q", values.q);
    params.set("checkIn", values.checkIn);
    params.set("checkOut", values.checkOut);
    params.set("guests", String(values.guests));
    params.set("rooms", String(values.rooms));
    router.push(`/search?${params.toString()}`);
  }

  return (
    <form onSubmit={submit} className="w-full" role="search" aria-label="Search stays">
      <div className={cn("flex flex-col gap-2 rounded-lg bg-search-accent p-2 shadow-card lg:flex-row lg:items-stretch", compact && "lg:flex-row")}>
        <label className="flex flex-1 items-center gap-2 rounded-md bg-white px-3 py-2.5">
          <MapPinIcon size={20} className="shrink-0 text-text-muted" />
          <span className="sr-only">Destination</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Where are you going?"
            className="w-full bg-transparent text-[15px] text-text-primary outline-none placeholder:text-text-muted"
            aria-label="Destination"
          />
        </label>

        <div className="flex flex-1 gap-2">
          <label className="flex flex-1 items-center gap-2 rounded-md bg-white px-3 py-2.5">
            <CalendarIcon size={20} className="shrink-0 text-text-muted" />
            <span className="sr-only">Check-in date</span>
            <input
              type="date"
              value={checkIn}
              min={today}
              onChange={(e) => {
                setCheckIn(e.target.value);
                if (e.target.value && checkOut <= e.target.value) setCheckOut(addDaysISO(e.target.value, 1));
              }}
              className="w-full bg-transparent text-[15px] text-text-primary outline-none"
              aria-label="Check-in date"
            />
          </label>
          <label className="flex flex-1 items-center gap-2 rounded-md bg-white px-3 py-2.5">
            <CalendarIcon size={20} className="shrink-0 text-text-muted" />
            <span className="sr-only">Check-out date</span>
            <input
              type="date"
              value={checkOut}
              min={checkIn ? addDaysISO(checkIn, 1) : today}
              onChange={(e) => setCheckOut(e.target.value)}
              className="w-full bg-transparent text-[15px] text-text-primary outline-none"
              aria-label="Check-out date"
            />
          </label>
        </div>

        <div className="relative flex-1">
          <button
            type="button"
            onClick={() => setGuestsOpen((v) => !v)}
            aria-expanded={guestsOpen}
            aria-haspopup="dialog"
            className="flex w-full items-center gap-2 rounded-md bg-white px-3 py-2.5 text-left"
          >
            <UsersIcon size={20} className="shrink-0 text-text-muted" />
            <span className="text-[15px] text-text-primary">
              {guests} adult{guests === 1 ? "" : "s"} · {rooms} room{rooms === 1 ? "" : "s"}
            </span>
          </button>
          {guestsOpen ? (
            <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 rounded-lg border border-border-subtle bg-white p-4 shadow-pop" role="dialog" aria-label="Guests and rooms">
              <Stepper label="Adults" value={guests} min={1} max={60} onChange={setGuests} />
              <Stepper label="Rooms" value={rooms} min={1} max={30} onChange={setRooms} />
              <Button type="button" variant="secondary" size="sm" className="mt-2 w-full" onClick={() => setGuestsOpen(false)}>
                Done
              </Button>
            </div>
          ) : null}
        </div>

        <Button type="submit" variant="accent" size="lg" className="shrink-0 px-6">
          <SearchIcon size={18} /> Search
        </Button>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}
