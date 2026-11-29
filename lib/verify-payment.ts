// Marking a payment as genuinely received.
//
// This is the ONLY thing in the codebase that increments
// `seatsConfirmed`. There is no gateway and no webhook: a human reads
// the bank statement, finds the UTR, and says yes. Everything a
// customer does before this point is a claim, and a claim moves no
// seats.
//
// Called from the admin verification queue, never from a public route.
//
// Deliberately NOT marked `server-only`, unlike lib/admin-auth.ts. It
// holds no secrets, and the compile-time guard would make it
// unimportable from a check script. Tests 8 and 10 of this change are
// the first-payment rule and idempotency, which are the two things most
// likely to break and the two least likely to be noticed; being able to
// run them from a script is worth more here than a guard against an
// import nobody is trying to make. The real protection is that its only
// caller is lib/admin-payment-actions.ts, which calls requireAdmin()
// before doing anything. Importing lib/prisma would fail in a client
// bundle regardless.

import { prisma } from "@/lib/prisma";
import { getDepartureAvailabilityForUpdate } from "@/lib/availability";

export type VerifyResult =
  | { kind: "verified"; bookingRef: string; bookingStatus: string; seatsTaken: number }
  | { kind: "already_verified"; bookingRef: string }
  | { kind: "not_found" }
  | { kind: "rejected_already"; bookingRef: string }
  | { kind: "would_oversell"; bookingRef: string; wanted: number; availableSeats: number };

export async function verifyPayment(params: {
  paymentId: string;
  // What the bank statement says ARRIVED, in whole rupees. Deliberately
  // not defaulted to what we asked for: several UPI apps let the payer
  // edit the amount, and an admin who pastes in the expected figure
  // without looking would hide exactly that.
  amountReceived: number;
  adminEmail: string;
}): Promise<VerifyResult> {
  const { paymentId, amountReceived, adminEmail } = params;

  if (!Number.isInteger(amountReceived) || amountReceived < 0) {
    throw new Error(
      `Invalid amountReceived: ${amountReceived}. Money is whole rupees here.`,
    );
  }

  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: {
        booking: {
          select: {
            id: true,
            bookingRef: true,
            departureId: true,
            travellerCount: true,
            totalAmount: true,
            amountPaid: true,
          },
        },
      },
    });

    if (!payment) {
      console.warn(`[verify] payment ${paymentId} not found`);
      return { kind: "not_found" as const };
    }

    const bookingRef = payment.booking.bookingRef;

    // IDEMPOTENCY. An admin double-clicking Verify, or two admins
    // opening the same queue, must not pay or seat anybody twice.
    if (payment.status === "verified") {
      console.log(`[verify] ${bookingRef} payment ${paymentId} already verified, ignoring`);
      return { kind: "already_verified" as const, bookingRef };
    }

    if (payment.status === "rejected") {
      console.warn(`[verify] ${bookingRef} payment ${paymentId} was rejected; not verifying`);
      return { kind: "rejected_already" as const, bookingRef };
    }

    // THE FIRST-PAYMENT CHECK, and the reason this function is careful.
    //
    // Seats are taken once per BOOKING, not once per payment. When she
    // pays the balance later that is a second verified payment on the
    // same booking: the money moves, the seats do not. Counting other
    // verified payments is what tells the two apart. `id: { not: ... }`
    // excludes this one, which is still `claimed` at this moment but
    // will not be by the end of the transaction.
    const otherVerifiedPayments = await tx.payment.count({
      where: {
        bookingId: payment.bookingId,
        status: "verified",
        id: { not: payment.id },
      },
    });
    const isFirstVerifiedPayment = otherVerifiedPayments === 0;

    // The SECOND availability check. The first was when she booked,
    // which with manual verification may have been yesterday. Under a
    // row lock, and excluding this booking's own hold so it is not
    // counted against itself.
    if (isFirstVerifiedPayment) {
      const availability = await getDepartureAvailabilityForUpdate(
        tx,
        payment.booking.departureId,
        payment.booking.id,
      );

      if (!availability) {
        console.error(`[verify] ${bookingRef} departure ${payment.booking.departureId} is gone`);
        return { kind: "not_found" as const };
      }

      if (availability.availableSeats < payment.booking.travellerCount) {
        // No refund API exists any more, so this stops here and tells
        // the admin. She refunds by UPI, by hand, and rejects the
        // payment afterwards.
        console.error(
          `[verify] ${bookingRef} would oversell: wants ${payment.booking.travellerCount}, only ${availability.availableSeats} left. NOT verified. Refund by hand.`,
        );
        return {
          kind: "would_oversell" as const,
          bookingRef,
          wanted: payment.booking.travellerCount,
          availableSeats: availability.availableSeats,
        };
      }
    }

    const amountPaid = payment.booking.amountPaid + amountReceived;
    const bookingStatus = amountPaid >= payment.booking.totalAmount ? "paid" : "partial";

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "verified",
        amountReceived,
        verifiedBy: adminEmail,
        verifiedAt: new Date(),
      },
    });

    await tx.booking.update({
      where: { id: payment.booking.id },
      data: {
        amountPaid,
        status: bookingStatus,
        // expiresAt is NOT NULL by design, so "cleared" means moved
        // into the past. It stops mattering either way: only `pending`
        // and `payment_claimed` bookings are counted as holds, and this
        // one is now neither.
        expiresAt: new Date(),
      },
    });

    if (isFirstVerifiedPayment) {
      await tx.departure.update({
        where: { id: payment.booking.departureId },
        data: { seatsConfirmed: { increment: payment.booking.travellerCount } },
      });
      console.log(
        `[verify] ${bookingRef} VERIFIED ${amountReceived} rupees by ${adminEmail}. First payment, so ${payment.booking.travellerCount} seat(s) taken. Booking is ${bookingStatus}.`,
      );
    } else {
      console.log(
        `[verify] ${bookingRef} VERIFIED ${amountReceived} rupees by ${adminEmail}. Balance payment, seats NOT incremented again. Booking is ${bookingStatus}.`,
      );
    }

    return {
      kind: "verified" as const,
      bookingRef,
      bookingStatus,
      seatsTaken: isFirstVerifiedPayment ? payment.booking.travellerCount : 0,
    };
  });
}
