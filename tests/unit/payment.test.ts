import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { cardBrand, SimulatedPaymentAdapter } from "../../lib/adapters/payment.ts";

const adapter = new SimulatedPaymentAdapter();
const base = { amountCents: 10000, cardholder: "Maya", expiry: "12/28", cvc: "123" };

describe("cardBrand", () => {
  it("detects brands", () => {
    assert.equal(cardBrand("4242424242424242"), "Visa");
    assert.equal(cardBrand("5555555555554444"), "Mastercard");
    assert.equal(cardBrand("378282246310005"), "Amex");
    assert.equal(cardBrand("6011111111111117"), "Card");
  });
});

describe("SimulatedPaymentAdapter.authorize", () => {
  it("approves the test Visa", async () => {
    const r = await adapter.authorize({ ...base, cardNumber: "4242 4242 4242 4242" });
    assert.equal(r.approved, true);
    assert.equal(r.brand, "Visa");
    assert.equal(r.last4, "4242");
    assert.ok(r.authorizationCode?.startsWith("AUTH-"));
  });
  it("declines 4000...0002", async () => {
    const r = await adapter.authorize({ ...base, cardNumber: "4000000000000002" });
    assert.equal(r.approved, false);
    assert.match(r.declineReason ?? "", /declined/i);
  });
  it("insufficient funds for 4000...9995", async () => {
    const r = await adapter.authorize({ ...base, cardNumber: "4000000000009995" });
    assert.equal(r.approved, false);
    assert.match(r.declineReason ?? "", /insufficient/i);
  });
  it("rejects Luhn-invalid numbers", async () => {
    const r = await adapter.authorize({ ...base, cardNumber: "4242424242424241" });
    assert.equal(r.approved, false);
  });
  it("refund echoes amount with REF id", async () => {
    const r = await adapter.refund("AUTH-ABC123", 5000);
    assert.equal(r.refundedCents, 5000);
    assert.equal(r.refundId, "REF-ABC123");
  });
});
