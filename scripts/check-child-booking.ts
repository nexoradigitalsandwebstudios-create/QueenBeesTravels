// Children on a booking, end to end against the real route.
//
// Start the dev server first, then:
//
//     npm run check:child-booking
//
// Children are priced differently from adults and still take a seat
// each, so this covers the two ways that can go wrong: charging the
// wrong amount, and letting a coach fill past its capacity because
// somebody brought kids.
//
// Five and under travels FREE, and that makes the second way worse
// rather than better. A free child is the one somebody is most
// tempted to leave out of the seat count, and a coach with more
// bodies than seats is discovered at the pickup point on the morning
// of the trip. Section 3 below is the whole reason this file exists.
//
// It picks its departure by SHAPE, never by slug, and puts every price
// it touched back afterwards.

import "dotenv/config";

import { prisma } from "../lib/prisma";
import { getAvailabilityForDepartures } from "../lib/availability";
import { FREE_CHILD_AGE_LIMIT, MAX_CHILD_AGE } from "../lib/constants";

const BASE_URL = process.env.CHECK_BASE_URL ?? "http://localhost:3000";
const TEST_NAME = "Child Booking Check";

const CHILD_PRICE = 600;
const CHILD_ADVANCE = 200;

let failures = 0;

function check(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? "PASS" : "FAIL"}  ${label}  actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`,
  );
}

async function post(body: unknown) {
  const response = await fetch(`${BASE_URL}/api/bookings`, {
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
}

async function roomyDepartureId(seatsNeeded: number) {
  const candidates = await prisma.departure.findMany({
    where: { status: "open", startDate: { gte: new Date() } },
    orderBy: { startDate: "asc" },
    select: { id: true },
  });
  const availability = await getAvailabilityForDepartures(
    candidates.map((candidate) => candidate.id),
  );
  const roomy = candidates.find(
    (candidate) =>
      (availability.get(candidate.id)?.availableSeats ?? 0) >= seatsNeeded,
  );
  if (!roomy) {
    throw new Error(
      `No open departure has ${seatsNeeded} free seats. Run: npm run db:reset`,
    );
  }
  return roomy.id;
}

function customer(extra: Record<string, unknown>) {
  return {
    customerName: TEST_NAME,
    phone: "9000000088",
    travellerNames: [],
    ...extra,
  };
}

async function main() {
  await cleanup();

  const departureId = await roomyDepartureId(3);
  const before = await prisma.departure.findUniqueOrThrow({
    where: { id: departureId },
  });
  const seatsBefore =
    (await getAvailabilityForDepartures([departureId])).get(departureId)
      ?.availableSeats ?? 0;

  // --- 1. a departure with no child price REFUSES children ----------
  await prisma.departure.update({
    where: { id: departureId },
    data: { childPricePerPerson: null, childAdvanceAmount: null },
  });

  const refused = await post(
    customer({
      departureId,
      travellerCount: 2,
      children: [{ name: "Meera", age: 6, gender: "girl" }],
    }),
  );
  check("no child price set, children refused", refused.status, 409);
  check(
    "and it says what to do",
    typeof refused.json.error === "string" && refused.json.error.length > 10,
    true,
  );

  // --- 2. with a child price, the booking is priced correctly -------
  await prisma.departure.update({
    where: { id: departureId },
    data: {
      childPricePerPerson: CHILD_PRICE,
      childAdvanceAmount: CHILD_ADVANCE,
    },
  });

  const created = await post(
    customer({
      departureId,
      travellerCount: 3,
      travellerNames: ["Second Adult"],
      children: [
        { name: "Meera", age: 6, gender: "girl" },
        { name: "Arjun", age: 9, gender: "boy" },
      ],
    }),
  );

  check("the booking was accepted", created.status, 200);

  const booking = await prisma.booking.findFirst({
    where: { customerName: TEST_NAME },
    include: { children: { orderBy: { createdAt: "asc" } } },
  });

  check("a booking was written", booking !== null, true);

  if (booking) {
    const adults = booking.travellerCount - booking.childCount;
    check("travellerCount counts everybody", booking.travellerCount, 3);
    check("childCount is the number of children", booking.childCount, 2);
    check("so there is one adult", adults, 1);
    check(
      "total is adults at the adult price plus children at the child price",
      booking.totalAmount,
      before.pricePerPerson * 1 + CHILD_PRICE * 2,
    );
    check("both children were stored", booking.children.length, 2);
    check(
      "with their names, ages and genders",
      booking.children.map((child) => `${child.name}/${child.age}/${child.gender}`),
      ["Meera/6/girl", "Arjun/9/boy"],
    );

    // The whole point of counting children as seats.
    const seatsNow =
      (await getAvailabilityForDepartures([departureId])).get(departureId)
        ?.availableSeats ?? 0;
    check(
      "all three held a seat, children included",
      seatsBefore - seatsNow,
      3,
    );
  }

  await cleanup();

  // --- 3. five and under is free, and still takes a seat ------------
  //
  // Both halves in one booking, because they are one rule read two
  // ways: she costs nothing AND she is on the coach.
  // Three travellers, not four: the departure is only picked for
  // having three seats free, and asking for a fourth made this fail
  // as not_enough_seats, which looks exactly like a pricing bug.
  const withFree = await post(
    customer({
      departureId,
      travellerCount: 3,
      children: [
        { name: "Baby", age: 1, gender: "boy" },
        { name: "Devika", age: FREE_CHILD_AGE_LIMIT + 1, gender: "girl" },
      ],
    }),
  );
  check("a party with free children is accepted", withFree.status, 200);

  const freeBooking = await prisma.booking.findFirst({
    where: { customerName: TEST_NAME },
    include: { children: { orderBy: { createdAt: "asc" } } },
  });

  if (freeBooking) {
    check(
      `only the child over ${FREE_CHILD_AGE_LIMIT} is charged`,
      freeBooking.totalAmount,
      before.pricePerPerson * 1 + CHILD_PRICE * 1,
    );
    check(
      "and the advance skips the free ones too",
      withFree.json.amountDueRupees,
      before.advanceAmount * 1 + CHILD_ADVANCE * 1,
    );
    check("both children are recorded", freeBooking.children.length, 2);
    check("including the free one", freeBooking.childCount, 2);

    // THE ONE THAT MATTERS. Free is about the fare, never the seat.
    const seatsNow =
      (await getAvailabilityForDepartures([departureId])).get(departureId)
        ?.availableSeats ?? 0;
    check(
      "all three held a seat, the free child included",
      seatsBefore - seatsNow,
      3,
    );
  }

  await cleanup();

  // A departure that does not take children does not take free ones
  // either: the null is a statement about the trip, not about money.
  await prisma.departure.update({
    where: { id: departureId },
    data: { childPricePerPerson: null, childAdvanceAmount: null },
  });
  const freeOnAdultsOnly = await post(
    customer({
      departureId,
      travellerCount: 2,
      children: [{ name: "Baby", age: 2, gender: "girl" }],
    }),
  );
  check(
    "a free child on a departure with no child price is still refused",
    freeOnAdultsOnly.status,
    409,
  );
  await prisma.departure.update({
    where: { id: departureId },
    data: {
      childPricePerPerson: CHILD_PRICE,
      childAdvanceAmount: CHILD_ADVANCE,
    },
  });
  await cleanup();

  // --- 4. an age over the limit is refused --------------------------
  const tooOld = await post(
    customer({
      departureId,
      travellerCount: 2,
      children: [{ name: "Teenager", age: MAX_CHILD_AGE + 1, gender: "boy" }],
    }),
  );
  check(`age over ${MAX_CHILD_AGE} refused`, tooOld.status, 400);

  // --- 5. a party of children with no adult is refused --------------
  const noAdult = await post(
    customer({
      departureId,
      travellerCount: 1,
      children: [{ name: "Alone", age: 7, gender: "girl" }],
    }),
  );
  check("a booking with no adult refused", noAdult.status, 400);

  // --- put the departure back ---------------------------------------
  await cleanup();
  await prisma.departure.update({
    where: { id: departureId },
    data: {
      childPricePerPerson: before.childPricePerPerson,
      childAdvanceAmount: before.childAdvanceAmount,
    },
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
