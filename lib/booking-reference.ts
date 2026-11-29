// Booking references.
//
// A reference is what a customer reads out on WhatsApp, types into the
// balance page and quotes down a phone line, and what the client
// searches for in the admin. It is not a security token: knowing one
// must never grant access to anything.
//
// THE SHAPE IS "QB" AND SIX DIGITS, no hyphen: QB482913.
//
// It used to be QB-7F3K2M, six characters from a 27 letter alphabet
// with the confusable ones left out. That solved the wrong problem.
// The client's customers include women in their sixties and seventies
// booking on a phone, and for them the hard part was never telling O
// from 0: it was that a mixed code makes you hunt for the letter keys,
// switch the keyboard back to numbers, and then read "G, H, J" aloud
// to somebody who hears "J, H, A".
//
// Digits after the prefix mean the whole thing is on one keyboard, it
// is unambiguous read aloud in Malayalam or English, and there is no
// case to get wrong. The two letters stay because they are what make
// it recognisable as a Queen Bees reference rather than a stray number
// in a WhatsApp thread.
//
// The hyphen is gone because the client asked, and because it was one
// more thing to get wrong: it is the character people leave out, and
// leaving it out used to mean the booking could not be found. Input is
// normalised now, so it no longer can.

import crypto from "node:crypto";

import { prisma } from "@/lib/prisma";
import { BOOKING_REF_PREFIX } from "@/lib/constants";

const REFERENCE_LENGTH = 6;

// How many times to look for an unused one before giving up. Six
// digits is a million references, so the first pick is free until the
// client has thousands of bookings and still almost free after that.
const MAX_ATTEMPTS = 8;

// crypto.randomInt rather than Math.random: not because a reference is
// secret, but because Math.random can repeat across processes started
// in the same millisecond, and two customers quoting the same
// reference is a confusing support call.
function randomReference(): string {
  let code = "";
  for (let index = 0; index < REFERENCE_LENGTH; index += 1) {
    code += String(crypto.randomInt(0, 10));
  }
  return `${BOOKING_REF_PREFIX}${code}`;
}

// Everything a customer types, reduced to what is actually stored.
//
// "qb 482913", "QB-482913" and "qb482913" are all the same booking.
// She will write it down with the hyphen she remembers from an older
// message, or with a space, or in lower case, and none of that should
// be the difference between finding her booking and being told it does
// not exist.
//
// Bare digits get the prefix put back, so "482913" finds QB482913.
// Plenty of people will write down only the part that changes, and
// there is nothing to be ambiguous with: every reference this site has
// ever issued starts with QB.
//
// Used on every path where a reference arrives from outside, and
// NOWHERE on the way in to the database: the generator builds a
// reference that is already in this shape, so this function only ever
// has to forgive, never to decide what gets stored.
export function normaliseBookingReference(raw: string): string {
  const tidied = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");

  if (tidied.length === REFERENCE_LENGTH && /^\d+$/.test(tidied)) {
    return `${BOOKING_REF_PREFIX}${tidied}`;
  }

  return tidied;
}

// A reference nothing else is using.
//
// This checks the database, which is why it is async and why this file
// imports prisma. The old version did not, and said in a comment that
// the caller handled a collision; the caller did not, so a duplicate
// would have surfaced as a 500 on somebody's booking screen. With a
// 387 million code alphabet that never happened. With a million it
// would, eventually, so the claim in the comment is now true.
//
// The unique constraint on the column is still the real guard: two
// requests can pick the same unused reference in the same instant and
// one of them will lose at the insert. This only makes that rare
// enough not to matter.
export async function generateBookingReference(): Promise<string> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const reference = randomReference();
    const taken = await prisma.booking.findUnique({
      where: { bookingRef: reference },
      select: { id: true },
    });
    if (!taken) {
      return reference;
    }
    console.warn(`[booking] reference ${reference} is taken, picking another`);
  }

  throw new Error(
    `Could not find an unused booking reference in ${MAX_ATTEMPTS} attempts. That should be impossible with ${REFERENCE_LENGTH} digits unless the Booking table is enormous or the random source is broken.`,
  );
}
