// Verifying and rejecting claimed payments.
//
// Server actions, called from the admin queue. Both call requireAdmin()
// themselves rather than trusting the page above them to have done it:
// these two functions move money and seats, so neither takes anybody's
// word for who is calling.

"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";
import { verifyPayment } from "@/lib/verify-payment";
import { PENDING_HOLD_MINUTES } from "@/lib/constants";
import {
  isPaymentMethod,
  recordAdminPayment,
} from "@/lib/record-admin-payment";

export type ActionResult = { ok: true; message: string } | { ok: false; error: string };

export async function verifyPaymentAction(
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireAdmin();

  const paymentId = String(formData.get("paymentId") ?? "");
  const rawAmount = String(formData.get("amountReceived") ?? "");
  const amountReceived = Number(rawAmount);

  if (!paymentId) {
    return { ok: false, error: "No payment was selected." };
  }

  if (!Number.isInteger(amountReceived) || amountReceived < 0) {
    return {
      ok: false,
      error: "Enter the amount that actually arrived, in whole rupees.",
    };
  }

  try {
    const result = await verifyPayment({
      paymentId,
      amountReceived,
      adminEmail: admin.email,
    });

    revalidatePath("/admin/payments");
    revalidatePath("/admin");

    if (result.kind === "verified") {
      const seats =
        result.seatsTaken > 0
          ? `${result.seatsTaken} seat(s) confirmed`
          : "balance payment, no extra seats taken";
      return {
        ok: true,
        message: `${result.bookingRef} is now ${result.bookingStatus}. ${seats}.`,
      };
    }

    if (result.kind === "already_verified") {
      return { ok: true, message: `${result.bookingRef} was already verified. Nothing changed.` };
    }

    if (result.kind === "would_oversell") {
      return {
        ok: false,
        error: `${result.bookingRef} needs ${result.wanted} seat(s) but only ${result.availableSeats} are left. NOT verified. Refund this payment by UPI and then reject it.`,
      };
    }

    if (result.kind === "rejected_already") {
      return { ok: false, error: `${result.bookingRef} was rejected earlier, so it was not verified.` };
    }

    return { ok: false, error: "That payment no longer exists." };
  } catch (error) {
    console.error("[verify] action failed:", error);
    return { ok: false, error: "We could not verify that payment. Check the server log." };
  }
}

export async function rejectPaymentAction(
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireAdmin();

  const paymentId = String(formData.get("paymentId") ?? "");
  const reason = String(formData.get("rejectedReason") ?? "").trim();

  if (!reason) {
    return { ok: false, error: "Give a reason. The customer will be told it." };
  }

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: { id: true, status: true, bookingId: true, booking: { select: { bookingRef: true } } },
  });

  if (!payment) {
    return { ok: false, error: "That payment no longer exists." };
  }

  // A verified payment has already taken seats and, as far as the
  // client is concerned, money. Undoing that is a refund and a seat
  // release, which is a different and more dangerous job than this one.
  if (payment.status === "verified") {
    return {
      ok: false,
      error: `${payment.booking.bookingRef} is already verified and holds confirmed seats. Rejecting it here would leave the seat count wrong. Handle this one by hand.`,
    };
  }

  await prisma.$transaction([
    prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: "rejected",
        rejectedReason: reason,
        verifiedBy: admin.email,
        verifiedAt: new Date(),
      },
    }),
    // Back to pending with a fresh short hold, so she has a window to
    // pay again rather than losing the seat the moment we say no.
    prisma.booking.update({
      where: { id: payment.bookingId },
      data: {
        status: "pending",
        expiresAt: new Date(Date.now() + PENDING_HOLD_MINUTES * 60 * 1000),
      },
    }),
  ]);

  console.log(
    `[verify] ${payment.booking.bookingRef} payment ${payment.id} REJECTED by ${admin.email}: ${reason}. Booking back to pending.`,
  );

  revalidatePath("/admin/payments");
  revalidatePath("/admin");

  return {
    ok: true,
    message: `${payment.booking.bookingRef} rejected and put back to pending for ${PENDING_HOLD_MINUTES} minutes.`,
  };
}

// Recording a payment that did not come through the website.
//
// Thin on purpose: the work is in lib/record-admin-payment.ts, which a
// check script can import. This half exists to prove who is calling and
// to turn a FormData into arguments.
//
// It records AND verifies in one step. An admin typing this is looking
// at a bank statement or holding the cash, so queueing it for somebody
// to approve later would be approving her own entry.
export async function recordAdminPaymentAction(
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireAdmin();

  const bookingRef = String(formData.get("bookingRef") ?? "").trim();
  const amountReceived = Number(String(formData.get("amountReceived") ?? ""));
  const method = String(formData.get("method") ?? "");
  const reference = String(formData.get("reference") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();

  if (!bookingRef) {
    return { ok: false, error: "Enter the booking reference." };
  }

  if (!Number.isInteger(amountReceived) || amountReceived < 1) {
    return { ok: false, error: "Enter the amount received, in whole rupees." };
  }

  if (!isPaymentMethod(method)) {
    return { ok: false, error: "Pick how the money arrived." };
  }

  // Only UPI references have a known shape. A bank reference is
  // whatever the bank felt like printing, so it is taken as given.
  if (method === "upi" && reference && !/^\d{12}$/.test(reference)) {
    return { ok: false, error: "A UPI reference number is exactly 12 digits." };
  }

  try {
    const result = await recordAdminPayment({
      bookingRef,
      amountReceived,
      method,
      reference,
      note,
      adminEmail: admin.email,
    });

    revalidatePath("/admin");
    revalidatePath("/admin/payments");

    if (result.kind === "recorded") {
      const left =
        result.balanceDue > 0
          ? `${result.balanceDue} rupees still due.`
          : "Nothing left to pay.";
      return {
        ok: true,
        message: `Recorded ${amountReceived} rupees on ${result.bookingRef}. It is now ${result.bookingStatus}. ${left}`,
      };
    }

    if (result.kind === "booking_not_found") {
      return { ok: false, error: `No booking with reference ${bookingRef}.` };
    }

    if (result.kind === "booking_closed") {
      return {
        ok: false,
        error: `${result.bookingRef} is ${result.status}, so money recorded against it would make no sense. Check the reference.`,
      };
    }

    if (result.kind === "nothing_due") {
      return {
        ok: false,
        error: `${result.bookingRef} is already paid in full. Nothing is due.`,
      };
    }

    if (result.kind === "over_balance") {
      return {
        ok: false,
        error: `Only ${result.balanceDue} rupees are due on ${result.bookingRef}. Recording more than that would leave a negative balance, so enter ${result.balanceDue} or less.`,
      };
    }

    if (result.kind === "duplicate_reference") {
      return {
        ok: false,
        error: `Reference ${result.reference} is already recorded against another payment. Check the number.`,
      };
    }

    return {
      ok: false,
      error: `${result.bookingRef} needs ${result.wanted} seat(s) but only ${result.availableSeats} are left, so nothing was recorded. Sort the seats out first.`,
    };
  } catch (error) {
    console.error("[payment] recording failed:", error);
    return { ok: false, error: "We could not record that. Check the server log." };
  }
}
