/**
 * Simulated payment adapter (simulation boundary).
 * Real logic (amounts, refunds) stays in services; this adapter only
 * "authorizes" a card. Test cards:
 *  - 4242 4242 4242 4242 → approved
 *  - 4000 0000 0000 0002 → declined
 *  - 4000 0000 0000 9995 → insufficient funds
 *  - anything else (valid Luhn) → approved
 */
export interface PaymentRequest {
  amountCents: number;
  cardNumber: string;
  cardholder: string;
  expiry: string;
  cvc: string;
}

export interface PaymentResult {
  approved: boolean;
  authorizationCode: string | null;
  declineReason: string | null;
  brand: string;
  last4: string;
}

export interface PaymentAdapter {
  authorize(req: PaymentRequest): Promise<PaymentResult>;
  refund(authorizationCode: string, amountCents: number): Promise<{ refundedCents: number; refundId: string }>;
}

function luhnValid(digits: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (alt) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function cardBrand(digits: string): string {
  if (digits.startsWith("4")) return "Visa";
  if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return "Mastercard";
  if (/^3[47]/.test(digits)) return "Amex";
  return "Card";
}

export class SimulatedPaymentAdapter implements PaymentAdapter {
  async authorize(req: PaymentRequest): Promise<PaymentResult> {
    const digits = req.cardNumber.replace(/\D/g, "");
    const last4 = digits.slice(-4);
    const brand = cardBrand(digits);
    if (!luhnValid(digits)) {
      return { approved: false, authorizationCode: null, declineReason: "Card number failed validation", brand, last4 };
    }
    if (digits === "4000000000000002") {
      return { approved: false, authorizationCode: null, declineReason: "Card declined by issuer", brand, last4 };
    }
    if (digits === "4000000000009995") {
      return { approved: false, authorizationCode: null, declineReason: "Insufficient funds", brand, last4 };
    }
    const auth = `AUTH-${Math.abs(hashCode(digits + req.amountCents)).toString(36).toUpperCase().padStart(8, "0")}`;
    return { approved: true, authorizationCode: auth, declineReason: null, brand, last4 };
  }

  async refund(authorizationCode: string, amountCents: number): Promise<{ refundedCents: number; refundId: string }> {
    return {
      refundedCents: amountCents,
      refundId: `REF-${authorizationCode.replace(/^AUTH-/, "")}`,
    };
  }
}

function hashCode(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h;
}

export const paymentAdapter: PaymentAdapter = new SimulatedPaymentAdapter();
