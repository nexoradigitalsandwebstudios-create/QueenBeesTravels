// Looking up what a returning customer still owes.
//
// POST, never GET, and that is not a style choice: a GET would put her
// phone number in the url, and from there into the browser history, the
// server access log and whatever sits in front of the site in
// production. There is deliberately no GET form of this route at all.
//
// It is the only read of booking data on a public route in this
// codebase, so it is written to give away as little as possible:
//
//   - the response carries the five fields in BalanceBookingView and
//     nothing else. No name, no email, no traveller names, no special
//     requests, no phone echoed back, no ids.
//   - an unknown reference and a wrong phone return the SAME sentence
//     with the SAME status, so the page cannot be used to discover
//     which references exist.
//   - it is rate limited per address and per reference.
//   - there is no listing, no search and no partial match anywhere.

import { NextResponse } from "next/server";
import { z } from "zod";

import { normaliseBookingReference } from "@/lib/booking-reference";
import {
  BALANCE_NOT_FOUND_MESSAGE,
  findBookingForBalance,
} from "@/lib/balance-lookup";
import { buildPaymentRequest } from "@/lib/upi-payee";
import {
  BALANCE_LOOKUP_LIMIT,
  checkClaimRateLimit,
  recordClaimAttempt,
  sweepOldClaimAttempts,
} from "@/lib/claim-rate-limit";

const lookupSchema = z.object({
  bookingRef: z.string().trim().min(3).max(32),
  phone: z.string().trim().min(6).max(24),
});

// Behind a proxy the socket address is the proxy, so the forwarded
// header is the only thing that identifies the caller. Spoofable, which
// is why the reference is limited as well.
//
// The prefix matters. It keeps this budget separate from the claim
// route's, so looking a booking up does not eat the five attempts she
// needs to type her UTR.
export function balanceLookupKeys(request: Request, bookingRef: string): string[] {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const first = forwarded.split(",")[0]?.trim();
  return [
    `balance:ip:${first || "unknown"}`,
    `balance:ref:${normaliseBookingReference(bookingRef)}`,
  ];
}

export async function POST(request: Request) {
  try {
    const parsed = lookupSchema.safeParse(await request.json());

    if (!parsed.success) {
      // The same sentence as a failed lookup, deliberately. Telling
      // somebody their reference is the wrong SHAPE is already telling
      // them something about the shape of a real one.
      return NextResponse.json(
        { error: BALANCE_NOT_FOUND_MESSAGE },
        { status: 404 },
      );
    }

    const { bookingRef, phone } = parsed.data;

    const keys = balanceLookupKeys(request, bookingRef);
    const verdict = await checkClaimRateLimit(keys, BALANCE_LOOKUP_LIMIT);
    if (!verdict.allowed) {
      return NextResponse.json(
        {
          error: `Too many attempts. Please wait ${verdict.retryAfterMinutes} minutes, or message us on WhatsApp with your reference.`,
        },
        { status: 429 },
      );
    }
    // Recorded BEFORE the lookup, so a wrong guess counts. Counting
    // only the successful ones would leave guessing free.
    await recordClaimAttempt(keys);
    void sweepOldClaimAttempts().catch(() => {});

    const result = await findBookingForBalance({ bookingRef, phone });

    if (result.kind === "not_found") {
      // Nothing about WHICH half was wrong, here or in the log. The log
      // records the attempt because a run of them is worth seeing, and
      // records no phone number because this is the one route where an
      // attacker chooses what goes into it.
      console.warn(`[balance] no match for ${normaliseBookingReference(bookingRef)}`);
      return NextResponse.json(
        { error: BALANCE_NOT_FOUND_MESSAGE },
        { status: 404 },
      );
    }

    if (result.kind === "awaiting_first_payment") {
      console.log(`[balance] ${result.bookingRef} has no verified payment yet`);
      return NextResponse.json({ state: "awaiting_first_payment" });
    }

    if (result.kind === "closed") {
      console.log(`[balance] ${result.bookingRef} is closed`);
      return NextResponse.json({ state: "closed" });
    }

    if (result.kind === "fully_paid") {
      console.log(`[balance] ${result.booking.bookingRef} is fully paid`);
      return NextResponse.json({ state: "fully_paid", booking: result.booking });
    }

    // RULE 1 and RULE 2. The amount is the balance this server just
    // worked out from the booking row, and the payee comes from the
    // environment inside buildPaymentRequest. Nothing in the request
    // body touches either.
    const payment = await buildPaymentRequest({
      amountRupees: result.booking.balanceDueRupees,
      bookingRef: result.booking.bookingRef,
    });

    console.log(
      `[balance] ${result.booking.bookingRef} owes ${result.booking.balanceDueRupees}, payment link issued`,
    );

    return NextResponse.json({
      state: "balance_due",
      booking: result.booking,
      upiLink: payment.upiLink,
      upiQrDataUrl: payment.upiQrDataUrl,
    });
  } catch (error) {
    console.error("[balance] lookup failed:", error);
    return NextResponse.json(
      { error: "We could not look that up just now. Please try again." },
      { status: 500 },
    );
  }
}
