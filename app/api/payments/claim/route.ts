// A customer telling us she has paid.
//
// This records a CLAIM and nothing more. It moves no seats and no
// money: it is her word, written down, waiting for a human to check it
// against the bank statement. RULE 5 lives here by absence — there is
// no seatsConfirmed in this file.
//
// What it DOES do is extend her hold, because she has done her part
// and the wait is now on us.

import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { normaliseBookingReference } from "@/lib/booking-reference";
import { computeBookingCharge } from "@/lib/booking-pricing";
import { CLAIMED_HOLD_HOURS } from "@/lib/constants";
import {
  checkClaimRateLimit,
  recordClaimAttempt,
  sweepOldClaimAttempts,
} from "@/lib/claim-rate-limit";

const claimRequestSchema = z.object({
  bookingRef: z.string().trim().min(3).max(32),
  // A UPI UTR is exactly twelve digits. Checked here so a mistyped
  // reference is a clear message rather than a row an admin has to
  // chase later.
  upiRef: z
    .string()
    .trim()
    .regex(/^\d{12}$/, "The UPI reference number is exactly 12 digits"),
  payerName: z.string().trim().max(120).optional(),
});

function isDevelopment() {
  return process.env.NODE_ENV !== "production";
}

function claimedHoldExpiresAt(): Date {
  return new Date(Date.now() + CLAIMED_HOLD_HOURS * 60 * 60 * 1000);
}

// Behind a proxy the socket address is the proxy, so the forwarded
// header is the only thing that identifies the caller. Spoofable, which
// is why the booking reference is rate limited as well.
function callerKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const first = forwarded.split(",")[0]?.trim();
  return first ? `ip:${first}` : "ip:unknown";
}

export async function POST(request: Request) {
  let bookingRef = "unassigned";

  try {
    const body = await request.json();
    const parsed = claimRequestSchema.safeParse(body);

    if (!parsed.success) {
      console.warn("[claim] validation failed:", parsed.error.issues);
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Please check the reference number and try again.",
          issues: isDevelopment() ? parsed.error.issues : undefined,
        },
        { status: 400 },
      );
    }

    const input = parsed.data;
    // "qb 482913" and "QB-482913" are the same booking as "QB482913".
    // This route used to look up whatever she typed, character for
    // character, so a lower case letter or a remembered hyphen meant
    // "we could not find that booking reference".
    bookingRef = normaliseBookingReference(input.bookingRef);

    const keys = [callerKey(request), `ref:${bookingRef}`];
    const verdict = await checkClaimRateLimit(keys);
    if (!verdict.allowed) {
      return NextResponse.json(
        {
          error: `Too many attempts. Please wait ${verdict.retryAfterMinutes} minutes, or message us on WhatsApp with your reference.`,
        },
        { status: 429 },
      );
    }
    // Recorded before the work, so a wrong guess still counts.
    await recordClaimAttempt(keys);
    void sweepOldClaimAttempts().catch(() => {});

    const booking = await prisma.booking.findUnique({
      where: { bookingRef },
      include: {
        departure: {
          select: {
            pricePerPerson: true,
            advanceAmount: true,
            childPricePerPerson: true,
            childAdvanceAmount: true,
          },
        },
        // The ages, because five and under travels free and this
        // route recomputes the charge rather than trusting the figure
        // the booking recorded. travellerCount and childCount alone
        // can no longer say what a party costs.
        children: { select: { age: true } },
      },
    });

    if (!booking) {
      console.warn(`[claim] ${bookingRef} not found`);
      return NextResponse.json(
        { error: "We could not find that booking reference. Please check it and try again." },
        { status: 404 },
      );
    }

    if (booking.status !== "pending") {
      console.warn(`[claim] ${bookingRef} is ${booking.status}, not pending`);
      const already =
        booking.status === "payment_claimed"
          ? "We already have a payment reference for this booking. We will confirm it shortly."
          : "This booking is not waiting for a payment. Please message us on WhatsApp with your reference.";
      return NextResponse.json({ error: already }, { status: 409 });
    }

    if (booking.expiresAt <= new Date()) {
      console.warn(`[claim] ${bookingRef} hold expired at ${booking.expiresAt.toISOString()}`);
      return NextResponse.json(
        {
          error:
            "This booking's hold has expired and the seats were released. If you have already paid, message us on WhatsApp with your reference and we will sort it out.",
        },
        { status: 409 },
      );
    }

    // RULE 1. The amount is recomputed from the Departure row, never
    // taken from this request, which carries no money at all.
    const { advanceDue } = computeBookingCharge({
      pricePerPerson: booking.departure.pricePerPerson,
      advanceAmount: booking.departure.advanceAmount,
      childPricePerPerson: booking.departure.childPricePerPerson,
      childAdvanceAmount: booking.departure.childAdvanceAmount,
      adultCount: booking.travellerCount - booking.childCount,
      childAges: booking.children.map((child) => child.age),
    });

    try {
      await prisma.$transaction([
        prisma.payment.create({
          data: {
            bookingId: booking.id,
            amount: advanceDue,
            // Stays null until an admin reads the bank statement. RULE 4.
            amountReceived: null,
            method: "upi",
            status: "claimed",
            upiRef: input.upiRef,
            payerName: input.payerName ?? null,
          },
        }),
        prisma.booking.update({
          where: { id: booking.id },
          data: {
            status: "payment_claimed",
            expiresAt: claimedHoldExpiresAt(),
          },
        }),
      ]);
    } catch (claimError) {
      // RULE 3. A UTR already on another booking is the single most
      // important thing this endpoint catches, so it gets its own
      // message rather than a generic failure.
      if (
        claimError &&
        typeof claimError === "object" &&
        "code" in claimError &&
        (claimError as { code?: string }).code === "P2002"
      ) {
        console.error(
          `[claim] ${bookingRef} DUPLICATE UTR ${input.upiRef}: already claimed against another booking`,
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
      `[claim] ${bookingRef} claimed ${advanceDue} rupees with UTR ${input.upiRef}, hold extended ${CLAIMED_HOLD_HOURS}h, awaiting an admin`,
    );

    return NextResponse.json({
      bookingRef,
      status: "payment_claimed",
      amountClaimedRupees: advanceDue,
    });
  } catch (error) {
    console.error(`[claim] ${bookingRef} failed:`, error);
    return NextResponse.json(
      { error: "We could not record that just now. Please try again." },
      { status: 500 },
    );
  }
}
