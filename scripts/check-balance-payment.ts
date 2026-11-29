// Recording the balance on a booking that has already paid an advance.
//
//     npm run check:balance-payment
//
// The dangerous part is the seat count. The advance already took a
// seat; the balance must not take another. verifyPayment knows that,
// and this proves the admin path goes through it rather than around it.
//
// Picks its booking by SHAPE: part paid, with something still due.

import "dotenv/config";

import { prisma } from "../lib/prisma";
import { recordAdminPayment } from "../lib/record-admin-payment";
import { verifyPayment } from "../lib/verify-payment";
import { getAvailabilityForDepartures } from "../lib/availability";

const BASE_URL = process.env.CHECK_BASE_URL ?? "http://localhost:3000";
const ADMIN = "admin";
const TEST_NAME = "Balance Payment Check";

async function cleanup() {
  await prisma.payment.deleteMany({
    where: { booking: { customerName: TEST_NAME } },
  });
  await prisma.booking.deleteMany({ where: { customerName: TEST_NAME } });
  await prisma.claimAttempt.deleteMany();
}

// Builds its own part-paid booking rather than hunting for one somebody
// happened to leave behind. A check that depends on yesterday's test
// data passes until the day it does not, and then nobody can tell why.
async function makePartPaidBooking() {
  const candidates = await prisma.departure.findMany({
    where: { status: "open", startDate: { gte: new Date() } },
    orderBy: { startDate: "asc" },
    select: { id: true },
  });
  const availability = await getAvailabilityForDepartures(
    candidates.map((candidate) => candidate.id),
  );
  const roomy = candidates.find(
    (candidate) => (availability.get(candidate.id)?.availableSeats ?? 0) >= 2,
  );
  if (!roomy) {
    throw new Error("No open departure has 2 free seats. Run: npm run db:reset");
  }

  const booked = await fetch(`${BASE_URL}/api/bookings`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      departureId: roomy.id,
      customerName: TEST_NAME,
      phone: "9000000444",
      travellerCount: 1,
      travellerNames: [],
    }),
  }).then((response) => response.json());

  const utr = String(Math.floor(100000000000 + Math.random() * 899999999999));
  await fetch(`${BASE_URL}/api/payments/claim`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ bookingRef: booked.bookingRef, upiRef: utr }),
  });

  // Verify the ADVANCE, which is what takes the seat. The balance below
  // must not take another.
  const advance = await prisma.payment.findFirstOrThrow({
    where: { booking: { bookingRef: booked.bookingRef } },
  });
  await verifyPayment({
    paymentId: advance.id,
    amountReceived: advance.amount,
    adminEmail: ADMIN,
  });

  return booked.bookingRef as string;
}

let failures = 0;

function check(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? "PASS" : "FAIL"}  ${label}  actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`,
  );
}

async function main() {
  await cleanup();
  const bookingRef = await makePartPaidBooking();

  const target = await prisma.booking.findUniqueOrThrow({
    where: { bookingRef },
    include: { payments: true, departure: true },
  });

  const balanceDue = target.totalAmount - target.amountPaid;
  const seatsBefore = target.departure.seatsConfirmed;
  const existingUtr = target.payments.find((payment) => payment.upiRef)?.upiRef;

  console.log(
    `${target.bookingRef}: paid ${target.amountPaid} of ${target.totalAmount}, ${balanceDue} due, departure has ${seatsBefore} seats confirmed\n`,
  );

  // --- 2. more than is owed ------------------------------------------
  const tooMuch = await recordAdminPayment({
    bookingRef: target.bookingRef,
    amountReceived: balanceDue + 100,
    method: "cash",
    adminEmail: ADMIN,
  });
  check("2. an overpayment is refused", tooMuch.kind, "over_balance");

  const afterTooMuch = await prisma.booking.findUniqueOrThrow({
    where: { id: target.id },
  });
  check(
    "2. and nothing was credited, so no negative balance",
    afterTooMuch.totalAmount - afterTooMuch.amountPaid,
    balanceDue,
  );

  // --- 3. a reference already used elsewhere -------------------------
  if (existingUtr) {
    const duplicate = await recordAdminPayment({
      bookingRef: target.bookingRef,
      amountReceived: balanceDue,
      method: "upi",
      reference: existingUtr,
      adminEmail: ADMIN,
    });
    check("3. a reused reference is refused", duplicate.kind, "duplicate_reference");

    const afterDuplicate = await prisma.booking.findUniqueOrThrow({
      where: { id: target.id },
    });
    check(
      "3. and nothing was credited",
      afterDuplicate.amountPaid,
      target.amountPaid,
    );
  } else {
    console.log("SKIP  3. this booking has no reference to reuse");
  }

  // --- 1. the balance, in cash ---------------------------------------
  const recorded = await recordAdminPayment({
    bookingRef: target.bookingRef,
    amountReceived: balanceDue,
    method: "cash",
    note: "collected at pickup point",
    adminEmail: ADMIN,
  });
  check("1. the balance is recorded", recorded.kind, "recorded");

  const afterBalance = await prisma.booking.findUniqueOrThrow({
    where: { id: target.id },
    include: { payments: true, departure: true },
  });
  check("1. the booking is paid in full", afterBalance.status, "paid");
  check(
    "1. nothing is due",
    afterBalance.totalAmount - afterBalance.amountPaid,
    0,
  );
  check(
    "1. seatsConfirmed is UNCHANGED",
    afterBalance.departure.seatsConfirmed,
    seatsBefore,
  );

  // --- 4. the history ------------------------------------------------
  const verified = afterBalance.payments.filter(
    (payment) => payment.status === "verified",
  );
  check("4. both payments are in the history", verified.length >= 2, true);
  check(
    "4. and they add up to the whole trip",
    verified.reduce((total, payment) => total + (payment.amountReceived ?? 0), 0),
    afterBalance.totalAmount,
  );
  check(
    "4. the balance carries its note",
    afterBalance.payments.some(
      (payment) => payment.note === "collected at pickup point",
    ),
    true,
  );
  check(
    "4. and records who verified it",
    afterBalance.payments.every(
      (payment) => payment.status !== "verified" || payment.verifiedBy === ADMIN,
    ),
    true,
  );

  // --- nothing left to pay -------------------------------------------
  const again = await recordAdminPayment({
    bookingRef: target.bookingRef,
    amountReceived: 100,
    method: "cash",
    adminEmail: ADMIN,
  });
  check("5. a fully paid booking takes no more money", again.kind, "nothing_due");

  await prisma.$disconnect();
  console.log(
    failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

main().catch(async (error) => {
  console.error("failed:", error instanceof Error ? error.message : error);
  await cleanup().catch(() => {});
  await prisma.$disconnect();
  process.exit(1);
});
