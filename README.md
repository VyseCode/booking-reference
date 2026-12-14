# TripNest — Booking Reference Clone

TripNest is an independent reference implementation inspired by Booking.com, built for learning. It is **not affiliated with or endorsed by Booking.com**. All brands, properties, people, prices and payments are fictional; payments are simulated with test cards and no real charge ever occurs.

A Booking.com-style stay-booking product: dark-blue header, big destination/dates/guests search box, filterable results with review-score squares, property detail with rooms and availability, a full booking flow with server-side pricing, trips management, post-stay reviews, wishlist, and a partner hub for listing properties and rooms.

## Features

### Core booking
- Auth for travelers and partners (register with role toggle, login/logout, httpOnly JWT cookie, bcryptjs hashing)
- Search by destination text, check-in/check-out dates, guests and rooms, with real per-night availability
- Filters: property type, price range, star rating, review score, amenities, free cancellation; sort by recommended/price/rating/stars; clamped pagination
- Property detail: gradient gallery, amenities, check-in/out policies, guest reviews with category averages
- Rooms with capacity, beds, size, nightly price, units, breakfast flag and cancellation policy
- Long-stay discounts: 7+ nights −10% (weekly), 28+ nights −20% (monthly), applied server-side before the member discount and taxes, shown as their own line; partners opt rooms in/out
- Group bookings: up to 30 rooms / 60 guests behind a group path with lead-booker details (required over 8 rooms); capacity validated across all rooms, same per-night availability guard
- Booking flow: guest details → simulated payment (test cards) → confirmation code; taxes (12%) and service fee (2.5%) computed server-side in integer cents; client-supplied prices rejected
- Per-night overlap/sold-out guard (409 when a room type is full for any night; back-to-back stays allowed)
- Trips: upcoming/past/cancelled sections, modify dates (availability re-checked, repriced), cancel with policy-based simulated refunds
- Reviews: post-stay only, cleanliness/location/value scores, computed overall, property averages recomputed
- Wishlist: heart toggle on cards/detail, saved-properties page
- Account settings: name, home city, bio

### Partner hub
- Dashboard with portfolio stats and recent bookings
- Property CRUD (create with gradient picker, edit, delete) and room CRUD (units, price, cancellation policy)
- Bookings view across all owned properties

### Creative enhancements
1. **30-day cheapest-date heatmap** — every property page shows a price calendar: cheapest available nightly rate per day (weekends +15%), green→red heat scale, sold-out days greyed, and the three cheapest dates linked straight into the booking widget.
2. **Multi-property itinerary builder** — chain stays across cities into one trip; legs must be chronological and non-overlapping (enforced in Zod + service); an SVG schematic route map draws the journey with per-leg nights/prices and a total estimate from cheapest rooms.
3. **TripNest Miles loyalty tiers** — Member/Silver/Gold/Platinum derived from completed-stay nights (never stored); 0/5/10/15% member discounts auto-applied at checkout with a visible progress bar and perks list.
4. **Traveling-with personas** — Couple/Family/Business/With-pets/Solo filters on home and search; pets and business hard-require matching amenities, all personas boost ranking by preferred amenities/types.
5. **Cancellation badges computed from rules** — free (full refund until 2 days before), partial (50% until 7 days before) and non-refundable rates render live badges with the exact deadline date and refund percentage on detail, checkout and trips pages; the same rules drive real refunds on cancel.

## Scalability notes

