// Rate limiting the admin sign-in.
//
// This is the door to every customer's name, phone number and travel
// dates, and until now it accepted guesses as fast as they arrived.
// The development credential being `admin` / `admin` made that the
// difference between a locked door and no door at all.
//
// Backed by the ClaimAttempt table rather than a counter in memory,
// for the same reason lib/claim-rate-limit is: this runs on a host
// that may start several instances and discard them freely, where an
// in-memory limit resets constantly and protects nothing.
//
// IT SHARES THAT TABLE, under a `login:` prefix. The table is two
// columns, a key and a timestamp, and is already swept; a second
// table of the same shape would be a schema change to production for
// no behaviour. The name is now narrower than its contents, which is
// the price.

import "server-only";

import { prisma } from "@/lib/prisma";

const WINDOW_MINUTES = 15;

// Ten FAILURES, not ten attempts. Nobody signing in to her own
// dashboard mistypes her password ten times in a quarter of an hour,
// and the one person this has to never inconvenience is her.
const MAX_FAILURES = 10;

// KEYED BY ADDRESS ONLY, never by the email somebody typed, and that
// is a deliberate trade rather than an oversight.
//
// There is ONE admin account. A limit keyed by account would mean
// anybody who can reach the login page can lock the owner out of her
// own business by posting the wrong password ten times, from
// anywhere, while she is standing at a pickup point with a coach
// waiting. That is a denial of service with no skill required, and it
// hurts the only person who can fix it.
//
// Keyed by address, the realistic attack is what it stops: a scanner
// working through a password list from one host. A distributed attack
// gets past it, which is why the honest answer to that threat is a
// password worth guessing at, not a cleverer counter here.
function addressKey(request: Request): string {
  // Behind a proxy the socket address is the proxy, so the forwarded
  // header is the only thing identifying the caller. Spoofable; see
  // above for why that is tolerable here.
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const first = forwarded.split(",")[0]?.trim();
  return `login:ip:${first || "unknown"}`;
}

export type LoginRateVerdict =
  | { allowed: true }
  | { allowed: false; retryAfterMinutes: number };

export async function checkLoginRateLimit(
  request: Request,
): Promise<LoginRateVerdict> {
  const key = addressKey(request);
  const since = new Date(Date.now() - WINDOW_MINUTES * 60 * 1000);

  const failures = await prisma.claimAttempt.count({
    where: { key, createdAt: { gt: since } },
  });

  if (failures >= MAX_FAILURES) {
    console.warn(
      `[admin] rate limited: ${key} has failed ${failures} sign-ins in ${WINDOW_MINUTES} minutes`,
    );
    return { allowed: false, retryAfterMinutes: WINDOW_MINUTES };
  }

  return { allowed: true };
}

// Only FAILURES are recorded, which is the whole reason a real admin
// never meets this. Recording every attempt the way the claim limiter
// does would lock her out on her tenth ordinary sign-in of the
// afternoon, and an attacker's attempts are all failures anyway, so
// counting the successes buys nothing.
export async function recordFailedLogin(request: Request): Promise<void> {
  await prisma.claimAttempt.create({ data: { key: addressKey(request) } });
}

// Signing in successfully wipes that address's failures.
//
// Without this, somebody who fumbles her password nine times on
// Monday morning starts Monday afternoon one mistake from a lockout,
// having done nothing wrong in between. Her getting in is the proof
// that those nine were hers.
export async function clearFailedLogins(request: Request): Promise<void> {
  await prisma.claimAttempt.deleteMany({ where: { key: addressKey(request) } });
}

// Old rows are worthless once their window has passed. Swept here
// rather than by a cron, which this project has nowhere to run.
export async function sweepOldLoginAttempts(): Promise<void> {
  const cutoff = new Date(Date.now() - WINDOW_MINUTES * 60 * 1000 * 6);
  await prisma.claimAttempt.deleteMany({
    where: { key: { startsWith: "login:" }, createdAt: { lt: cutoff } },
  });
}
