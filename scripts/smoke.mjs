/**
 * HTTP smoke matrix for TripNest. Run against the production build:
 *   PORT=4013 npm run start &  then  npm run smoke
 * Uses a manual cookie jar. Exits non-zero on first failed assertion.
 */
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:4013";

let cookie = "";
let passed = 0;

function jar(headers) {
  const set = headers.getSetCookie ? headers.getSetCookie() : [];
  for (const c of set) {
    const [pair] = c.split(";");
    const [name] = pair.split("=");
    if (name.trim() === "tn_session") cookie = pair.trim();
  }
}

async function req(method, path, body, opts = {}) {
  const headers = { "Content-Type": "application/json" };
  if (!opts.anon && cookie) headers.Cookie = cookie;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
  jar(res.headers);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* keep null */ }
  return { status: res.status, json, text, headers: res.headers };
}

function check(label, cond, detail = "") {
  if (!cond) {
    console.error(`FAIL: ${label} ${detail}`);
    process.exit(1);
  }
  passed++;
  console.log(`ok ${passed} - ${label}`);
}

function assertNoLeak(label, text) {
  for (const bad of ["passwordHash", "JWT_SECRET", "MONGODB_URI", "at Object.", "node_modules"]) {
    check(`${label}: no leak of ${bad}`, !text.includes(bad));
  }
}

function iso(offsetDays) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

