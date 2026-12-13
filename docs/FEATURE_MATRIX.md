# TripNest — Feature Matrix

Brand: **TripNest** (fictional). Inspired by Booking.com web; not affiliated.
Tiers: 0 core loop · 1 product completeness · 2 depth · 3 polish. Creative rows marked ★.

| # | Feature | Actor | Workflow steps | Data / API | UI surface | Edge cases | Tier |
|---|---|---|---|---|---|---|---|
| 1 | Register traveler | Guest | Form → validate → hash → session cookie | POST /api/auth/register | /register | Duplicate email 409; weak password 400; strict unknown fields 400 | 0 |
| 2 | Register partner | Guest | Role toggle → partner account | POST /api/auth/register (role=partner) | /register | Same as #1 | 0 |
| 3 | Login / logout | User | Credentials → JWT httpOnly cookie; logout clears | POST /api/auth/login, /logout | /login, header menu | Wrong password 401; tampered token 401 | 0 |
| 4 | Session boot check | Visitor | GET /me returns {user:null} 200 when signed out | GET /api/auth/me | Header/AppShell | Never 401 on /me | 0 |
| 5 | Home featured + cities | Visitor | Aggregate cities, top-rated properties | GET /api/home | / | Empty DB → empty states, no crash | 0 |
| 6 | Search by destination/dates/guests | Visitor | SearchBox → query params → results | GET /api/properties | /, /search | Checkout ≤ checkin 400; past checkin rejected at booking | 0 |
| 7 | Search filters | Visitor | Type, price, stars, score, amenities, free cancellation | GET /api/properties | /search sidebar | Combined filters; clear-all | 1 |
| 8 | Search sort + pagination | Visitor | Sort select; prev/next; server clamps page/limit | GET /api/properties | /search | limit>50 clamped/400; page beyond last clamped | 1 |
| 9 | Property detail | Visitor | Gallery gradients, amenities, policies, reviews | GET /api/properties/[id] | /properties/[id] | Unknown id 404 | 0 |
| 10 | Room selection + availability | Visitor | Pick room, dates, guests, rooms; capacity check | GET .../rooms, .../availability | /properties/[id] | Room too small warning; sold-out nights | 0 |
| 11 | Booking flow | Traveler | Room+dates → guest details → simulated payment → confirmation code | POST /api/bookings | /book | Declined card 400; capacity 400; past dates 400 | 0 |
| 12 | Price breakdown server-side | Traveler | Nightly × nights × rooms, 12% taxes, 2.5% fee, member discount | computePrice (pricing.ts) | /book, /trips | Integer cents only; client prices ignored | 0 |
| 13 | Overlap / sold-out guard | System | Per-night occupancy vs totalUnits; 409 when full | booking-service assertCapacity | /book error | Back-to-back stays allowed (half-open) | 0 |
| 14 | Trips list | Traveler | Upcoming / past / cancelled sections | GET /api/bookings | /trips | Empty state CTA | 0 |
| 15 | Cancel booking | Traveler | Policy computed from room rule → refund via adapter | POST /api/bookings/[id]/cancel | /trips | Double-cancel 409; completed 409; ownership 404 | 0 |
| 16 | Modify booking dates | Traveler | New dates → availability re-check → reprice | PATCH /api/bookings/[id]/modify | /trips modal | Sold-out new dates 409 | 1 |
| 17 | Reviews post-stay | Traveler | Completed/past booking → category scores → overall avg | POST /api/reviews | /trips modal, property page | Future stay 409; duplicate review 409 | 1 |
| 18 | Review averages on property | Visitor | Recompute score/count after each review | recomputeReviewStats | Property cards/detail | Zero reviews → "New" badge | 1 |
| 19 | Wishlist save/remove | Traveler | Heart toggle; list saved properties | POST/DELETE /api/wishlist/[id], GET /api/wishlist | Cards, /wishlist | Signed-out → login redirect; idempotent add | 1 |
| 20 | Account settings | User | Edit name/homeCity/bio | PATCH /api/auth/me | /account | Empty patch 400; identity fields locked | 1 |
| 21 | Partner dashboard | Partner | Portfolio stats, property grid, recent bookings | GET /api/partner/overview | /partner | Traveler role 401 | 0 |
| 22 | Partner property CRUD | Partner | Create/edit/delete own properties | /api/partner/properties[/[id]] | /partner, /partner/properties/new | Non-owner 403; traveler 401 | 0 |
| 23 | Partner room CRUD | Partner | Create/edit/delete rooms with units/policy | /api/partner/rooms[/[id]] | /partner/properties/[id] | Non-owner property 403 | 0 |
| 24 | Partner bookings view | Partner | All bookings across own properties | GET /api/partner/bookings | /partner/bookings | Empty state | 1 |
| 25 | Health check | Ops | DB ping | GET /api/health | — | 503 when DB down | 1 |
| 26 | Cities list | Visitor | Distinct cities | GET /api/cities | SearchBox datalist (via home) | — | 2 |
| 27 | ★ 30-day price calendar heatmap | Visitor | Cheapest available nightly rate per day; weekends +15%; best dates linked | GET /api/properties/[id]/price-calendar | Property detail | Sold-out days grey; no rooms empty state | 2 |
| 28 | ★ Multi-property itinerary builder | Traveler | Legs across cities, chronological non-overlap enforced, SVG schematic route, total estimate | /api/itineraries | /itinerary | Overlapping legs 400; unknown property 404; delete | 2 |
| 29 | ★ Loyalty tiers (TripNest Miles) | Traveler | Tier from completed nights; 0/5/10/15% member prices auto-applied | GET /api/loyalty, booking-service | /loyalty, /book | Cancelled nights don't count; progress bar | 2 |
| 30 | ★ Traveling-with personas | Visitor | Couple/family/business/pets/solo filters + ranking boosts | travelers.ts, search persona param | Home, /search | Pets/business hard-require amenities | 2 |
| 31 | ★ Cancellation badges computed from rules | Visitor/Traveler | free/partial/none → label + refund % + deadline date, never stored | assessCancellation | Detail, /book, /trips | Window-closed flips to non-refundable | 2 |
| 32 | Simulated payments | Traveler | Test cards approve/decline/insufficient; Luhn check; refunds | lib/adapters/payment.ts | /book | Labeled simulated everywhere | 0 |
| 33 | Error envelope + leakage safety | System | {ok:false,error:{code,message}}; no hashes/secrets in bodies | lib/errors.ts | All APIs | 11000→409, CastError→400 | 1 |
| 34 | Ownership-hiding 404s | Traveler | Other user's booking/itinerary → 404 not 403 | Services | APIs | Existence never leaks | 1 |
| 35 | Idempotent seed | Ops | seedKey upserts; seed twice = no-op; DB-name guard | scripts/seed.ts | CLI | Refuses non-booking_ref DB | 1 |
| 36 | Loading/empty/error states | Visitor | Skeletons mirror geometry; empty CTAs; retry | components/ui | All pages | — | 3 |
| 37 | Keyboard/a11y basics | Visitor | Labels, aria on menus/modals, focus rings, Escape closes | components/ui, Header | All pages | Icon buttons labeled | 3 |
| 38 | Responsive layout | Visitor | Mobile nav pills, stacking cards, sticky sidebars ≥lg | Tailwind breakpoints | All pages | 375px no horizontal scroll | 3 |
| 39 | Demo-mode honesty banner | Visitor | "Payments simulated" strip + test-card hints | AppShell, /book | All pages | — | 3 |
| 40 | Event seam | System | publish() domain events (logged no-op, realtime-ready) | lib/events.ts | — | — | 3 |
| 41 | Unit tests (pure) | Dev | Pricing, validation, loyalty, personas, payments | tests/unit/*.test.ts | CI gate | node:test, no DB | 1 |
| 42 | HTTP smoke matrix | Dev | Auth, search, book, overlap, cancel, review, wishlist, partner CRUD | scripts/smoke.mjs | Gate | Cookie jar; exits non-zero on failure | 1 |
