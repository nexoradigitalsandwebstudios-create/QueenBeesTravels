// Rule 1 in isolation: the charge is a function of the Departure row,
// the adult count and the children's AGES, and nothing else can reach
// it.
//
// No network, no database. Run with: npm run check:booking-pricing

import { computeBookingCharge } from "../lib/booking-pricing";
import { rupeesToPaise } from "../lib/money";

let failures = 0;

function check(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}  actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`);
}

function checkThrows(label: string, run: () => unknown) {
  try {
    run();
    failures += 1;
    console.log(`FAIL  ${label}  (expected it to throw, it did not)`);
  } catch {
    console.log(`PASS  ${label}  (threw as expected)`);
  }
}

// A departure that takes children, and one that does not.
const departure = {
  pricePerPerson: 9400,
  advanceAmount: 3000,
  childPricePerPerson: 5200,
  childAdvanceAmount: 1500,
};
const adultsOnly = {
  pricePerPerson: 9400,
  advanceAmount: 3000,
  childPricePerPerson: null,
  childAdvanceAmount: null,
};

// --- adults only -----------------------------------------------------
check("one adult", computeBookingCharge({ ...departure, adultCount: 1, childAges: [] }), { totalAmount: 9400, advanceDue: 3000 });
check("three adults", computeBookingCharge({ ...departure, adultCount: 3, childAges: [] }), { totalAmount: 28200, advanceDue: 9000 });
check("a departure with no child price still serves adults", computeBookingCharge({ ...adultsOnly, adultCount: 2, childAges: [] }), { totalAmount: 18800, advanceDue: 6000 });

// --- children --------------------------------------------------------
check(
  "two adults and one child",
  computeBookingCharge({ ...departure, adultCount: 2, childAges: [8] }),
  { totalAmount: 9400 * 2 + 5200, advanceDue: 3000 * 2 + 1500 },
);
check(
  "one adult and three children",
  computeBookingCharge({ ...departure, adultCount: 1, childAges: [8, 8, 8] }),
  { totalAmount: 9400 + 5200 * 3, advanceDue: 3000 + 1500 * 3 },
);
check(
  "a child is cheaper than an adult, so the party total drops",
  computeBookingCharge({ ...departure, adultCount: 1, childAges: [8] }).totalAmount <
    computeBookingCharge({ ...departure, adultCount: 2, childAges: [] }).totalAmount,
  true,
);

// --- five and under travels free -------------------------------------
// The client's rule, and gender has nothing to do with it: this
// function never sees a gender at all.
check(
  "a five year old is free",
  computeBookingCharge({ ...departure, adultCount: 2, childAges: [5] }),
  { totalAmount: 18800, advanceDue: 6000 },
);
check(
  "so is a newborn",
  computeBookingCharge({ ...departure, adultCount: 1, childAges: [0] }),
  { totalAmount: 9400, advanceDue: 3000 },
);
check(
  "six is the first age that pays",
  computeBookingCharge({ ...departure, adultCount: 1, childAges: [6] }),
  { totalAmount: 14600, advanceDue: 4500 },
);
check(
  "a mixed brood pays for the older ones only",
  computeBookingCharge({ ...departure, adultCount: 2, childAges: [3, 5, 6, 10] }),
  { totalAmount: 18800 + 5200 * 2, advanceDue: 6000 + 1500 * 2 },
);
check(
  "a party of free children costs what the adults cost",
  computeBookingCharge({ ...departure, adultCount: 1, childAges: [1, 2, 3, 4, 5] }),
  { totalAmount: 9400, advanceDue: 3000 },
);

// FREE IS ABOUT THE FARE, NOT THE SEAT, and the proof of that is
// elsewhere: travellerCount still counts her, so this function is
// never told she exists except through her age. check:child-booking
// is what holds the seat half of it up.

// A departure that does not take children does not take free ones
// either. The null is a statement about the trip, not about money.
checkThrows(
  "a free child on a departure with no child price is still refused",
  () => computeBookingCharge({ ...adultsOnly, adultCount: 1, childAges: [4] }),
);

// --- the structural form of rule 1 -----------------------------------
// The signature has no price parameter a request body could use. Extra
// keys are simply not read, including ones named after the fields a
// forged request would most like to set.
const hostile = {
  ...departure,
  adultCount: 2,
  childAges: [],
  amount: 1,
  totalAmount: 1,
  advanceDue: 1,
  pricePerPerson_: 1,
  childPrice: 1,
};
check("extra keys on the input change nothing", computeBookingCharge(hostile), { totalAmount: 18800, advanceDue: 6000 });

// --- refusals --------------------------------------------------------
checkThrows("fractional price rejected", () => computeBookingCharge({ ...departure, pricePerPerson: 100.5, advanceAmount: 50, adultCount: 1, childAges: [] }));
checkThrows("negative price rejected", () => computeBookingCharge({ ...departure, pricePerPerson: -100, advanceAmount: 0, adultCount: 1, childAges: [] }));
checkThrows("zero adults rejected", () => computeBookingCharge({ ...departure, adultCount: 0, childAges: [8, 8] }));
checkThrows("fractional adult count rejected", () => computeBookingCharge({ ...departure, adultCount: 1.5, childAges: [] }));
checkThrows("a negative child age rejected", () => computeBookingCharge({ ...departure, adultCount: 1, childAges: [-1] }));
checkThrows("an age above the child limit rejected, it belongs in adultCount", () => computeBookingCharge({ ...departure, adultCount: 1, childAges: [11] }));
checkThrows("a fractional child age rejected", () => computeBookingCharge({ ...departure, adultCount: 1, childAges: [4.5] }));
checkThrows("advance larger than the trip rejected", () => computeBookingCharge({ ...departure, pricePerPerson: 1000, advanceAmount: 5000, adultCount: 1, childAges: [] }));
checkThrows("child advance larger than the child price rejected", () => computeBookingCharge({ ...departure, childPricePerPerson: 1000, childAdvanceAmount: 5000, adultCount: 1, childAges: [8] }));
checkThrows("fractional child price rejected", () => computeBookingCharge({ ...departure, childPricePerPerson: 500.5, adultCount: 1, childAges: [8] }));

// A departure with no child price must REFUSE children, not price them
// at zero. Free children would be the expensive kind of silent bug.
checkThrows("children on a departure with no child price rejected", () => computeBookingCharge({ ...adultsOnly, adultCount: 1, childAges: [8] }));

// --- rule 7 ----------------------------------------------------------
const charge = computeBookingCharge({ ...departure, adultCount: 2, childAges: [] });
check("advance converts to exact paise", rupeesToPaise(charge.advanceDue), 600000);
check("the stored figure stays in rupees", charge.advanceDue, 6000);

const mixed = computeBookingCharge({ ...departure, adultCount: 2, childAges: [8, 8] });
check("a mixed party's advance is still a whole rupee integer", Number.isInteger(mixed.advanceDue), true);
check("a mixed party's advance converts exactly", rupeesToPaise(mixed.advanceDue), (3000 * 2 + 1500 * 2) * 100);

console.log(failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
