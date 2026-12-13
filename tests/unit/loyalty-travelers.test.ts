import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loyaltyProgress, nextTier, tierForNights } from "../../lib/domain/loyalty.ts";
import { personaBoost, personaById, PERSONAS } from "../../lib/domain/travelers.ts";

describe("loyalty tiers", () => {
  it("member at 0 nights, no discount", () => {
    const t = tierForNights(0);
    assert.equal(t.id, "member");
    assert.equal(t.discountBps, 0);
  });
  it("silver at 5, gold at 15, platinum at 30", () => {
    assert.equal(tierForNights(5).id, "silver");
    assert.equal(tierForNights(5).discountBps, 500);
    assert.equal(tierForNights(14).id, "silver");
    assert.equal(tierForNights(15).id, "gold");
    assert.equal(tierForNights(15).discountBps, 1000);
    assert.equal(tierForNights(30).id, "platinum");
    assert.equal(tierForNights(30).discountBps, 1500);
    assert.equal(tierForNights(999).id, "platinum");
  });
  it("nextTier and progress", () => {
    assert.equal(nextTier(0)?.id, "silver");
    assert.equal(nextTier(30), null);
    const p = loyaltyProgress(10);
    assert.equal(p.tier.id, "silver");
    assert.equal(p.next?.id, "gold");
    assert.equal(p.nightsToNext, 5);
    assert.equal(p.progressBps, 5000);
    const top = loyaltyProgress(45);
    assert.equal(top.next, null);
    assert.equal(top.progressBps, 10000);
  });
});

describe("traveler personas", () => {
  it("looks up personas and returns null for unknown", () => {
    assert.equal(personaById("family")?.label, "Family");
    assert.equal(personaById("nope"), null);
    assert.equal(PERSONAS.length, 5);
  });
  it("pets persona requires pets-allowed", () => {
    assert.deepEqual(personaById("pets")?.requiredAmenities, ["pets-allowed"]);
  });
  it("business persona requires wifi", () => {
    assert.deepEqual(personaById("business")?.requiredAmenities, ["wifi"]);
  });
  it("boost: +2 per preferred amenity, +3 preferred type", () => {
    const couple = personaById("couple")!;
    assert.equal(personaBoost(couple, ["spa", "breakfast"], "boutique"), 7);
    assert.equal(personaBoost(couple, [], "hostel"), 0);
    const family = personaById("family")!;
    assert.equal(personaBoost(family, ["kitchen", "pool", "parking"], "villa"), 9);
  });
});
