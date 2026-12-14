import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createBookingSchema,
  createItinerarySchema,
  createPropertySchema,
  createReviewSchema,
  escapeRegex,
  loginSchema,
  passwordSchema,
  registerSchema,
  searchQuerySchema,
  timeHHMM,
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

describe("timeHHMM (issue #6 arrival policies)", () => {
  it("accepts valid 24-hour HH:MM times", () => {
    for (const t of ["00:00", "09:05", "15:00", "23:59"]) {
      assert.equal(timeHHMM.safeParse(t).success, true, t);
    }
  });
  it("rejects malformed times", () => {
    for (const t of ["24:00", "15:60", "3pm", "15", "15:0", "15:00:00", "", "ab:cd"]) {
      assert.equal(timeHHMM.safeParse(t).success, false, t);
    }
  });
});

describe("createPropertySchema arrival policies (issue #6)", () => {
  const base = {
    name: "Harbor Lights Hotel", type: "hotel", city: "Lisbon", country: "Portugal",
    address: "Rua das Flores 12, Baixa",
    description: "A bright harbor-view hotel two streets from the tram lines with a rooftop terrace.",
    stars: 4, amenities: ["wifi"],
  };
  it("defaults check-in/out times and empty rules/instructions", () => {
    const r = createPropertySchema.parse(base);
    assert.equal(r.checkInTime, "15:00");
    assert.equal(r.checkOutTime, "11:00");
    assert.deepEqual(r.houseRules, []);
    assert.equal(r.arrivalInstructions, "");
    assert.equal(r.quietHours, "");
  });
  it("accepts explicit policies", () => {
    const r = createPropertySchema.parse({
      ...base, checkInTime: "16:00", checkOutTime: "10:00",
      houseRules: ["No smoking indoors"], arrivalInstructions: "Lockbox by the door.",
      quietHours: "22:00–07:00",
    });
    assert.equal(r.checkInTime, "16:00");
    assert.deepEqual(r.houseRules, ["No smoking indoors"]);
  });
  it("rejects invalid times and oversized rules", () => {
    assert.equal(createPropertySchema.safeParse({ ...base, checkInTime: "25:00" }).success, false);
    assert.equal(createPropertySchema.safeParse({ ...base, checkOutTime: "noon" }).success, false);
    assert.equal(createPropertySchema.safeParse({ ...base, houseRules: Array(13).fill("rule") }).success, false);
    assert.equal(createPropertySchema.safeParse({ ...base, houseRules: ["x".repeat(121)] }).success, false);
  });
});

describe("escapeRegex", () => {
  it("escapes regex metacharacters", () => {
    assert.equal(escapeRegex("a.*b"), "a\\.\\*b");
    assert.equal(escapeRegex("Lisbon"), "Lisbon");
  });
});
