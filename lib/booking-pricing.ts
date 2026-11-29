// What a booking costs.
//
// Pulled out of the booking route so it can be tested without a network
// call to Razorpay.
//
// This is rule 1 in one function. Every number that decides what
// somebody is CHARGED comes from a Departure row read server-side:
// there is no price parameter here that a request body could reach.
// Who is travelling does come from the request, as it always has, and
// the route validates it before calling this. That is the honest
// split: the customer says who is coming and how old they are, the
// database says what each of them costs.
//
// Everything is whole rupees. Paise appear only at the Razorpay call.

import { FREE_CHILD_AGE_LIMIT, MAX_CHILD_AGE } from "@/lib/constants";

// Five and under travels free, girl or boy alike.
//
// Exported because three places have to agree about it and only one
// of them is this file: the booking form shows the price before it is
// charged, the children fields say which rows are free, and this
// function does the arithmetic. A second copy of `age <= 5` in a
// component is how a form ends up quoting a figure the server will
// not charge.
export function childTravelsFree(age: number): boolean {
  return age <= FREE_CHILD_AGE_LIMIT;
}

export type BookingCharge = {
  // What the whole trip costs for this party.
  totalAmount: number;
  // What they pay now to hold the seats.
  advanceDue: number;
};

function requireMoney(label: string, value: number) {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(
      `Departure has an invalid ${label}: ${value}. Money is stored as whole rupees.`,
    );
  }
}

export function computeBookingCharge(params: {
  // From the Departure row.
  pricePerPerson: number;
  advanceAmount: number;
  // Null means this departure does not take children. That is not the
  // same as taking them free, so a booking with children is refused
  // rather than priced at zero.
  childPricePerPerson: number | null;
  childAdvanceAmount: number | null;
  // From the request, already validated by the route.
  adultCount: number;
  // ONE AGE PER CHILD, not a count.
  //
  // It used to be a count, and a count cannot express the fare any
  // more: five and under is free and six to ten is not. Passing both
  // a total and a free total would be two numbers that have to agree,
  // which is the thing this file exists to avoid. The ages ARE the
  // split, so nothing can disagree with them.
  childAges: number[];
}): BookingCharge {
  const {
    pricePerPerson,
    advanceAmount,
    childPricePerPerson,
    childAdvanceAmount,
    adultCount,
    childAges,
  } = params;

  if (!Array.isArray(childAges)) {
    throw new Error("childAges must be an array, one entry per child.");
  }

  const childCount = childAges.length;

  // A failure in any of these means a Departure row is wrong, not that
  // a customer sent something odd. Failing loudly beats charging a
  // number nobody meant.
  requireMoney("pricePerPerson", pricePerPerson);
  requireMoney("advanceAmount", advanceAmount);

  if (advanceAmount > pricePerPerson) {
    throw new Error(
      `Departure advanceAmount (${advanceAmount}) is more than pricePerPerson (${pricePerPerson}). Refusing to charge an advance larger than the trip.`,
    );
  }

  if (!Number.isInteger(adultCount) || adultCount < 1) {
    throw new Error(
      `Invalid adultCount: ${adultCount}. Every booking needs at least one adult travelling.`,
    );
  }

  for (const age of childAges) {
    if (!Number.isInteger(age) || age < 0 || age > MAX_CHILD_AGE) {
      throw new Error(
        `Invalid child age: ${age}. A child is 0 to ${MAX_CHILD_AGE}; anyone older pays the adult fare and belongs in adultCount.`,
      );
    }
  }

  // Free children are counted because they still need a departure
  // that takes children at all, and still take a seat. They are then
  // left out of the arithmetic, which is the whole of the rule.
  const payingChildCount = childAges.filter(
    (age) => !childTravelsFree(age),
  ).length;

  if (childCount === 0) {
    return {
      totalAmount: pricePerPerson * adultCount,
      advanceDue: advanceAmount * adultCount,
    };
  }

  // Checked for EVERY child, including the free ones. A null child
  // price means this departure does not take children at all, which
  // is a statement about the trip rather than about money: a
  // four year old on an adults-only trek is still a four year old on
  // an adults-only trek, and charging her nothing does not change it.
  if (childPricePerPerson === null || childAdvanceAmount === null) {
    throw new Error(
      `This departure has no child price set, so it does not take children. Set childPricePerPerson and childAdvanceAmount on the departure in the admin, or book adults only.`,
    );
  }

  // Checked BEFORE the all-free shortcut below, not after. A broken
  // Departure row is broken whoever happens to be travelling today,
  // and a party of toddlers is no reason to stop looking at it.
  requireMoney("childPricePerPerson", childPricePerPerson);
  requireMoney("childAdvanceAmount", childAdvanceAmount);

  if (childAdvanceAmount > childPricePerPerson) {
    throw new Error(
      `Departure childAdvanceAmount (${childAdvanceAmount}) is more than childPricePerPerson (${childPricePerPerson}). Refusing to charge an advance larger than the trip.`,
    );
  }

  // Every child on this booking is five or under. They take their
  // seats and pay nothing, so the party costs what the adults cost.
  if (payingChildCount === 0) {
    return {
      totalAmount: pricePerPerson * adultCount,
      advanceDue: advanceAmount * adultCount,
    };
  }

  return {
    totalAmount:
      pricePerPerson * adultCount + childPricePerPerson * payingChildCount,
    advanceDue:
      advanceAmount * adultCount + childAdvanceAmount * payingChildCount,
  };
}
