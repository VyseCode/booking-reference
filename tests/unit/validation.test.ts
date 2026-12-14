import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createBookingSchema,
  createItinerarySchema,
  createReviewSchema,
  escapeRegex,
  loginSchema,
  passwordSchema,
  registerSchema,
  searchQuerySchema,
  updateProfileSchema,
} from "../../lib/domain/validation";

const OID = "507f1f77bcf86cd799439011";

describe("passwordSchema", () => {
  it("accepts strong passwords", () => {
    assert.equal(passwordSchema.safeParse("Demo1234!").success, true);
  });
  it("rejects short, letter-only, digit-only", () => {
    assert.equal(passwordSchema.safeParse("Ab1").success, false);
    assert.equal(passwordSchema.safeParse("abcdefgh").success, false);
    assert.equal(passwordSchema.safeParse("12345678").success, false);
  });
});

describe("registerSchema", () => {
  it("normalizes email to lowercase and trims name", () => {
    const r = registerSchema.parse({ name: "  Maya  ", email: "MAYA@Example.COM", password: "Demo1234!" });
    assert.equal(r.email, "maya@example.com");
    assert.equal(r.name, "Maya");
    assert.equal(r.role, "traveler");
  });
  it("rejects unknown fields (strict)", () => {
    assert.equal(registerSchema.safeParse({ name: "Maya", email: "m@e.com", password: "Demo1234!", admin: true }).success, false);
  });
  it("rejects bad email", () => {
    assert.equal(registerSchema.safeParse({ name: "Maya", email: "nope", password: "Demo1234!" }).success, false);
  });
});

describe("loginSchema", () => {
  it("accepts valid login", () => {
    assert.equal(loginSchema.safeParse({ email: "a@b.com", password: "x" }).success, true);
  });
  it("rejects missing password", () => {
    assert.equal(loginSchema.safeParse({ email: "a@b.com" }).success, false);
  });
});

describe("searchQuerySchema", () => {
  it("applies defaults", () => {
    const r = searchQuerySchema.parse({});
    assert.equal(r.guests, 2);
    assert.equal(r.rooms, 1);
    assert.equal(r.sort, "recommended");
    assert.equal(r.page, 1);
    assert.equal(r.limit, 20);
  });
  it("coerces numeric strings", () => {
    const r = searchQuerySchema.parse({ guests: "4", page: "2" });
    assert.equal(r.guests, 4);
    assert.equal(r.page, 2);
  });
  it("rejects checkout before checkin", () => {
    assert.equal(searchQuerySchema.safeParse({ checkIn: "2026-01-05", checkOut: "2026-01-05" }).success, false);
  });
  it("rejects out-of-range guests", () => {
    assert.equal(searchQuerySchema.safeParse({ guests: "99" }).success, false);
  });
  it("rejects unknown sort", () => {
    assert.equal(searchQuerySchema.safeParse({ sort: "cheapest-ever" }).success, false);
  });
});

describe("createBookingSchema", () => {
  const base = {
    propertyId: OID, roomId: OID, checkIn: "2026-02-01", checkOut: "2026-02-03",
    guests: 2, guestName: "Maya Traveler", guestEmail: "maya@example.com",
    payment: { cardNumber: "4242424242424242", cardholder: "Maya", expiry: "12/28", cvc: "123" },
  };
  it("accepts valid booking", () => {
    assert.equal(createBookingSchema.safeParse(base).success, true);
  });
  it("rejects checkout <= checkin", () => {
    assert.equal(createBookingSchema.safeParse({ ...base, checkOut: "2026-02-01" }).success, false);
  });
  it("rejects bad expiry format", () => {
    assert.equal(createBookingSchema.safeParse({ ...base, payment: { ...base.payment, expiry: "2028-12" } }).success, false);
  });
  it("rejects client-supplied price fields (strict)", () => {
    assert.equal(createBookingSchema.safeParse({ ...base, totalCents: 1 }).success, false);
  });
  it("group bookings: >8 rooms require lead name+email (issue #7)", () => {
    const group = { ...base, roomsCount: 12, guests: 24, isGroupBooking: true, groupLeadName: "Maya Traveler", groupLeadEmail: "maya@example.com" };
    assert.equal(createBookingSchema.safeParse(group).success, true);
    assert.equal(createBookingSchema.safeParse({ ...group, groupLeadName: undefined }).success, false);
    assert.equal(createBookingSchema.safeParse({ ...group, groupLeadEmail: undefined }).success, false);
    assert.equal(createBookingSchema.safeParse({ ...group, isGroupBooking: false }).success, false);
    // 8 rooms without group fields still fine; 31 rooms always rejected.
    assert.equal(createBookingSchema.safeParse({ ...base, roomsCount: 8 }).success, true);
    assert.equal(createBookingSchema.safeParse({ ...group, roomsCount: 31 }).success, false);
    assert.equal(createBookingSchema.safeParse({ ...group, guests: 61 }).success, false);
  });
});

describe("createReviewSchema", () => {
  it("accepts valid review, rejects score 11", () => {
    const ok = { bookingId: OID, cleanliness: 9, location: 9, value: 9, title: "Great", body: "Loved every minute of it." };
    assert.equal(createReviewSchema.safeParse(ok).success, true);
    assert.equal(createReviewSchema.safeParse({ ...ok, cleanliness: 11 }).success, false);
    assert.equal(createReviewSchema.safeParse({ ...ok, body: "short" }).success, false);
  });
});

describe("createItinerarySchema", () => {
  it("accepts chronological non-overlapping legs", () => {
    const ok = { title: "Trip", legs: [
      { propertyId: OID, checkIn: "2026-02-01", checkOut: "2026-02-03" },
      { propertyId: OID, checkIn: "2026-02-03", checkOut: "2026-02-05" },
    ] };
    assert.equal(createItinerarySchema.safeParse(ok).success, true);
  });
  it("rejects overlapping legs", () => {
    const bad = { title: "Trip", legs: [
      { propertyId: OID, checkIn: "2026-02-01", checkOut: "2026-02-04" },
      { propertyId: OID, checkIn: "2026-02-03", checkOut: "2026-02-05" },
    ] };
    assert.equal(createItinerarySchema.safeParse(bad).success, false);
  });
});

describe("updateProfileSchema", () => {
  it("rejects empty patch and identity fields", () => {
    assert.equal(updateProfileSchema.safeParse({}).success, false);
    assert.equal(updateProfileSchema.safeParse({ role: "partner" }).success, false);
    assert.equal(updateProfileSchema.safeParse({ name: "New Name" }).success, true);
  });
});

describe("escapeRegex", () => {
  it("escapes regex metacharacters", () => {
    assert.equal(escapeRegex("a.*b"), "a\\.\\*b");
    assert.equal(escapeRegex("Lisbon"), "Lisbon");
  });
});
