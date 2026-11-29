// Creates a PENDING booking and hands back a UPI link to pay it.
//
// No Payment row is written here and no money moves. Nothing in this
// file confirms anything: under manual UPI a human does that, in
// lib/verify-payment.ts, possibly tomorrow morning.
//
// The request shape and what it means live in lib/booking-request.ts.
// The amount is never read from the request; see rule 1 there.

import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { parseBookingRequest } from "@/lib/booking-request";
import { computeBookingCharge } from "@/lib/booking-pricing";
import { generateBookingReference } from "@/lib/booking-reference";
import {
  getDepartureAvailabilityForUpdate,
  seatHoldExpiresAt,
} from "@/lib/availability";
import { PENDING_HOLD_MINUTES } from "@/lib/constants";
import { buildPaymentRequest } from "@/lib/upi-payee";

export async function POST(request: Request) {
  let bookingRef = "unassigned";

  try {
    const parsed = parseBookingRequest(await request.json());

    if (!parsed.ok) {
      return NextResponse.json(
        { error: parsed.error, issues: parsed.issues },
        { status: 400 },
      );
    }

    const { input, adultCount, childCount } = parsed;

    // Everything that decides money or seats happens inside one
    // transaction with the departure row locked. Two people asking for
    // the last two seats at the same moment both read the same number
    // without this, and both get a booking.
    const created = await prisma.$transaction(async (tx) => {
      const availability = await getDepartureAvailabilityForUpdate(
        tx,
        input.departureId,
      );

      if (!availability) {
        return { kind: "not_found" as const };
      }

      const departure = await tx.departure.findUniqueOrThrow({
        where: { id: input.departureId },
        select: {
          id: true,
          status: true,
          startDate: true,
          pricePerPerson: true,
          advanceAmount: true,
          childPricePerPerson: true,
          childAdvanceAmount: true,
          trip: { select: { title: true } },
        },
      });

      if (departure.status !== "open") {
        return { kind: "closed" as const };
      }

      if (departure.startDate <= new Date()) {
        return { kind: "departed" as const };
      }

      if (availability.availableSeats < input.travellerCount) {
        return {
          kind: "not_enough_seats" as const,
          availableSeats: availability.availableSeats,
        };
      }

      // A null child price means this departure does not take children,
      // which is not the same as taking them free. Caught here so the
      // customer gets a 400 that says what to do, rather than the throw
      // inside computeBookingCharge becoming an opaque 500.
      if (
        childCount > 0 &&
        (departure.childPricePerPerson === null ||
          departure.childAdvanceAmount === null)
      ) {
        return { kind: "no_child_price" as const };
      }

      // RULE 1. Every price comes from the database row, never from the
      // request. RULE 7: whole rupees here, paise only at the Razorpay
      // call below. See lib/booking-pricing.ts.
      const { totalAmount, advanceDue } = computeBookingCharge({
        pricePerPerson: departure.pricePerPerson,
        advanceAmount: departure.advanceAmount,
        childPricePerPerson: departure.childPricePerPerson,
        childAdvanceAmount: departure.childAdvanceAmount,
        adultCount,
        // The ages, not the count: five and under travels free, so
        // the fare cannot be worked out from a number of children.
        childAges: input.children.map((child) => child.age),
      });

      // Awaited: picking a reference now checks the database for one
      // nothing else is using. Six digits is a smaller space than the
      // old letter code, so "pick and hope" is no longer good enough.
      const reference = await generateBookingReference();

      const booking = await tx.booking.create({
        data: {
          bookingRef: reference,
          departureId: departure.id,
          customerName: input.customerName,
          phone: input.phone,
          email: input.email ? input.email : null,
          travellerCount: input.travellerCount,
          childCount,
          travellerNames: input.travellerNames,
          children: { create: input.children },
          specialRequests: input.specialRequests ?? null,
          totalAmount,
          amountPaid: 0,
          status: "pending",
          expiresAt: seatHoldExpiresAt(),
        },
        select: { id: true, bookingRef: true, expiresAt: true },
      });

      return {
        kind: "created" as const,
        booking,
        advanceDue,
        totalAmount,
        tripTitle: departure.trip.title,
      };
    });

    if (created.kind === "not_found") {
      console.warn(`[booking] departure not found: ${input.departureId}`);
      return NextResponse.json(
        { error: "That trip date is no longer available." },
        { status: 404 },
      );
    }

    if (created.kind === "no_child_price") {
      console.warn(
        `[booking] departure ${input.departureId} has no child price set, so it cannot take ${childCount} child(ren)`,
      );
      return NextResponse.json(
        {
          error:
            "This date is not taking children at the moment. Please book adults only, or message us on WhatsApp.",
        },
        { status: 409 },
      );
    }

    if (created.kind === "closed" || created.kind === "departed") {
      console.warn(
        `[booking] departure ${input.departureId} rejected because it is ${created.kind}`,
      );
      return NextResponse.json(
        { error: "That trip date is no longer open for booking." },
        { status: 409 },
      );
    }

    if (created.kind === "not_enough_seats") {
      console.warn(
        `[booking] departure ${input.departureId}: wanted ${input.travellerCount}, only ${created.availableSeats} left`,
      );
      return NextResponse.json(
        {
          error:
            created.availableSeats === 0
              ? "This date just sold out. Join the waitlist and we will call you if a seat opens."
              : `Only ${created.availableSeats} seat${created.availableSeats === 1 ? "" : "s"} left on this date.`,
          availableSeats: created.availableSeats,
        },
        { status: 409 },
      );
    }

    bookingRef = created.booking.bookingRef;
    console.log(
      `[booking] ${bookingRef} held ${input.travellerCount} seat(s) on departure ${input.departureId} for ${PENDING_HOLD_MINUTES} minutes, advance due ${created.advanceDue} rupees`,
    );

    // No Payment row is written here. Nothing has been claimed yet:
    // the customer has not paid, and under manual UPI nobody will ever
    // tell this server that she has. A Payment row now would be a
    // record of a payment that does not exist. One is written when she
    // comes back and claims, in /api/payments/claim.
    //
    // RULE 2: the link is built HERE, on the server, from the payee in
    // the environment. The browser receives a finished string it cannot
    // influence. Building it in the browser, or taking any part of the
    // payee from the request, would let somebody redirect real money.
    let payment;
    try {
      payment = await buildPaymentRequest({
        amountRupees: created.advanceDue,
        bookingRef,
      });
    } catch (upiError) {
      // The booking is already holding seats and there is now no way to
      // pay for them, so release them rather than make the next
      // customer wait out the full hold for a dead booking.
      await prisma.booking.update({
        where: { id: created.booking.id },
        data: {
          status: "cancelled",
          cancelledAt: new Date(),
          adminNotes:
            "Cancelled automatically: the UPI payee is not configured, so no payment link could be built. Seats released.",
        },
      });
      console.error(`[booking] ${bookingRef} could not build a UPI link:`, upiError);
      return NextResponse.json(
        { error: "We could not start a payment just now. Please message us on WhatsApp." },
        { status: 503 },
      );
    }

    console.log(
      `[booking] ${bookingRef} UPI link issued for ${created.advanceDue} rupees, hold expires ${created.booking.expiresAt.toISOString()}`,
    );

    return NextResponse.json({
      bookingRef,
      amountDueRupees: created.advanceDue,
      totalAmountRupees: created.totalAmount,
      upiLink: payment.upiLink,
      upiQrDataUrl: payment.upiQrDataUrl,
      expiresAt: created.booking.expiresAt.toISOString(),
    });
  } catch (error) {
    // The real error goes to the server log with the reference, so one
    // booking can be traced through the whole flow. The customer gets a
    // sentence that gives an attacker nothing.
    console.error(`[booking] ${bookingRef} failed:`, error);
    return NextResponse.json(
      { error: "We could not start this booking. Please try again." },
      { status: 500 },
    );
  }
}
