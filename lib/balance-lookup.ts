// Finding a returning customer's booking from a reference and a phone
// number, so she can pay the balance before her trip.
//
// THERE ARE NO CUSTOMER ACCOUNTS and there must not be. No signup, no
// password, no session, no cookie. The two things she already has are
// the reference on her booking screen and the phone she booked with,
// and the pair of them is the whole key.
//
// A reference ON ITS OWN is explicitly not a key. lib/booking-reference
// says so where the references are generated: "it is not a security
// token: knowing one must never grant access to anything." It is read
// aloud on WhatsApp and typed into the admin search. So the phone is
// what turns a public string into something that identifies one
// person, and it is required on EVERY request, including the claim,
// because there is no session to remember that she passed this once.
//
// Shared by the lookup route and the balance claim route rather than
// written out twice. If those two ever disagreed about who a booking
// belongs to, the disagreement would be the vulnerability.

import "server-only";

import { prisma } from "@/lib/prisma";
import { normaliseBookingReference } from "@/lib/booking-reference";

// Only what the page is allowed to show, and this type is the
// enforcement. No customer name, no email, no traveller names, no
// special requests, no phone echoed back, no database ids.
//
// It is a deliberately separate type from anything in lib/admin-*. A
// public route returning an admin shape with "just a few fields
// omitted" is one careless `select` away from leaking the rest.
export type BalanceBookingView = {
  bookingRef: string;
  tripName: string;
  // Formatted here, in IST, rather than sent as a Date. The page needs
  // a string, and a raw timestamp is one more thing to get wrong in a
  // browser set to another timezone.
  departureDate: string;
  amountPaidRupees: number;
  balanceDueRupees: number;
};

export type BalanceLookupResult =
  // The reference is unknown, OR the phone does not match it. ONE kind
  // for both, on purpose: see the note on findBookingForBalance.
  | { kind: "not_found" }
  // Nothing has been verified yet, so the advance is what is owed and
  // the ordinary booking flow owns that, not this screen.
  | { kind: "awaiting_first_payment"; bookingRef: string }
  // Called off, lapsed, or the claimed payment was never found.
  | { kind: "closed"; bookingRef: string }
  | { kind: "fully_paid"; booking: BalanceBookingView }
  | { kind: "balance_due"; booking: BalanceBookingView };

// The ten digits, or null if it is not a mobile number at all.
//
// "Exactly" here means the NUMBER has to match exactly, not the typing.
// Phones are stored as the customer typed them at booking time, and
// lib/booking-request accepts "+91 99957 41443", "919995741443" and
// "9995741443" as the same number. Comparing the raw strings would
// turn a formatting difference into "we cannot find your booking",
// which reads as the feature being broken and sends her to WhatsApp.
//
// This is not fuzzy matching: there is no partial match, no last-four,
// no contains. Ten digits, all ten, or nothing.
export function normalisePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");

  let local = digits;
  if (local.length === 12 && local.startsWith("91")) {
    local = local.slice(2);
  } else if (local.length === 11 && local.startsWith("0")) {
    local = local.slice(1);
  }

  return /^[6-9]\d{9}$/.test(local) ? local : null;
}

function formatDepartureDate(startDate: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(startDate);
}

// Looks the booking up and decides what, if anything, she may do with
// it. Every refusal that could be used to find out which references
// exist collapses into the single `not_found` kind, and the callers
// turn every one of those into the same sentence with the same status
// code. An attacker holding a list of guessed references must not be
// able to tell a real one with the wrong phone from a made-up one.
//
// One query on a unique index either way, so the two also take
// materially the same time. The phone is compared here rather than in
// the WHERE clause because the stored value is unnormalised; the
// comparison is still an exact one on all ten digits.
export async function findBookingForBalance(params: {
  bookingRef: string;
  phone: string;
}): Promise<BalanceLookupResult> {
  const phone = normalisePhone(params.phone);
  if (!phone) {
    return { kind: "not_found" };
  }

  const booking = await prisma.booking.findUnique({
    // Normalised, not merely uppercased: she may type the hyphen she
    // remembers from an older message, or a space, and neither should
    // be the difference between finding her booking and being told it
    // does not exist.
    where: { bookingRef: normaliseBookingReference(params.bookingRef) },
    select: {
      bookingRef: true,
      phone: true,
      status: true,
      totalAmount: true,
      amountPaid: true,
      departure: {
        select: {
          startDate: true,
          trip: { select: { title: true } },
        },
      },
    },
  });

  if (!booking || normalisePhone(booking.phone) !== phone) {
    return { kind: "not_found" };
  }

  const bookingRef = booking.bookingRef;

  // Which statuses may pay a balance, stated as an exhaustive switch so
  // that adding a BookingStatus later is a compile error here rather
  // than a booking that silently falls through to the payment box.
  switch (booking.status) {
    case "pending":
    case "payment_claimed":
      // amountPaid is still 0, so balanceDue would be the WHOLE price.
      // Offering that here would let her pay the full amount outside
      // the flow that holds her seat, and the claim she made on the
      // advance is still sitting in the admin queue.
      return { kind: "awaiting_first_payment", bookingRef };

    case "cancelled":
    case "expired":
    case "rejected":
      return { kind: "closed", bookingRef };

    case "partial":
    case "paid":
      break;
  }

  // Derived, never stored. The same arithmetic as
  // lib/record-admin-payment, and for the same reason: a third number
  // that has to agree with the other two is a number that eventually
  // does not. amountPaid only moves in lib/verify-payment, so this is
  // money an admin has actually seen on a bank statement.
  const balanceDueRupees = booking.totalAmount - booking.amountPaid;

  const view: BalanceBookingView = {
    bookingRef,
    tripName: booking.departure.trip.title,
    departureDate: formatDepartureDate(booking.departure.startDate),
    amountPaidRupees: booking.amountPaid,
    balanceDueRupees: Math.max(balanceDueRupees, 0),
  };

  if (balanceDueRupees <= 0) {
    return { kind: "fully_paid", booking: view };
  }

  return { kind: "balance_due", booking: view };
}

// One sentence for an unknown reference and for a reference whose phone
// does not match, used by both routes. Kept here, beside the lookup, so
// the two cannot drift into two different sentences.
export const BALANCE_NOT_FOUND_MESSAGE =
  "We could not find a booking with that reference and phone number. Please check both and try again, or message us on WhatsApp.";