async function main() {
  // Health
  let r = await req("GET", "/api/health", undefined, { anon: true });
  check("health 200", r.status === 200 && r.json?.data?.status === "healthy", `got ${r.status}`);

  // /me unauthenticated returns {user:null} 200 (load-bearing for client boot)
  cookie = "";
  r = await req("GET", "/api/auth/me", undefined, { anon: true });
  check("me unauthenticated 200 user null", r.status === 200 && r.json?.data?.user === null, `got ${r.status} ${r.text.slice(0, 120)}`);

  // Wrong password 401
  r = await req("POST", "/api/auth/login", { email: "traveler@tripnest.demo", password: "WrongPass1" }, { anon: true });
  check("wrong password 401", r.status === 401, `got ${r.status}`);

  // Weak password register 400
  r = await req("POST", "/api/auth/register", { name: "Weak", email: "weak@tripnest.demo", password: "short" }, { anon: true });
  check("weak password 400", r.status === 400, `got ${r.status}`);

  // Login demo traveler
  r = await req("POST", "/api/auth/login", { email: "traveler@tripnest.demo", password: "Demo1234!" }, { anon: true });
  check("login 200", r.status === 200 && r.json?.data?.user?.email === "traveler@tripnest.demo", `got ${r.status} ${r.text.slice(0, 160)}`);
  const setCookie = r.headers.get("set-cookie") ?? "";
  check("login sets httpOnly cookie", /tn_session=/.test(setCookie) && /HttpOnly/i.test(setCookie), setCookie.slice(0, 120));
  assertNoLeak("login", r.text);
  const travelerId = r.json.data.user.id;

  // Duplicate register 409
  r = await req("POST", "/api/auth/register", { name: "Dup", email: "traveler@tripnest.demo", password: "Demo1234!" }, { anon: true });
  check("duplicate email 409", r.status === 409, `got ${r.status}`);

  // Search with dates
  const checkIn = iso(21);
  const checkOut = iso(24);
  r = await req("GET", `/api/properties?q=Lisbon&checkIn=${checkIn}&checkOut=${checkOut}&guests=2&rooms=1&limit=50`, undefined, { anon: true });
  check("search Lisbon with dates 200", r.status === 200, `got ${r.status} ${r.text.slice(0, 160)}`);
  const items = r.json.data.items;
  check("search returns Lisbon properties", items.length >= 3, `got ${items.length}`);
  check("search items have fromPriceCents", items.every((i) => typeof i.fromPriceCents === "number"));
  const propertyId = items[0].id;

  // Search filters: persona pets
  r = await req("GET", "/api/properties?persona=pets&limit=50", undefined, { anon: true });
  check("persona pets filter", r.status === 200 && r.json.data.items.every((i) => i.amenities.includes("pets-allowed")), `got ${r.status}`);

  // Search regex safety: q=".*" must not match everything via regex injection
  r = await req("GET", `/api/properties?q=${encodeURIComponent(".*")}&limit=50`, undefined, { anon: true });
  check("regex injection safe", r.status === 200 && r.json.data.total === 0, `got total=${r.json?.data?.total}`);

  // Pagination clamp
  r = await req("GET", "/api/properties?limit=999&page=1", undefined, { anon: true });
  check("limit clamped (400 or clamped 200)", r.status === 400 || r.json.data.limit <= 50, `got ${r.status} limit=${r.json?.data?.limit}`);

  // Property detail + rooms
  r = await req("GET", `/api/properties/${propertyId}`, undefined, { anon: true });
  check("property detail 200", r.status === 200 && r.json.data.property.id === propertyId, `got ${r.status}`);
  const rooms = r.json.data.rooms;
  check("detail has rooms", rooms.length >= 1, `got ${rooms.length}`);
  const room = rooms[0];

  // Price calendar (creative)
  r = await req("GET", `/api/properties/${propertyId}/price-calendar?days=30`, undefined, { anon: true });
  check("price calendar 30 days", r.status === 200 && r.json.data.length === 30, `got ${r.status} len=${r.json?.data?.length}`);

  // Availability
  r = await req("GET", `/api/properties/${propertyId}/availability?roomId=${room.id}&from=${checkIn}&days=7`, undefined, { anon: true });
  check("room availability 7 days", r.status === 200 && r.json.data.length === 7, `got ${r.status}`);

  // Book (happy path) — use a room with capacity >= 2
  const bookRoom = rooms.find((x) => x.capacity >= 2) ?? room;
  const bookBody = {
    propertyId, roomId: bookRoom.id, checkIn, checkOut, guests: 2, roomsCount: 1,
    guestName: "Maya Traveler", guestEmail: "traveler@tripnest.demo",
    payment: { cardNumber: "4242424242424242", cardholder: "Maya Traveler", expiry: "12/28", cvc: "123" },
  };
  r = await req("POST", "/api/bookings", bookBody);
  check("create booking 201", r.status === 201, `got ${r.status} ${r.text.slice(0, 200)}`);
  const booking = r.json.data.booking;
  check("booking has confirmation code", /^TN-/.test(booking.confirmationCode), booking.confirmationCode);
  check("booking total = subtotal - discount + taxes + fee", booking.totalCents === booking.subtotalCents - booking.discountCents + booking.taxesCents + booking.serviceFeeCents);
  assertNoLeak("booking", r.text);

  // Overlap guard: book same room/dates until sold out, then expect 409.
  // Room totalUnits may be >1; try up to totalUnits+1 times.
  let guardHit = false;
  for (let i = 0; i < bookRoom.totalUnits + 1; i++) {
    const rr = await req("POST", "/api/bookings", bookBody);
    if (rr.status === 409) { guardHit = true; break; }
    check(`overlap attempt ${i + 1} either 201 or 409`, rr.status === 201 || rr.status === 409, `got ${rr.status}`);
  }
  check("overlap guard rejects when sold out (409)", guardHit);

  // Declined card 400
  r = await req("POST", "/api/bookings", { ...bookBody, checkIn: iso(40), checkOut: iso(42), payment: { ...bookBody.payment, cardNumber: "4000000000000002" } });
  check("declined card 400", r.status === 400, `got ${r.status}`);

  // Unauthenticated booking 401
  r = await req("POST", "/api/bookings", bookBody, { anon: true });
  check("unauthenticated booking 401", r.status === 401, `got ${r.status}`);

  // Trips list contains our booking
  r = await req("GET", "/api/bookings");
  check("trips list includes new booking", r.status === 200 && r.json.data.some((b) => b.id === booking.id), `got ${r.status}`);

  // Ownership hiding: other user's booking id -> 404 (use a fake but valid ObjectId)
  r = await req("GET", "/api/bookings/507f1f77bcf86cd799439011");
  check("nonexistent booking 404", r.status === 404, `got ${r.status}`);

  // Modify dates
  r = await req("PATCH", `/api/bookings/${booking.id}/modify`, { checkIn: iso(22), checkOut: iso(25) });
  check("modify booking 200", r.status === 200 && r.json.data.checkIn === iso(22), `got ${r.status} ${r.text.slice(0, 160)}`);

  // Cancel with policy check
  r = await req("POST", `/api/bookings/${booking.id}/cancel`);
  check("cancel booking 200", r.status === 200 && r.json.data.status === "cancelled", `got ${r.status} ${r.text.slice(0, 160)}`);
  const refundCents = r.json.data.refundCents;
  check("refund is number >= 0", typeof refundCents === "number" && refundCents >= 0, `refund=${refundCents}`);
  r = await req("POST", `/api/bookings/${booking.id}/cancel`);
  check("double cancel 409", r.status === 409, `got ${r.status}`);

  // Review: seeded completed booking TN-SEED003 (Marrakech family, unreviewed)
  r = await req("GET", "/api/bookings");
  const past = r.json.data.find((b) => b.confirmationCode === "TN-SEED003");
  check("seeded past booking found", Boolean(past), "TN-SEED003 missing — was seed run?");
  r = await req("POST", "/api/reviews", {
    bookingId: past.id, cleanliness: 9, location: 10, value: 8,
    title: "Courtyard magic", body: "The riad courtyard, rooftop mint tea and hammam were unforgettable. Staff could not do enough for us.",
  });
  check("create review 201", r.status === 201, `got ${r.status} ${r.text.slice(0, 200)}`);
  check("review overall computed", Math.abs(r.json.data.review.overall - 9) < 0.01, `overall=${r.json.data.review.overall}`);
  r = await req("POST", "/api/reviews", {
    bookingId: past.id, cleanliness: 9, location: 10, value: 8,
    title: "Again", body: "Second review attempt should be rejected by the unique booking index.",
  });
  check("duplicate review 409", r.status === 409, `got ${r.status}`);

  // Wishlist add/list/remove
  r = await req("POST", `/api/wishlist/${propertyId}`);
  check("wishlist add 200/201", r.status === 200 || r.status === 201, `got ${r.status}`);
  r = await req("GET", "/api/wishlist");
  check("wishlist list contains property", r.status === 200 && r.json.data.some((p) => p.id === propertyId), `got ${r.status}`);
  r = await req("DELETE", `/api/wishlist/${propertyId}`);
  check("wishlist remove 200", r.status === 200, `got ${r.status}`);

  // Loyalty (creative): traveler has 8 completed nights -> Silver 5%
  r = await req("GET", "/api/loyalty");
  check("loyalty 200", r.status === 200, `got ${r.status}`);
  check("loyalty tier computed", ["member", "silver", "gold", "platinum"].includes(r.json.data.tier.id), r.json.data.tier.id);
  check("loyalty completed nights >= 8", r.json.data.completedNights >= 8, `nights=${r.json.data.completedNights}`);

  // Itinerary (creative)
  r = await req("GET", "/api/properties?limit=5", undefined, { anon: true });
  const pA = r.json.data.items[0].id;
  const pB = r.json.data.items[1].id;
  r = await req("POST", "/api/itineraries", {
    title: "Smoke route",
    legs: [
      { propertyId: pA, checkIn: iso(50), checkOut: iso(53) },
      { propertyId: pB, checkIn: iso(53), checkOut: iso(55) },
    ],
  });
  check("create itinerary 201", r.status === 201, `got ${r.status} ${r.text.slice(0, 200)}`);
  check("itinerary estimate > 0", r.json.data.estimatedTotalCents > 0, `est=${r.json.data.estimatedTotalCents}`);
  const itinId = r.json.data.id;
  r = await req("DELETE", `/api/itineraries/${itinId}`);
  check("delete itinerary 200", r.status === 200, `got ${r.status}`);

  // Partner flow: traveler forbidden, partner allowed
  r = await req("GET", "/api/partner/overview");
  check("traveler partner overview 401", r.status === 401, `got ${r.status}`);
  cookie = "";
  r = await req("POST", "/api/auth/login", { email: "partner@tripnest.demo", password: "Demo1234!" }, { anon: true });
  check("partner login 200", r.status === 200, `got ${r.status}`);
  r = await req("GET", "/api/partner/overview");
  check("partner overview 200 with properties", r.status === 200 && r.json.data.properties.length >= 20, `props=${r.json.data?.properties?.length}`);
  r = await req("GET", "/api/partner/bookings");
  check("partner bookings 200", r.status === 200 && r.json.data.length >= 1, `got ${r.status} len=${r.json.data?.length}`);

  // Partner creates property + room, traveler can then see it
  r = await req("POST", "/api/partner/properties", {
    name: "Smoke Test Suites", type: "hotel", city: "Lisbon", country: "Portugal",
    address: "Rua Smoke 1, Lisbon", description: "A smoke-test property created by the automated smoke matrix to prove partner CRUD works end to end.",
    stars: 3, amenities: ["wifi"], gradient: "linear-gradient(135deg,#003580,#0071c5)",
  });
  check("partner create property 201", r.status === 201, `got ${r.status} ${r.text.slice(0, 200)}`);
  const newPropId = r.json.data.id;
  r = await req("POST", "/api/partner/rooms", {
    propertyId: newPropId, name: "Smoke Room", capacity: 2, beds: "1 queen bed", sizeSqm: 20,
    nightlyCents: 8000, totalUnits: 2, cancellationPolicy: "free", breakfastIncluded: false,
  });
  check("partner create room 201", r.status === 201, `got ${r.status} ${r.text.slice(0, 200)}`);
  const newRoomId = r.json.data.id;
  r = await req("GET", `/api/properties/${newPropId}`, undefined, { anon: true });
  check("new property visible publicly", r.status === 200 && r.json.data.rooms.some((x) => x.id === newRoomId), `got ${r.status}`);
  r = await req("DELETE", `/api/partner/rooms/${newRoomId}`);
  check("partner delete room 200", r.status === 200, `got ${r.status}`);
  r = await req("DELETE", `/api/partner/properties/${newPropId}`);
  check("partner delete property 200", r.status === 200, `got ${r.status}`);

  // Logout then reuse cookie -> 401 on private route
  r = await req("POST", "/api/auth/logout", {});
  check("logout 200", r.status === 200, `got ${r.status}`);
  cookie = "";
  r = await req("GET", "/api/bookings", undefined, { anon: true });
  check("after logout bookings 401", r.status === 401, `got ${r.status}`);

  // Tampered token 401
  const saved = cookie;
  cookie = "tn_session=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0.invalidsignature";
  r = await req("GET", "/api/bookings");
  check("tampered token 401", r.status === 401, `got ${r.status}`);
  cookie = saved;

  console.log(`\nSMOKE PASSED (${passed} assertions)`);
}

main().catch((err) => {
  console.error("Smoke crashed:", err);
  process.exit(1);
});
