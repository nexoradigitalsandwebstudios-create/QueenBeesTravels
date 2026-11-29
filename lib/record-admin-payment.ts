// An admin recording money that arrived outside the website.
//
// The balance before a trip, cash at the pickup point, a bank transfer.
// An admin typing this IS the verification: she is looking at the bank
// statement or holding the notes. So the row is created and verified in
// one movement rather than queued for somebody to approve later.
//
// It does NOT do the arithmetic itself. It writes the Payment row and
// then hands over to verifyPayment, which owns amountPaid, the booking
// status and the first-payment-only seat increment. Duplicating any of
// that here is how the two would drift apart.
//
// Not `server-only`, for the same reason verify-payment is not: the
// check script has to be able to run it. Its callers are server actions
// that call requireAdmin() first.

import { prisma } from "@/lib/prisma";
import { verifyPayment } from "@/lib/verify-payment";
import type { PaymentMethod } from "@/generated/prisma/client";

export type RecordPaymentResult =
  | { kind: "recorded"; bookingRef: string; bookingStatus: string; balanceDue: number }
  | { kind: "booking_not_found" }
  | { kind: "booking_closed"; bookingRef: string; status: string }
  | { kind: "nothing_due"; bookingRef: string }
  | { kind: "over_balance"; bookingRef: string; balanceDue: number }
  | { kind: "duplicate_reference"; reference: string }
  | { kind: "would_oversell"; bookingRef: string; wanted: number; availableSeats: number };

const METHODS: PaymentMethod[] = ["cash", "bank_transfer", "upi"];

export function isPaymentMethod(value: string): value is PaymentMethod {
  return METHODS.includes(value as PaymentMethod);
}

export async function recordAdminPayment(params: {
  bookingRef: string;
  amountReceived: number;
  method: PaymentMethod;
  // The UTR for a UPI payment, a bank reference, or nothing at all for
  // cash. Whatever is given goes through the same unique column, so a
  // reference cannot be used twice whichever way the money came.
  reference?: string;
  note?: string;
  adminEmail: string;
}): Promise<RecordPaymentResult> {
  const { bookingRef, amountReceived, method, reference, note, adminEmail } = params;

  if (!Number.isInteger(amountReceived) || amountReceived < 1) {
    throw new Error(
      `Invalid amountReceived: ${amountReceived}. Money is whole rupees here and a payment is at least one.`,
    );
  }

  const booking = await prisma.booking.findUnique({
    where: { bookingRef },
    select: {
      id: true,
      bookingRef: true,
      status: true,
      totalAmount: true,
      amountPaid: true,
    },
  });

  if (!booking) {
    return { kind: "booking_not_found" };
  }

  if (booking.status === "cancelled" || booking.status === "expired") {
    return { kind: "booking_closed", bookingRef, status: booking.status };
  }

  // Derived, not stored. There is no balanceDue column: a third number
  // that has to agree with the other two is a number that eventually
  // does not.
  const balanceDue = booking.totalAmount - booking.amountPaid;

  if (balanceDue <= 0) {
    return { kind: "nothing_due", bookingRef };
  }

  // Refused rather than clamped. Taking more than is owed and silently
  // keeping the difference is the client's problem to sort out with a
  // customer, and a negative balance on screen would hide it.
  if (amountReceived > balanceDue) {
    return { kind: "over_balance", bookingRef, balanceDue };
  }

  const trimmedReference = reference?.trim() || null;

  let payment;
  try {
    payment = await prisma.payment.create({
      data: {
        bookingId: booking.id,
        // What we asked for and what arrived are the same figure here,
        // because an admin recording a payment by hand is recording a
        // thing that has already happened.
        amount: amountReceived,
        amountReceived,
        method,
        // Created as `claimed` and verified a line below rather than
        // written as `verified` outright, so that the seat increment
        // and the booking arithmetic go through the one function that
        // owns them.
        status: "claimed",
        upiRef: trimmedReference,
        note: note?.trim() || null,
      },
      select: { id: true },
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      return { kind: "duplicate_reference", reference: trimmedReference ?? "" };
    }
    throw error;
  }

  const verified = await verifyPayment({
    paymentId: payment.id,
    amountReceived,
    adminEmail,
  });

  if (verified.kind === "would_oversell") {
    // The row was written a moment ago and nothing has been credited,
    // so remove it rather than leave an unverifiable payment sitting in
    // the queue for somebody to puzzle over.
    await prisma.payment.delete({ where: { id: payment.id } });
    return {
      kind: "would_oversell",
      bookingRef,
      wanted: verified.wanted,
      availableSeats: verified.availableSeats,
    };
  }

  if (verified.kind !== "verified") {
    await prisma.payment.delete({ where: { id: payment.id } });
    throw new Error(
      `Recording ${amountReceived} on ${bookingRef} could not be verified: ${verified.kind}`,
    );
  }

  console.log(
    `[payment] ${bookingRef} ${amountReceived} rupees recorded by ${adminEmail} as ${method}, booking is now ${verified.bookingStatus}`,
  );

  return {
    kind: "recorded",
    bookingRef,
    bookingStatus: verified.bookingStatus,
    balanceDue: balanceDue - amountReceived,
  };
}