- Modular monolith: thin routes (validate → auth → service → envelope), services own business rules + authorization, repositories are the Mongoose models. No business logic in routes or components.
- Indexed queries matching real access patterns (city+score, owner feeds, booking overlap by room+dates, unique review-per-booking, unique wishlist pair); lean projections everywhere; batched hydration via `$in` + Map (≤5 queries/request).
- Stateless JWT sessions (jose, httpOnly cookie) — any instance can serve any request; per-user data never lives in server memory.
- Server-clamped pagination (`limit` 1–50, `page` clamped), escaped search regex, Zod `.strict()` at every boundary (unknown fields → 400, identity fields locked out of PATCH schemas).
- Ownership-hiding 404s (other users' bookings/itineraries look nonexistent); central `{ok, data}` / `{ok:false, error:{code,message}}` envelope; Mongoose 11000 → 409, CastError → 400.
- Event seam (`lib/events.ts#publish`) and payment adapter seam (`lib/adapters/payment.ts`) so realtime fan-out and a real PSP drop in without touching services/routes.
- For production: swap the simulated payment adapter for Stripe/Adyen, add object storage for real photos, Redis-backed rate limiting, and Atlas/sharding behind `lib/db.ts` only.

## Setup

Prerequisites: Node 20+, local MongoDB on `127.0.0.1:27017`.

```bash
npm install
cp .env.example .env.local   # then set a real JWT_SECRET (≥32 chars)
npm run seed                 # idempotent — safe to run twice
npm run dev                  # http://127.0.0.1:4013
# or production:
npm run build && npm run start
```

## Environment

| Variable | Required | Example | Purpose |
|---|---|---|---|
| `PORT` | No (default 4013) | `4013` | Assigned port for this clone |
| `MONGODB_URI` | Yes | `mongodb://127.0.0.1:27017/booking_ref` | Mongo connection string (own `_ref` database) |
| `JWT_SECRET` | Yes (≥32 chars) | `replace-with-at-least-32-random-characters` | HS256 signing secret for session cookies |

`.env.example` is committed; `.env.local` is git-ignored and never committed.

## Demo accounts

Seeded counts: 4 users · 22 properties · 66 rooms · 9 bookings · 5 reviews · 2 wishlist entries · 1 itinerary. Suites opt out of long-stay discounts, and booking TN-SEED009 is a 30-night monthly-discount stay.

| Email | Password | Role | Try first |
|---|---|---|---|
| `traveler@tripnest.demo` | `Demo1234!` | Traveler (Silver, 8 completed nights) | Open My trips, review the Marrakech stay, cancel the Copenhagen booking |
| `partner@tripnest.demo` | `Demo1234!` | Partner (owns all 22 seeded properties) | Partner hub → add a room, watch bookings |
| `guest2@tripnest.demo` | `Demo1234!` | Traveler | See seeded reviews on Lisbon/Copenhagen |
| `guest3@tripnest.demo` | `Demo1234!` | Traveler | See seeded review on Kyoto Station Grand |

Test cards (simulated): `4242 4242 4242 4242` approves · `4000 0000 0000 0002` declines · `4000 0000 0000 9995` insufficient funds. Any expiry `MM/YY` and 3–4 digit CVC.

## Checks

```bash
npm run lint && npm run typecheck && npm test && npm run build && npm run seed && npm run seed
PORT=4013 npm run start &   # then, in another shell:
npm run smoke               # 67-assertion HTTP matrix against the prod build
```

## API

| Method | Path | Auth | Summary | Errors |
|---|---|---|---|---|
| POST | `/api/auth/register` | — | Create traveler/partner, set cookie | 400 validation, 409 duplicate |
| POST | `/api/auth/login` | — | Sign in | 401 bad credentials |
| POST | `/api/auth/logout` | — | Clear cookie | — |
| GET | `/api/auth/me` | optional | `{user}` or `{user:null}` | — |
| PATCH | `/api/auth/me` | user | Update name/homeCity/bio | 400 empty/locked fields |
| GET | `/api/health` | — | DB ping | 503 DB down |
| GET | `/api/home` | optional | Featured, cities, wishlist ids | — |
| GET | `/api/cities` | — | Distinct cities | — |
| GET | `/api/properties` | optional | Search: q, city, dates, guests, rooms, types, amenities, price, stars, score, freeCancellation, persona, sort, page, limit | 400 bad query |
| GET | `/api/properties/[id]` | — | Detail: property + rooms + reviews | 404 |
| GET | `/api/properties/[id]/rooms` | — | Rooms for property | — |
| GET | `/api/properties/[id]/availability` | — | Per-day units for a room (`roomId, from, days`) | 404 room |
| GET | `/api/properties/[id]/price-calendar` | — | 30-day cheapest-rate heatmap data | — |
| GET | `/api/properties/[id]/reviews` | — | Reviews for property | — |
| POST | `/api/bookings` | user | Create booking (server pricing + overlap guard + simulated payment) | 400 capacity/dates/declined, 404, 409 sold out |
| GET | `/api/bookings` | user | My trips (enriched) | 401 |
| GET | `/api/bookings/[id]` | user | One booking (ownership-hiding) | 404 |
| POST | `/api/bookings/[id]/cancel` | user | Cancel + policy refund | 404, 409 already cancelled/completed |
| PATCH | `/api/bookings/[id]/modify` | user | Change dates, reprice | 404, 409 |
| POST | `/api/reviews` | user | Review a completed stay | 404, 409 future/duplicate |
| GET | `/api/wishlist` | user | Saved properties | 401 |
| POST/DELETE | `/api/wishlist/[propertyId]` | user | Save / unsave | 404 property |
| GET | `/api/loyalty` | user | Tier, nights, spend summary | 401 |
| GET/POST | `/api/itineraries` | user | List / create multi-stop trips | 400 overlapping legs, 404 property |
| GET/DELETE | `/api/itineraries/[id]` | user | One / delete itinerary | 404 |
| GET | `/api/partner/overview` | partner | Properties + bookings | 401 |
| GET/POST | `/api/partner/properties` | partner | My properties / create | 401 |
| PATCH/DELETE | `/api/partner/properties/[id]` | partner owner | Update / delete | 403 non-owner, 404 |
| POST | `/api/partner/rooms` | partner owner | Create room | 403, 404 |
| PATCH/DELETE | `/api/partner/rooms/[id]` | partner owner | Update / delete room | 403, 404 |
| GET | `/api/partner/bookings` | partner | Bookings across my properties | 401 |

Success envelope: `{ ok: true, data, meta? }`. Failure: `{ ok: false, error: { code, message, details? } }`.

## Simulation boundary

Real: auth/session, authorization, search/filter/sort, availability math, pricing/taxes/fees, cancellation rules and refunds arithmetic, reviews/averages, wishlist, itineraries, loyalty derivation, partner CRUD.
Simulated (behind adapters, labeled in UI): payments (`lib/adapters/payment.ts` — test cards only, refunds echo simulated ids), property photos (CSS gradients), confirmation emails (none sent; codes shown in-app), partner payouts/messaging (not included). Domain events are published to a logged no-op seam (`lib/events.ts`).

## Known limitations

- Search loads the filtered candidate set and applies price/availability in memory (bounded catalog); at 10× catalog size this should move to aggregation pipelines with the same indexes.
- No realtime: availability is checked at search/booking time; two simultaneous checkouts for the last unit can race (no transactional lock) — the per-night guard still rejects the loser with 409 on write in practice for sequential requests.
- Dates are date-granular (YYYY-MM-DD, UTC); no timezones, check-in times are display-only.
- Loyalty tiers never expire and completed status is seeded/manual (no nightly job flips confirmed → completed).
- No password reset, email verification, or account deletion; no i18n/currency switching (USD only).
- Partner analytics are gross booked value only — no occupancy charts, payouts, or messaging.
