// Closes seat holds that lapsed without payment.
//
// A pending booking holds its seats for fifteen minutes. When nobody
// pays, the hold stops counting against availability straight away,
// because lib/availability.ts only counts pending bookings whose
// expiresAt is still in the future. So the seats are already free and
// nothing is oversold.
//
// What was missing is the record itself. The booking stayed `pending`
// for ever, and the admin showed it as "Awaiting payment" next to holds
// that really are live. People abandon payment screens constantly, so
// without this that list fills with bookings nobody can tell apart and
// the client starts chasing customers who never paid.
//
// This changes what the dashboard SAYS, never what anybody is charged.

import "server-only";

import { prisma } from "@/lib/prisma";

export async function expireLapsedBookings(): Promise<number> {
  const now = new Date();

  // Read the references first, only so the log can name them. A booking
  // that just expired is one a customer may ring up about, and "it
  // lapsed at 14:05" is the answer she needs.
  const lapsed = await prisma.booking.findMany({
    where: { status: "pending", expiresAt: { lt: now } },
    select: { bookingRef: true },
  });

  if (lapsed.length === 0) {
    return 0;
  }

  // The same two conditions are repeated here on purpose, rather than
  // updating the ids read above. A webhook may confirm one of these
  // between the read and the write: a customer can pay at 14:59 and
  // Razorpay deliver at 15:01. Restating the conditions means this can
  // only ever touch rows that are STILL unpaid holds, so a payment that
  // arrives late keeps its seat instead of having it taken away.
  const updated = await prisma.booking.updateMany({
    where: { status: "pending", expiresAt: { lt: now } },
    data: { status: "expired" },
  });

  if (updated.count > 0) {
    console.log(
      `[bookings] ${updated.count} hold(s) lapsed without payment: ${lapsed
        .map((booking) => booking.bookingRef)
        .join(", ")}`,
    );
  }

  // Not an error. It means the race above happened and the webhook won,
  // which is the outcome we want, but it is worth being able to see.
  if (updated.count !== lapsed.length) {
    console.log(
      `[bookings] ${lapsed.length - updated.count} of those were confirmed between the read and the write, and were left alone.`,
    );
  }

  return updated.count;
}
