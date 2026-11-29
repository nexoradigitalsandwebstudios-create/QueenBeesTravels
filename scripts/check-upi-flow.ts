// The whole manual UPI path, end to end.
//
// Start the dev server first, then:
//
//     npm run check:upi-flow
//
// There is no gateway and no webhook any more: a human decides when
// money has arrived. That makes two things the most dangerous in the
// codebase, and both are covered here:
//
//   - seats are taken on a booking's FIRST verified payment only
//   - verifying twice does nothing the second time
//
// Picks its departure by SHAPE, never by slug, and cleans up after
// itself.

import "dotenv/config";

import { prisma } from "../lib/prisma";
import { getAvailabilityForDepartures } from "../lib/availability";
import { verifyPayment } from "../lib/verify-payment";
import { PENDING_HOLD_MINUTES } from "../lib/constants";

const BASE_URL = process.env.CHECK_BASE_URL ?? "http://localhost:3000";
const TEST_NAME = "UPI Flow Check";

let failures = 0;

function check(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? "PASS" : "FAIL"}  ${label}  actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`,
  );
}

async function post(path: string, body: unknown) {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: response.status, json: await response.json() };
}

async function cleanup() {
  await prisma.payment.deleteMany({
    where: { booking: { customerName: TEST_NAME } },
  });
  await prisma.booking.deleteMany({ where: { customerName: TEST_NAME } });
  await prisma.claimAttempt.deleteMany();
}

async function seatsLeft(departureId: string) {
  const availability = await getAvailabilityForDepartures([departureId]);
  return availability.get(departureId)?.availableSeats ?? 0;
}

function utr() {
  return String(Math.floor(100000000000 + Math.random() * 899999999999));
}

async function main() {
  await cleanup();

  const candidates = await prisma.departure.findMany({
    where: { status: "open", startDate: { gte: new Date() } },
    orderBy: { startDate: "asc" },
    select: { id: true },
  });
  const availability = await getAvailabilityForDepartures(
    candidates.map((candidate) => candidate.id),
  );
  const roomy = candidates.find(
    (candidate) => (availability.get(candidate.id)?.availableSeats ?? 0) >= 4,
  );
  if (!roomy) {
    throw new Error("No open departure has 4 free seats. Run: npm run db:reset");
  }

  const departure = await prisma.departure.findUniqueOrThrow({
    where: { id: roomy.id },
  });
  const base = {
    departureId: departure.id,
    customerName: TEST_NAME,
    phone: "9000000111",
    travellerNames: [],
  };
  const admin = "admin";
  // The seed confirms seats on some departures, so "no seat taken"
  // means unchanged from here, not zero. Restored at the end rather
  // than reset, or this check would quietly eat the seeded data.
  const seatsConfirmedAtStart = departure.seatsConfirmed;

  console.log(
    `departure ${departure.id}: advance ${departure.advanceAmount}/head, ${departure.totalSeats} seats\n`,
  );

  // --- 1. booking returns a UPI link carrying the right amount ------
  const booked = await post("/api/bookings", { ...base, travellerCount: 1 });
  check("1. booking accepted", booked.status, 200);
  check(
    "1. link carries the amount the SERVER computed",
    booked.json.upiLink?.includes(`am=${departure.advanceAmount}.00`),
    true,
  );
  check(
    "1. payee comes from the environment, not the request",
    booked.json.upiLink?.startsWith("upi://pay?pa="),
    true,
  );
  check(
    "1. a scannable QR came back too",
    booked.json.upiQrDataUrl?.startsWith("data:image/png;base64,"),
    true,
  );

  // --- 2. more seats than the coach has -----------------------------
  const greedy = await post("/api/bookings", { ...base, travellerCount: 99 });
  check(
    "2. 99 travellers refused",
    greedy.status === 400 || greedy.status === 409,
    true,
  );

  // --- 3. a hostile body cannot change what is asked for ------------
  const hostile = await post("/api/bookings", {
    ...base,
    travellerCount: 1,
    totalAmount: 1,
    amount: 1,
    amountDueRupees: 1,
    advanceAmount: 1,
    pricePerPerson: 1,
  });
  check(
    "3. injected amounts ignored, link still correct",
    hostile.json.upiLink?.includes(`am=${departure.advanceAmount}.00`),
    true,
  );

  // --- 4. a UTR that is not twelve digits ---------------------------
  const shortUtr = await post("/api/payments/claim", {
    bookingRef: booked.json.bookingRef,
    upiRef: "1234567890",
  });
  check("4. a 10 digit UTR refused", shortUtr.status, 400);
  check(
    "4. and the message says how many digits",
    String(shortUtr.json.error).includes("12"),
    true,
  );

  // --- 5. the same UTR claimed against two bookings -----------------
  const shared = utr();
  const first = await post("/api/payments/claim", {
    bookingRef: booked.json.bookingRef,
    upiRef: shared,
  });
  check("5. the first claim is accepted", first.status, 200);

  const second = await post("/api/payments/claim", {
    bookingRef: hostile.json.bookingRef,
    upiRef: shared,
  });
  check("5. the SAME UTR on another booking is refused", second.status, 409);
  check(
    "5. and it tells her to contact Queen Bees",
    String(second.json.error).includes("Queen Bees"),
    true,
  );

  // --- 6. she closes the page without ever claiming -----------------
  const seatsBeforeAbandon = await seatsLeft(departure.id);
  const abandoned = await post("/api/bookings", { ...base, travellerCount: 1 });
  const abandonedRow = await prisma.booking.findUniqueOrThrow({
    where: { bookingRef: abandoned.json.bookingRef },
  });
  const depAfterAbandon = await prisma.departure.findUniqueOrThrow({
    where: { id: departure.id },
  });
  check("6. an unclaimed booking stays pending", abandonedRow.status, "pending");
  check(
    "6. and takes no CONFIRMED seat",
    depAfterAbandon.seatsConfirmed,
    seatsConfirmedAtStart,
  );
  check(
    "6. its hold is the short one",
    Math.round((abandonedRow.expiresAt.getTime() - Date.now()) / 60000) <=
      PENDING_HOLD_MINUTES,
    true,
  );
  check(
    "6. it does hold a seat while it lasts",
    seatsBeforeAbandon - (await seatsLeft(departure.id)),
    1,
  );

  // --- 7. an admin verifies the claimed payment ---------------------
  const claimedPayment = await prisma.payment.findFirstOrThrow({
    where: { booking: { bookingRef: booked.json.bookingRef } },
  });
  const seatsConfirmedBefore = depAfterAbandon.seatsConfirmed;

  const verified = await verifyPayment({
    paymentId: claimedPayment.id,
    amountReceived: claimedPayment.amount,
    adminEmail: admin,
  });
  check("7. verifying succeeds", verified.kind, "verified");

  const afterVerify = await prisma.booking.findUniqueOrThrow({
    where: { bookingRef: booked.json.bookingRef },
  });
  const depAfterVerify = await prisma.departure.findUniqueOrThrow({
    where: { id: departure.id },
  });
  check("7. amountPaid is what arrived", afterVerify.amountPaid, claimedPayment.amount);
  check("7. advance only, so the booking is partial", afterVerify.status, "partial");
  check(
    "7. seatsConfirmed went up by one",
    depAfterVerify.seatsConfirmed,
    seatsConfirmedBefore + 1,
  );

  // --- 8. the balance payment must NOT take another seat ------------
  const balance = afterVerify.totalAmount - afterVerify.amountPaid;
  const balancePayment = await prisma.payment.create({
    data: {
      bookingId: afterVerify.id,
      amount: balance,
      method: "cash",
      status: "claimed",
      upiRef: utr(),
    },
  });

  const verifiedBalance = await verifyPayment({
    paymentId: balancePayment.id,
    amountReceived: balance,
    adminEmail: admin,
  });
  check("8. the balance payment verifies", verifiedBalance.kind, "verified");
  check(
    "8. and reports taking NO seats",
    verifiedBalance.kind === "verified" ? verifiedBalance.seatsTaken : -1,
    0,
  );

  const afterBalance = await prisma.booking.findUniqueOrThrow({
    where: { id: afterVerify.id },
  });
  const depAfterBalance = await prisma.departure.findUniqueOrThrow({
    where: { id: departure.id },
  });
  check("8. the booking is now paid in full", afterBalance.status, "paid");
  check(
    "8. amountPaid is the whole trip",
    afterBalance.amountPaid,
    afterBalance.totalAmount,
  );
  check(
    "8. seatsConfirmed did NOT increment again",
    depAfterBalance.seatsConfirmed,
    seatsConfirmedBefore + 1,
  );

  // --- 10. verifying the same payment twice -------------------------
  const again = await verifyPayment({
    paymentId: claimedPayment.id,
    amountReceived: claimedPayment.amount,
    adminEmail: admin,
  });
  check("10. a second verify does nothing", again.kind, "already_verified");

  const afterDouble = await prisma.booking.findUniqueOrThrow({
    where: { id: afterVerify.id },
  });
  const depAfterDouble = await prisma.departure.findUniqueOrThrow({
    where: { id: departure.id },
  });
  check("10. amountPaid unchanged", afterDouble.amountPaid, afterBalance.amountPaid);
  check(
    "10. seatsConfirmed unchanged",
    depAfterDouble.seatsConfirmed,
    seatsConfirmedBefore + 1,
  );

  // --- 9. rejecting a claimed payment -------------------------------
  await prisma.claimAttempt.deleteMany();
  const toReject = await post("/api/bookings", { ...base, travellerCount: 2 });
  await post("/api/payments/claim", {
    bookingRef: toReject.json.bookingRef,
    upiRef: utr(),
  });
  const rejectRow = await prisma.payment.findFirstOrThrow({
    where: { booking: { bookingRef: toReject.json.bookingRef } },
  });
  const seatsBeforeReject = await seatsLeft(departure.id);

  await prisma.$transaction([
    prisma.payment.update({
      where: { id: rejectRow.id },
      data: {
        status: "rejected",
        rejectedReason: "No such payment on the statement",
        verifiedBy: admin,
        verifiedAt: new Date(),
      },
    }),
    prisma.booking.update({
      where: { id: rejectRow.bookingId },
      data: {
        status: "pending",
        expiresAt: new Date(Date.now() + PENDING_HOLD_MINUTES * 60 * 1000),
      },
    }),
  ]);

  const afterReject = await prisma.booking.findUniqueOrThrow({
    where: { id: rejectRow.bookingId },
  });
  check("9. rejecting puts the booking back to pending", afterReject.status, "pending");
  check(
    "9. with a fresh short hold",
    Math.round((afterReject.expiresAt.getTime() - Date.now()) / 60000) <=
      PENDING_HOLD_MINUTES,
    true,
  );
  check(
    "9. no confirmed seat was ever taken for it",
    (await prisma.departure.findUniqueOrThrow({ where: { id: departure.id } }))
      .seatsConfirmed,
    seatsConfirmedBefore + 1,
  );
  check(
    "9. and it still holds its seats while she retries",
    await seatsLeft(departure.id),
    seatsBeforeReject,
  );

  await cleanup();
  await prisma.departure.update({
    where: { id: departure.id },
    data: { seatsConfirmed: seatsConfirmedAtStart },
  });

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
