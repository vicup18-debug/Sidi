import { createHmac, timingSafeEqual } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";
import type { PaymentMethod } from "@sidi/shared";

/** The parts of Paystack's transaction object we use. Amounts are in kobo. */
export interface PaystackTransaction {
  reference: string;
  /** success, failed, abandoned, ongoing, pending, processing, queued, reversed */
  status: string;
  amount: number;
  currency: string;
  paid_at: string | null;
  channel: string | null;
  /** Card details for "Visa ending 4417" and Account > Saved cards. */
  authorization?: {
    authorization_code?: string;
    card_type?: string;
    last4?: string;
    exp_month?: string;
    exp_year?: string;
    bank?: string;
    channel?: string;
    reusable?: boolean;
    signature?: string;
  } | null;
}

export class PaystackError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/**
 * Which Paystack channels to offer for each option on "Review and pay".
 * Mobile money only works for Ghana and Kenya accounts, so that option shows
 * every channel the account has (card, transfer, USSD, bank). Pay with Transfer
 * must be switched on for the account by Paystack support.
 */
const CHANNELS: Record<PaymentMethod, string[] | undefined> = {
  card: ["card"],
  bank_transfer: ["bank_transfer"],
  mobile_money: undefined,
  pay_on_delivery: undefined, // never sent to Paystack: the rider collects
};

/**
 * Thin client for the Paystack API (https://paystack.com/docs/api).
 * Configured from PAYSTACK_SECRET_KEY; payments are off when it isn't set.
 */
@Injectable()
export class PaystackClient {
  private readonly logger = new Logger("Paystack");
  private readonly secretKey = process.env.PAYSTACK_SECRET_KEY?.trim() || null;
  private readonly baseUrl = (process.env.PAYSTACK_BASE_URL?.trim() || "https://api.paystack.co").replace(/\/$/, "");

  constructor() {
    if (!this.secretKey) this.logger.warn("PAYSTACK_SECRET_KEY is not set: orders are saved without payment.");
    else if (!/^sk_(test|live)_/.test(this.secretKey)) this.logger.error("PAYSTACK_SECRET_KEY should start with sk_.");
    else this.logger.log(`Payments on (${this.secretKey.startsWith("sk_live_") ? "LIVE" : "test"} mode).`);
  }

  get enabled(): boolean {
    return this.secretKey !== null;
  }

  async initialize(input: {
    email: string;
    amount: number;
    reference: string;
    callbackUrl: string;
    paymentMethod: PaymentMethod;
    metadata: Record<string, unknown>;
  }): Promise<{ authorizationUrl: string }> {
    const data = await this.request<{ authorization_url: string }>("POST", "/transaction/initialize", {
      email: input.email,
      amount: input.amount,
      currency: "NGN",
      reference: input.reference,
      callback_url: input.callbackUrl,
      channels: CHANNELS[input.paymentMethod],
      metadata: input.metadata,
    });
    return { authorizationUrl: data.authorization_url };
  }

  /** Full refund of a transaction (cancelled order). https://paystack.com/docs/api/refund/ */
  async refund(reference: string, amountKobo: number): Promise<void> {
    await this.request("POST", "/refund", { transaction: reference, amount: amountKobo });
  }

  verify(reference: string): Promise<PaystackTransaction> {
    return this.request<PaystackTransaction>("GET", `/transaction/verify/${encodeURIComponent(reference)}`);
  }

  /** Webhooks are signed with HMAC-SHA512 of the raw body, keyed with the secret key. */
  isValidSignature(rawBody: Buffer, signature: string | undefined): boolean {
    if (!this.secretKey || !signature) return false;
    const expected = createHmac("sha512", this.secretKey).update(rawBody).digest();
    const given = Buffer.from(signature, "hex");
    return given.length === expected.length && timingSafeEqual(given, expected);
  }

  private async request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    if (!this.secretKey) throw new PaystackError("Payments are not switched on.", 503);
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: { authorization: `Bearer ${this.secretKey}`, "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      this.logger.error(`${method} ${path} failed: ${error instanceof Error ? error.message : String(error)}`);
      throw new PaystackError("We couldn't reach our payment partner.", 502);
    }
    const payload = (await response.json().catch(() => null)) as {
      status?: boolean;
      message?: string;
      data?: T;
    } | null;
    if (!response.ok || !payload?.status || payload.data === undefined) {
      const message = payload?.message ?? `HTTP ${response.status}`;
      this.logger.error(`${method} ${path}: ${message}`);
      throw new PaystackError(message, response.status);
    }
    return payload.data;
  }
}
