// A returning customer telling us she has paid her balance.
//
// WHY THIS IS NOT /api/payments/claim: that route is for the ADVANCE
// and cannot carry a balance. It refuses anything that is not
// `pending`, it refuses an expired hold (and verify-payment leaves
// every confirmed booking with one), and worst, it sets
// `payment_claimed`, which is a HOLDING status, so a booking that
// already owns a confirmed seat would start holding a second one.
// CLAUDE.md, "The customer paying her own balance", has it in full.
//
// So this is a sibling. It shares the Payment row shape, the `claimed`
// status so it lands in the same admin queue, the unique upiRef and
// the rate limiter keys. It does NOT touch booking.status or
// booking.expiresAt, and lib/verify-payment already tells a balance
// from an advance, so the admin side needs no change at all.
//
// Like every step before it, this records a CLAIM. It moves no seats
// and no money. RULE 5 lives here by absence.

import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { normaliseBookingReference } from "@/lib/booking-reference";
import {
  BALANCE_NOT_FOUND_MESSAGE,
  findBookingForBalance,
} from "@/lib/balance-lookup";
import {
  checkClaimRateLimit,
  recordClaimAttempt,
  sweepOldClaimAttempts,
} from "@/lib/claim-rate-limit";

const balanceClaimSchema = z.object({
  bookingRef: z.string().trim().min(3).max(32),
  // Sent AGAIN, with the claim, and not remembered from the lookup.
  // There is no session by design, so this request has to prove who it
  // is on its own. Without it, knowing a reference would be enough to
  // attach a UTR to somebody else's booking.
  phone: z.string().trim().min(6).max(24),
  upiRef: z
    .string()
    .trim()
    .regex(/^\d{12}$/, "The UPI reference number is exactly 12 digits"),
  payerName: z.string().trim().max(120).optional(),
});

// The SAME keys the advance claim uses, on purpose. Both are somebody
// firing twelve digit numbers at a booking, and they should share one
// budget rather than give an attacker five goes at each.
function claimKeys(request: Request, bookingRef: string): string[] {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const first = forwarded.split(",")[0]?.trim();
  return [`ip:${first || "unknown"}`, `ref:${bookingRef}`];
}

export async function POST(request: Request) {
  let bookingRef = "unassigned";

  try {
    const parsed = balanceClaimSchema.safeParse(await request.json());

    if (!parsed.success) {
      console.warn("[balance-claim] validation failed:", parsed.error.issues);
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Please check the reference number and try again.",
        },
        { status: 400 },
      );
    }

    const input = parsed.data;
    bookingRef = normaliseBookingReference(input.bookingRef);

    const keys = claimKeys(request, bookingRef);
    const verdict = await checkClaimRateLimit(keys);
    if (!verdict.allowed) {
      return NextResponse.json(
        {
          error: `Too many attempts. Please wait ${verdict.retryAfterMinutes} minutes, or message us on WhatsApp with your reference.`,
        },
        { status: 429 },
      );
    }
    await recordClaimAttempt(keys);
    void sweepOldClaimAttempts().catch(() => {});

    // The reference and phone are checked again from scratch. The page
    // having shown her a balance a minute ago proves nothing about
    // this request.
    const found = await findBookingForBalance({
      bookingRef,
      phone: input.phone,
    });

    if (found.kind !== "balance_due") {
      // Every non-payable outcome answers with the SAME sentence as an
      // unknown reference. A separate "this booking is fully paid"
      // here would confirm that the reference and phone are a real
      // pair, which is exactly what the lookup route refuses to do.
      // She saw the real reason on the lookup screen; by the time she
      // is posting a UTR, the only honest reading of a mismatch is
      // that something changed underneath her.
      console.warn(`[balance-claim] ${bookingRef} is not payable: ${found.kind}`);
      return NextResponse.json(
        { error: BALANCE_NOT_FOUND_MESSAGE },
        { status: 404 },
      );
    }

    // RULE 7 and RULE 1. The figure comes from the booking row that
    // was just read, never from the request, which carries no money at
    // all.
    const balanceDue = found.booking.balanceDueRupees;

    // One unverified claim at a time. Without this, a reload or an
    // impatient second tap puts two rows in the admin queue for one
    // payment and the client has to work out which is real. The
    // advance route gets this free from its `pending` check; this one
    // has to ask.
    //
    // Not watertight against two requests arriving in the same
    // millisecond, and deliberately not dressed up as if it were: the
    // thing that actually cannot be got round is the unique upiRef,
    // which is a database constraint. This check is for the ordinary
    // double-tap, which is what really happens.
    const alreadyClaimed = await prisma.payment.findFirst({
      where: {
        booking: { bookingRef },
        status: "claimed",
      },
      select: { id: true },
    });

    if (alreadyClaimed) {
      console.warn(`[balance-claim] ${bookingRef} already has a payment awaiting a check`);
      return NextResponse.json(
        {
          error:
            "We already have a payment reference for this booking waiting to be checked. We will confirm it shortly.",
        },
        { status: 409 },
      );
    }

    try {
      await prisma.payment.create({
        data: {
          // Connected by the reference rather than looked up for its
          // id first. findBookingForBalance deliberately does not
          // return ids, and a second query to fetch one would be a
          // second place this route could disagree with that one about
          // which booking it means.
          booking: { connect: { bookingRef } },
          // What we ASKED for. RULE 4: amountReceived stays null until
          // an admin reads the bank statement, because several UPI apps
          // let the payer edit the figure in a deep link.
          amount: balanceDue,
          amountReceived: null,
          method: "upi",
          status: "claimed",
          upiRef: input.upiRef,
          payerName: input.payerName ?? null,
          note: "Balance paid by the customer through /booking/balance",
        },
      });
    } catch (claimError) {
      // RULE 3. A UTR already recorded against another booking is the
      // single most important thing this endpoint catches.
      if (
        claimError &&
        typeof claimError === "object" &&
        "code" in claimError &&
        (claimError as { code?: string }).code === "P2002"
      ) {
        console.error(
          `[balance-claim] ${bookingRef} DUPLICATE UTR ${input.upiRef}: already claimed against another booking`,
        );
        return NextResponse.json(
          {
            error:
              "That UPI reference number is already recorded against another booking. Please check the number, or message Queen Bees on WhatsApp and we will sort it out.",
          },
          { status: 409 },
        );
      }
      throw claimError;
    }

    console.log(
      `[balance-claim] ${bookingRef} claimed ${balanceDue} rupees with UTR ${input.upiRef}, booking status UNCHANGED, awaiting an admin`,
    );

    return NextResponse.json({
      bookingRef,
      status: "balance_claimed",
      amountClaimedRupees: balanceDue,
    });
  } catch (error) {
    console.error(`[balance-claim] ${bookingRef} failed:`, error);
    return NextResponse.json(
      { error: "We could not record that just now. Please try again." },
      { status: 500 },
    );
  }
}
