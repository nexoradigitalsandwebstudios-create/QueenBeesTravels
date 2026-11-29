// Signing an admin in. There is no signup route, by design: admins are
// created by the seed or by hand in the database.

import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAdminCredentials } from "@/lib/admin-auth";
import { getAdminSession } from "@/lib/session";
import {
  checkLoginRateLimit,
  clearFailedLogins,
  recordFailedLogin,
  sweepOldLoginAttempts,
} from "@/lib/login-rate-limit";

// The identifier is a plain string, NOT z.email().
//
// AdminUser.email is the only account identifier this site has, and it
// is allowed to hold a username: the local admin is literally "admin".
// There is no public signup, nothing is ever posted to that address,
// and no mail is sent anywhere in this codebase, so an address is a
// convention here rather than a requirement. Requiring one would mean
// the seeded account could not sign in at all.
//
// It is still capped, because an unbounded string goes into a database
// lookup and into a log line.
const loginSchema = z.object({
  email: z.string().trim().min(1, "Enter your email or username").max(160),
  password: z.string().min(1, "Enter your password"),
});

export async function POST(request: Request) {
  try {
    // BEFORE the body is even read. A guess that is refused for being
    // the wrong shape is still a guess, and checking first means a
    // blocked caller costs one indexed count rather than a bcrypt
    // comparison.
    const verdict = await checkLoginRateLimit(request);
    if (!verdict.allowed) {
      return NextResponse.json(
        {
          error: `Too many failed sign-ins from this device. Please wait ${verdict.retryAfterMinutes} minutes and try again.`,
        },
        {
          status: 429,
          // So a browser or a proxy knows this is temporary rather
          // than the endpoint being broken.
          headers: { "retry-after": String(verdict.retryAfterMinutes * 60) },
        },
      );
    }

    const parsed = loginSchema.safeParse(await request.json());

    if (!parsed.success) {
      await recordFailedLogin(request);
      // Deliberately vague even in development. A login form is the one
      // place where telling somebody exactly what was wrong with their
      // input helps an attacker more than it helps a user.
      return NextResponse.json(
        { error: "Enter your email and password." },
        { status: 400 },
      );
    }

    const admin = await verifyAdminCredentials(
      parsed.data.email,
      parsed.data.password,
    );

    if (!admin) {
      await recordFailedLogin(request);
      // One message for an unknown email and a wrong password, so this
      // cannot be used to discover which addresses exist.
      console.warn(
        `[admin] failed login attempt for ${parsed.data.email.slice(0, 40)}`,
      );
      return NextResponse.json(
        { error: "That email and password do not match." },
        { status: 401 },
      );
    }

    // Getting in is the proof that any earlier failures from this
    // device were hers, so the slate is wiped. Without it a morning of
    // fumbled passwords would leave her one mistake from a lockout
    // all afternoon.
    await clearFailedLogins(request);
    void sweepOldLoginAttempts().catch(() => {});

    const session = await getAdminSession();
    session.adminUserId = admin.adminUserId;
    session.email = admin.email;
    session.isLoggedIn = true;
    await session.save();

    console.log(`[admin] ${admin.email} signed in`);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin] login failed:", error);
    return NextResponse.json(
      { error: "We could not sign you in. Please try again." },
      { status: 500 },
    );
  }
}
