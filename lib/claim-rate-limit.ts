// Rate limiting the payment claim endpoint.
//
// RULE 6. Claiming a payment costs nothing and holds a seat for two
// days, so without a limit somebody can sit there firing twelve digit
// numbers at it until one happens to match a real payment somebody else
// made. The unique upiRef stops the duplicate succeeding; this stops
// the guessing being free.
//
// Backed by a table rather than a counter in memory, because this runs
// on a host that may start several instances and discard them freely.
// An in-memory limit there resets constantly and protects nothing. The
// rows also leave a trail an admin can look at afterwards.

import "server-only";

import { prisma } from "@/lib/prisma";

const WINDOW_MINUTES = 10;
// Per key, per window. A woman typing her UTR gets it wrong once or
// twice; nobody legitimate needs six goes in ten minutes.
const MAX_ATTEMPTS = 5;

// The balance lookup at /booking/balance guesses at a DIFFERENT thing:
// a reference paired with a phone number, rather than a UTR. It gets
// its own window and, through its own key prefix, its own budget, so a
// customer who has just looked her booking up still has all five goes
// at typing her UTR.
export const BALANCE_LOOKUP_LIMIT = { windowMinutes: 15, maxAttempts: 5 };

export type RateLimitOptions = {
  windowMinutes: number;
  maxAttempts: number;
};

const DEFAULT_LIMIT: RateLimitOptions = {
  windowMinutes: WINDOW_MINUTES,
  maxAttempts: MAX_ATTEMPTS,
};

export type RateLimitVerdict =
  | { allowed: true }
  | { allowed: false; key: string; retryAfterMinutes: number };

// Every key is checked, so one booking cannot be hammered from many
// addresses and one address cannot work through many bookings.
export async function checkClaimRateLimit(
  keys: string[],
  limit: RateLimitOptions = DEFAULT_LIMIT,
): Promise<RateLimitVerdict> {
  const since = new Date(Date.now() - limit.windowMinutes * 60 * 1000);

  for (const key of keys) {
    const attempts = await prisma.claimAttempt.count({
      where: { key, createdAt: { gt: since } },
    });

    if (attempts >= limit.maxAttempts) {
      console.warn(
        `[claim] rate limited: ${key} has made ${attempts} attempts in ${limit.windowMinutes} minutes`,
      );
      return { allowed: false, key, retryAfterMinutes: limit.windowMinutes };
    }
  }

  return { allowed: true };
}

// Recorded BEFORE the claim is processed, so a failed attempt counts
// too. Counting only successes would leave guessing unlimited, which is
// exactly the thing being guarded against.
export async function recordClaimAttempt(keys: string[]): Promise<void> {
  await prisma.claimAttempt.createMany({
    data: keys.map((key) => ({ key })),
  });
}

// Old rows are worthless once their window has passed, and this table
// is written to on every attempt. Swept here rather than by a cron,
// which this project has nowhere to run.
export async function sweepOldClaimAttempts(): Promise<void> {
  // Six times the LONGEST window any caller uses, so a sweep triggered
  // by the claim route cannot delete rows the balance lookup's longer
  // window still needs to count.
  const longestWindow = Math.max(WINDOW_MINUTES, BALANCE_LOOKUP_LIMIT.windowMinutes);
  const cutoff = new Date(Date.now() - longestWindow * 60 * 1000 * 6);
  await prisma.claimAttempt.deleteMany({ where: { createdAt: { lt: cutoff } } });
}
