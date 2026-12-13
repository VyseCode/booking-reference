import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  addDaysISO,
  assessCancellation,
  computePrice,
  formatMoney,
  nightsBetween,
  rangesOverlap,
  scoreLabel,
} from "../../lib/domain/pricing.ts";

describe("nightsBetween / addDaysISO", () => {
  it("counts nights", () => {
    assert.equal(nightsBetween("2026-01-01", "2026-01-04"), 3);
    assert.equal(nightsBetween("2026-01-04", "2026-01-01"), -3);
    assert.equal(nightsBetween("bad", "2026-01-01"), 0);
  });
  it("adds days across month boundaries", () => {
    assert.equal(addDaysISO("2026-01-30", 3), "2026-02-02");
    assert.equal(addDaysISO("2026-03-01", -1), "2026-02-28");
  });
});

describe("rangesOverlap (half-open)", () => {
  it("back-to-back stays do not overlap", () => {
    assert.equal(rangesOverlap("2026-01-01", "2026-01-03", "2026-01-03", "2026-01-05"), false);
  });
  it("partial overlap detected", () => {
    assert.equal(rangesOverlap("2026-01-01", "2026-01-04", "2026-01-03", "2026-01-05"), true);
    assert.equal(rangesOverlap("2026-01-03", "2026-01-05", "2026-01-01", "2026-01-04"), true);
  });
  it("contained range overlaps", () => {
    assert.equal(rangesOverlap("2026-01-01", "2026-01-10", "2026-01-03", "2026-01-04"), true);
  });
});

describe("computePrice", () => {
  it("computes subtotal, taxes, service fee in integer cents", () => {
    const p = computePrice({ nightlyCents: 10000, checkIn: "2026-01-01", checkOut: "2026-01-03" });
    assert.equal(p.nights, 2);
    assert.equal(p.subtotalCents, 20000);
    assert.equal(p.taxesCents, 2400); // 12%
    assert.equal(p.serviceFeeCents, 500); // 2.5%
    assert.equal(p.totalCents, 22900);
    assert.equal(p.discountCents, 0);
  });
  it("applies member discount before taxes", () => {
    const p = computePrice({ nightlyCents: 10000, checkIn: "2026-01-01", checkOut: "2026-01-02", memberDiscountBps: 1000 });
    assert.equal(p.discountCents, 1000);
    assert.equal(p.taxesCents, 1080); // 12% of 9000
    assert.equal(p.totalCents, 9000 + 1080 + 225);
  });
  it("zero nights yields zero price", () => {
    const p = computePrice({ nightlyCents: 10000, checkIn: "2026-01-01", checkOut: "2026-01-01" });
    assert.equal(p.totalCents, 0);
  });
});

describe("assessCancellation", () => {
  it("free policy: full refund until 2 days before check-in", () => {
    const a = assessCancellation({ policy: "free", checkIn: "2026-01-10", nowISO: "2026-01-08" });
    assert.equal(a.refundBps, 10000);
    assert.equal(a.kind, "free");
    const late = assessCancellation({ policy: "free", checkIn: "2026-01-10", nowISO: "2026-01-09" });
    assert.equal(late.refundBps, 0);
    assert.equal(late.kind, "none");
  });
  it("partial policy: 50% until 7 days before", () => {
    const a = assessCancellation({ policy: "partial", checkIn: "2026-01-10", nowISO: "2026-01-03" });
    assert.equal(a.refundBps, 5000);
    const late = assessCancellation({ policy: "partial", checkIn: "2026-01-10", nowISO: "2026-01-04" });
    assert.equal(late.refundBps, 0);
  });
  it("non-refundable always 0", () => {
    const a = assessCancellation({ policy: "none", checkIn: "2026-01-10", nowISO: "2026-01-01" });
    assert.equal(a.refundBps, 0);
    assert.equal(a.freeUntilISO, null);
  });
});

describe("formatMoney / scoreLabel", () => {
  it("formats cents", () => {
    assert.equal(formatMoney(10000), "$100");
    assert.equal(formatMoney(1050), "$10.50");
    assert.equal(formatMoney(0), "$0");
  });
  it("labels scores", () => {
    assert.equal(scoreLabel(9.5), "Wonderful");
    assert.equal(scoreLabel(8.2), "Excellent");
    assert.equal(scoreLabel(7.0), "Good");
    assert.equal(scoreLabel(6.1), "Pleasant");
    assert.equal(scoreLabel(5.0), "Reviewed");
  });
});
