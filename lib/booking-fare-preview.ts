// What the booking FORM shows before the server is asked.
//
// One job: turn a half-filled form row into the question "will this
// child be charged?". The answer has to match what
// lib/booking-pricing.ts will decide, so the rule itself is imported
// from there rather than written again. Only the handling of a
// half-typed age lives here, and that is a form concern rather than a
// money one, which is why it is not in that file.
//
// Nothing here decides what anybody PAYS. The server recomputes the
// charge from the Departure row on every request; this is the figure
// on screen while she is still filling the form in.

import { childTravelsFree } from "@/lib/booking-pricing";

// The form keeps the age as a STRING so the box can be empty while
// somebody is still typing.
//
// A BLANK OR HALF-TYPED AGE COUNTS AS PAYING, deliberately. Treating
// it as free would show a low total that climbs as she types the real
// age, and a price that goes up while somebody fills in a form reads
// as a trick. This way it can only ever come down.
export function childPaysFare(child: { age: string }): boolean {
  if (child.age.trim() === "") {
    return true;
  }

  const age = Number(child.age);
  if (!Number.isInteger(age) || age < 0) {
    return true;
  }

  return !childTravelsFree(age);
}

// How many of the children on the form will be charged. The rest take
// their seats and pay nothing.
export function countPayingChildren(childRows: { age: string }[]): number {
  return childRows.filter(childPaysFare).length;
}
