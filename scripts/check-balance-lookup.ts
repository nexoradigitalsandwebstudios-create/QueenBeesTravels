// The customer balance lookup at /booking/balance.
//
//     npm run check:balance-lookup
//
// Needs the dev server running.
//
// This is the only route on the public site that reads a booking, so
// the things worth proving are not "does it work" but "what does it
// give away". Every check below is either a leak or a seat.
//
// It builds its own bookings rather than hunting for ones somebody
// left behind, because it needs three exact shapes that the seed does
// not promise: part paid, fully paid, and cancelled. The departure it
// hangs them off is picked by shape, and everything is removed again
// at the end.

import "dotenv/config";

import { prisma } from "../lib/prisma";

const BASE_URL = process.env.CHECK_BASE_URL ?? "http://localhost:3000";
const TEST_NAME = "Balance Lookup Check";
const TEST_EMAIL = "balance-lookup-check@example.invalid";
const TEST_TRAVELLER = "Zephyrine Quillingsworth";
const TEST_REQUESTS = "A window seat and a pot of marmalade";
const PHONE = "9000000777";

// A documentation address, so these keys can never collide with a real
// caller's and can be deleted precisely afterwards.
const TEST_IP = "203.0.113.77";

let failures = 0;

function check(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? "PASS" : "FAIL"}  ${label}  actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`,
  );
}

// In the real shape: QB and six digits, no hyphen. These are looked
// up through the same normalisation a customer's typing goes through,
// so a fixture in the old QB-XXXXXX shape would simply not be found.
//
// The 99 block is reserved for this script. A seeded or hand-made
// booking landing on one of them would be a one in ten thousand
// coincidence, and cleanup() removes these four either way.
const PART_PAID_REF = "QB990001";
const FULLY_PAID_REF = "QB990002";
const CANCELLED_REF = "QB990003";
const PENDING_REF = "QB990004";
const UNKNOWN_REF = "QB990999";
const GUESS_PREFIX = "QB9901";

// Both halves of the budget: the address AND the reference. Clearing
// only the address left reference-keyed rows behind, and because the
// window is fifteen minutes they were still being counted on the NEXT
// run of this script, which failed somewhere different each time
// depending on how long ago the last run was.
const TEST_REF_PREFIXES = ["QB99"];

async function clearRateLimit() {
  await prisma.claimAttempt.deleteMany({
    where: {
      OR: [
        { key: { contains: TEST_IP } },
        ...TEST_REF_PREFIXES.map((prefix) => ({ key: { contains: prefix } })),
      ],
    },
  });
}

async function cleanup() {
  await prisma.payment.deleteMany({
    where: { booking: { customerName: TEST_NAME } },
  });
  await prisma.booking.deleteMany({ where: { customerName: TEST_NAME } });
  await clearRateLimit();
}

// Returns the raw text as well as the parsed body. Test 6 is about what
// is ON THE WIRE, not about what the page chose to render, so it has to
// look at the bytes.
async function lookup(bookingRef: string, phone: string) {
  const response = await fetch(`${BASE_URL}/api/bookings/balance`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": TEST_IP },
    body: JSON.stringify({ bookingRef, phone }),
  });
  const text = await response.text();
  return { status: response.status, text, body: JSON.parse(text) };
}

async function claimBalance(input: Record<string, unknown>) {
  const response = await fetch(`${BASE_URL}/api/payments/claim-balance`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": TEST_IP },
    body: JSON.stringify(input),
  });
  return { status: response.status, body: await response.json() };
}

async function makeBooking(params: {
  ref: string;
  status: "partial" | "paid" | "cancelled" | "pending";
  totalAmount: number;
  amountPaid: number;
  departureId: string;
}) {
  return prisma.booking.create({
    data: {
      bookingRef: params.ref,
      departureId: params.departureId,
      customerName: TEST_NAME,
      phone: PHONE,
      email: TEST_EMAIL,
      travellerCount: 1,
      travellerNames: [TEST_TRAVELLER],
      specialRequests: TEST_REQUESTS,
      totalAmount: params.totalAmount,
      amountPaid: params.amountPaid,
      status: params.status,
      // In the past, as verifyPayment leaves it on a confirmed booking.
      // Part of the point: the advance claim route would call this
      // expired and refuse it.
      expiresAt: new Date(Date.now() - 60 * 60 * 1000),
    },
    select: { id: true, bookingRef: true, expiresAt: true },
  });
}

async function main() {
  await cleanup();

  const departure = await prisma.departure.findFirst({
    where: { status: "open" },
    orderBy: { startDate: "asc" },
    select: { id: true, seatsConfirmed: true },
  });
  if (!departure) {
    throw new Error("No open departure to hang a test booking off. Run: npm run db:reset");
  }

  const partPaid = await makeBooking({
    ref: PART_PAID_REF,
    status: "partial",
    totalAmount: 10000,
    amountPaid: 4000,
    departureId: departure.id,
  });
  const fullyPaid = await makeBooking({
    ref: FULLY_PAID_REF,
    status: "paid",
    totalAmount: 8000,
    amountPaid: 8000,
    departureId: departure.id,
  });
  const cancelled = await makeBooking({
    ref: CANCELLED_REF,
    status: "cancelled",
    totalAmount: 9000,
    amountPaid: 3000,
    departureId: departure.id,
  });
  const stillPending = await makeBooking({
    ref: PENDING_REF,
    status: "pending",
    totalAmount: 7000,
    amountPaid: 0,
    departureId: departure.id,
  });

  console.log("--- 1. correct reference and correct phone ---");
  const good = await lookup(partPaid.bookingRef, PHONE);
  check("it answers 200", good.status, 200);
  check("the state is balance_due", good.body.state, "balance_due");
  check("the balance is computed server-side", good.body.booking?.balanceDueRupees, 6000);
  check("what she has paid is shown", good.body.booking?.amountPaidRupees, 4000);
  check("there is a UPI link", typeof good.body.upiLink === "string", true);
  check("the link carries the balance, not the total", good.body.upiLink?.includes("am=6000.00"), true);
  check("the link carries her reference", good.body.upiLink?.includes(`tr=${PART_PAID_REF}`), true);
  check("there is a QR", good.body.upiQrDataUrl?.startsWith("data:image/png"), true);
  check("the trip is named", typeof good.body.booking?.tripName === "string", true);
  check("the departure date is a string, not a timestamp", typeof good.body.booking?.departureDate, "string");

  await clearRateLimit();
  console.log("\n--- the same number typed differently is the same number ---");
  const spaced = await lookup(partPaid.bookingRef, "+91 90000 00777");
  check("+91 and spaces still match", spaced.body.state, "balance_due");
  const lowercaseRef = await lookup(PART_PAID_REF.toLowerCase(), PHONE);
  check("a lowercase reference still matches", lowercaseRef.body.state, "balance_due");

  // The three things somebody writing a reference down actually does:
  // keep the hyphen she remembers from an older message, put a space
  // in it, or write down only the digits.
  const hyphenated = await lookup("QB-990001", PHONE);
  check("a hyphen she remembered still matches", hyphenated.body.state, "balance_due");
  const spacedRef = await lookup("qb 99 00 01", PHONE);
  check("spaces in the reference still match", spacedRef.body.state, "balance_due");
  const digitsOnly = await lookup("990001", PHONE);
  check("the digits on their own still match", digitsOnly.body.state, "balance_due");

  await clearRateLimit();
  console.log("\n--- 2. a wrong phone is indistinguishable from a bad reference ---");
  const wrongPhone = await lookup(partPaid.bookingRef, "9000000111");
  const unknownRef = await lookup(UNKNOWN_REF, PHONE);
  check("a wrong phone gives 404", wrongPhone.status, 404);
  check("an unknown reference gives 404", unknownRef.status, 404);
  check("the two statuses are identical", wrongPhone.status === unknownRef.status, true);
  check("the two bodies are byte for byte identical", wrongPhone.text === unknownRef.text, true);
  // The byte-for-byte check above is the real proof. This one is
  // about the WORDING: the sentence has to blame the pair, so that a
  // customer who mistyped either one knows to look at both, and so
  // that nobody is ever tempted to "helpfully" split it in two later.
  check(
    "the message blames the pair, never one half",
    /reference and phone/i.test(wrongPhone.body.error ?? ""),
    true,
  );
  const malformed = await lookup("!!", "nonsense");
  check("a malformed request gives the same body too", malformed.text === unknownRef.text, true);

  await clearRateLimit();
  console.log("\n--- 3. rate limit: five attempts, then a cooldown ---");
  const statuses: number[] = [];
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const response = await lookup(GUESS_PREFIX + (10 + attempt), PHONE);
    statuses.push(response.status);
  }
  check("the first five are allowed through", statuses.slice(0, 5), [404, 404, 404, 404, 404]);
  check("the sixth is blocked", statuses[5], 429);
  const blockedGood = await lookup(partPaid.bookingRef, PHONE);
  check("and a CORRECT lookup is blocked too, so guessing cannot be hidden", blockedGood.status, 429);

  await clearRateLimit();
  console.log("\n--- 4. a fully paid booking offers no payment ---");
  const paid = await lookup(fullyPaid.bookingRef, PHONE);
  check("it answers 200", paid.status, 200);
  check("the state is fully_paid", paid.body.state, "fully_paid");
  check("there is no UPI link", paid.body.upiLink, undefined);
  check("there is no QR", paid.body.upiQrDataUrl, undefined);
  check("the balance it reports is zero", paid.body.booking?.balanceDueRupees, 0);

  await clearRateLimit();
  console.log("\n--- 5. a cancelled booking offers no payment ---");
  const dead = await lookup(cancelled.bookingRef, PHONE);
  check("it answers 200", dead.status, 200);
  check("the state is closed", dead.body.state, "closed");
  check("there is no UPI link", dead.body.upiLink, undefined);
  check("and no booking at all is returned", dead.body.booking, undefined);

  await clearRateLimit();
  console.log("\n--- and a booking whose first payment is unverified ---");
  const unverified = await lookup(stillPending.bookingRef, PHONE);
  check("the state is awaiting_first_payment", unverified.body.state, "awaiting_first_payment");
  check("there is no UPI link for the whole price", unverified.body.upiLink, undefined);
  check("and no booking is returned", unverified.body.booking, undefined);

  await clearRateLimit();
  console.log("\n--- 6. the RESPONSE BODY leaks nothing, not just the page ---");
  const wire = await lookup(partPaid.bookingRef, PHONE);
  check("no customer name", wire.text.includes(TEST_NAME), false);
  check("no traveller names", wire.text.includes(TEST_TRAVELLER), false);
  check("no email", wire.text.includes(TEST_EMAIL), false);
  check("no special requests", wire.text.includes(TEST_REQUESTS), false);
  check("her phone is not echoed back", wire.text.includes(PHONE), false);
  check("no database ids", wire.text.includes(partPaid.id), false);
  check(
    "only the five fields the view type allows",
    Object.keys(wire.body.booking).sort(),
    ["amountPaidRupees", "balanceDueRupees", "bookingRef", "departureDate", "tripName"],
  );
  check("and the envelope carries nothing else", Object.keys(wire.body).sort(), [
    "booking",
    "state",
    "upiLink",
    "upiQrDataUrl",
  ]);

  await clearRateLimit();
  console.log("\n--- claiming the balance ---");
  const seatsBefore = await prisma.departure.findUniqueOrThrow({
    where: { id: departure.id },
    select: { seatsConfirmed: true },
  });

  const wrongPhoneClaim = await claimBalance({
    bookingRef: partPaid.bookingRef,
    phone: "9000000111",
    upiRef: "111111111111",
  });
  check("a claim with the wrong phone is refused", wrongPhoneClaim.status, 404);
  check("with the same sentence as a bad reference", wrongPhoneClaim.body.error, unknownRef.body.error);

  const claim = await claimBalance({
    bookingRef: partPaid.bookingRef,
    phone: PHONE,
    upiRef: "222222222222",
  });
  check("a claim with both right is accepted", claim.status, 200);
  check("for the amount the server computed", claim.body.amountClaimedRupees, 6000);

  const afterClaim = await prisma.booking.findUniqueOrThrow({
    where: { bookingRef: partPaid.bookingRef },
    select: { status: true, expiresAt: true, amountPaid: true },
  });
  // The whole reason this is not /api/payments/claim. That route sets
  // payment_claimed, which is a HOLDING status, and this booking
  // already owns a confirmed seat.
  check("the booking status is UNCHANGED", afterClaim.status, "partial");
  check("the hold is UNCHANGED", afterClaim.expiresAt.getTime(), partPaid.expiresAt.getTime());
  check("no money has moved", afterClaim.amountPaid, 4000);

  const seatsAfter = await prisma.departure.findUniqueOrThrow({
    where: { id: departure.id },
    select: { seatsConfirmed: true },
  });
  check("NO SEAT WAS TAKEN by a claim", seatsAfter.seatsConfirmed, seatsBefore.seatsConfirmed);

  const row = await prisma.payment.findFirstOrThrow({
    where: { booking: { bookingRef: partPaid.bookingRef } },
    select: { amount: true, amountReceived: true, status: true, upiRef: true },
  });
  check("the payment row asks for the balance", row.amount, 6000);
  check("amountReceived is null until an admin reads the statement", row.amountReceived, null);
  check("it is queued as claimed, not verified", row.status, "claimed");
  check("the UTR is recorded", row.upiRef, "222222222222");

  const second = await claimBalance({
    bookingRef: partPaid.bookingRef,
    phone: PHONE,
    upiRef: "333333333333",
  });
  check("a second claim while one is unchecked is refused", second.status, 409);

  const onPaid = await claimBalance({
    bookingRef: fullyPaid.bookingRef,
    phone: PHONE,
    upiRef: "444444444444",
  });
  check("a fully paid booking cannot be claimed against", onPaid.status, 404);

  const onCancelled = await claimBalance({
    bookingRef: cancelled.bookingRef,
    phone: PHONE,
    upiRef: "555555555555",
  });
  check("a cancelled booking cannot be claimed against", onCancelled.status, 404);

  console.log("");
  if (failures > 0) {
    console.log(`${failures} CHECK(S) FAILED`);
    process.exitCode = 1;
  } else {
    console.log("ALL CHECKS PASSED");
  }
}

main()
  .catch((error) => {
    console.error("The balance lookup check could not run:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await cleanup();
    await prisma.$disconnect();
  });
