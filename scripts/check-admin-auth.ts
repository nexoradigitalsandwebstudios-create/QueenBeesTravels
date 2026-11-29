// Proves that nothing behind /admin is reachable without signing in.
//
// Start the dev server first, then:
//
//     npm run check:admin-auth
//
// These screens hold women's names, phone numbers and travel dates. A
// missing guard here is the worst bug this project could ship, and it
// is invisible when you are already logged in, which is exactly how it
// would reach production.

import "dotenv/config";
import { prisma } from "../lib/prisma";

const BASE_URL = process.env.CHECK_BASE_URL ?? "http://localhost:3000";

// Matches the seed. Override if the local admin was changed, which is
// now something the dashboard itself can do: /admin/account.
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "admin";

// A documentation address, sent as x-forwarded-for on every sign-in
// below, so the login rate limiter counts THIS script under a key of
// its own and the rows can be cleared precisely afterwards.
const TEST_IP = "203.0.113.42";
const LOGIN_KEY = `login:ip:${TEST_IP}`;

async function clearLoginRateLimit() {
  await prisma.claimAttempt.deleteMany({ where: { key: LOGIN_KEY } });
}

async function postLogin(email: string, password: string) {
  return fetch(`${BASE_URL}/api/admin/login`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": TEST_IP },
    body: JSON.stringify({ email, password }),
  });
}

const ADMIN_PAGES = [
  "/admin",
  "/admin/payments",
  "/admin/trips",
  "/admin/trips/new",
  "/admin/waitlist",
  "/admin/enquiries",
  "/admin/reviews",
  "/admin/faqs",
  "/admin/settings",
  // The screen that can change the password. Reachable without a
  // session it would be the whole dashboard, so it is checked like
  // every other page.
  "/admin/account",
];

let failures = 0;

function check(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? "PASS" : "FAIL"}  ${label}  actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`,
  );
}

// redirect: "manual" so a redirect to the login page is visible as a
// redirect rather than silently followed and reported as a 200.
async function fetchPage(path: string, cookie?: string) {
  const response = await fetch(`${BASE_URL}${path}`, {
    redirect: "manual",
    headers: cookie ? { cookie } : {},
  });
  return response;
}

function isBlocked(status: number): boolean {
  // A redirect to login, or an outright refusal. Next renders a
  // server-side redirect() as a 307 or 308.
  return status === 307 || status === 308 || status === 302 || status === 401;
}

// The login rate limit, and the thing it must never do.
//
// Both halves matter equally. A limiter that does not stop guessing is
// decoration; a limiter that locks the owner out of her own dashboard
// on a bad morning is worse than none, because she will be standing at
// a pickup point with a coach waiting.
async function runRateLimitChecks() {
  console.log("\n--- guessing is rate limited ---");

  await clearLoginRateLimit();
  const spray: number[] = [];
  for (let attempt = 0; attempt < 11; attempt += 1) {
    const response = await postLogin(ADMIN_EMAIL, `guess-${attempt}`);
    spray.push(response.status);
  }
  check("the first ten guesses are refused one at a time", spray.slice(0, 10), [
    401, 401, 401, 401, 401, 401, 401, 401, 401, 401,
  ]);
  check("the eleventh is blocked outright", spray[10], 429);

  const blockedButCorrect = await postLogin(ADMIN_EMAIL, ADMIN_PASSWORD);
  check(
    "the CORRECT password is blocked too, so guessing cannot hide behind it",
    blockedButCorrect.status,
    429,
  );
  check(
    "it sets retry-after, so a browser knows this is temporary",
    blockedButCorrect.headers.get("retry-after"),
    "900",
  );
  check(
    "and the message says how long to wait",
    /\d+ minutes/.test((await blockedButCorrect.json()).error ?? ""),
    true,
  );

  console.log("\n--- but a real admin is never locked out ---");

  await clearLoginRateLimit();
  for (let attempt = 0; attempt < 9; attempt += 1) {
    await postLogin(ADMIN_EMAIL, "fumbled");
  }
  const afterFumbling = await postLogin(ADMIN_EMAIL, ADMIN_PASSWORD);
  check("nine fumbles still let her in on the tenth go", afterFumbling.status, 200);
  check(
    "and getting in wiped the failures behind her",
    await prisma.claimAttempt.count({ where: { key: LOGIN_KEY } }),
    0,
  );

  // The whole point of wiping them. Without it she would start the
  // afternoon one mistake away from a lockout, having done nothing
  // wrong in between.
  for (let attempt = 0; attempt < 9; attempt += 1) {
    await postLogin(ADMIN_EMAIL, "fumbled again");
  }
  const laterThatDay = await postLogin(ADMIN_EMAIL, ADMIN_PASSWORD);
  check("so she can have a bad morning twice over", laterThatDay.status, 200);
}

async function main() {
  // A real customer name to hunt for in signed-out responses. If any
  // appears, something leaked.
  // Prefer a booking whose name is long enough to mean something. A
  // three letter name like "Dev" appears inside Next's own dev-mode
  // stack frames ("resolveErrorDev"), and a security check that cries
  // wolf over framework scaffolding is a check people start ignoring.
  const bookings = await prisma.booking.findMany({
    select: { customerName: true, phone: true, bookingRef: true },
  });
  const sampleBooking =
    bookings.find((booking) => booking.customerName.trim().length >= 5) ??
    bookings[0];

  console.log("--- signed out ---");

  for (const page of ADMIN_PAGES) {
    const response = await fetchPage(page);
    check(`${page} is blocked`, isBlocked(response.status), true);
  }

  const exportResponse = await fetchPage("/api/admin/bookings/export");
  check("CSV export is blocked", isBlocked(exportResponse.status), true);

  const uploadResponse = await fetch(`${BASE_URL}/api/admin/images`, {
    method: "POST",
    redirect: "manual",
    body: new FormData(),
  });
  check(
    "image upload is blocked",
    isBlocked(uploadResponse.status) || uploadResponse.status >= 400,
    true,
  );

  // The login page itself must stay reachable, or nobody can ever get in.
  const loginPage = await fetchPage("/admin/login");
  check("the login page is reachable", loginPage.status, 200);

  // Nothing signed out may contain customer data.
  if (sampleBooking) {
    const bodies = await Promise.all(
      ADMIN_PAGES.map(async (page) => (await fetchPage(page)).text()),
    );
    // The phone number and the booking reference are always distinctive
    // enough to search for. The name only joins them when it is long
    // enough not to collide with ordinary page text.
    const needles = [sampleBooking.phone, sampleBooking.bookingRef];
    if (sampleBooking.customerName.trim().length >= 5) {
      needles.push(sampleBooking.customerName);
    }

    const leaked = bodies.some((body) =>
      needles.some((needle) => body.includes(needle)),
    );
    check("no customer data appears while signed out", leaked, false);
    check(
      "and the leak test had something distinctive to look for",
      needles.length >= 2,
      true,
    );
  }

  console.log("\n--- wrong credentials ---");

  await clearLoginRateLimit();

  const badLogin = await postLogin(ADMIN_EMAIL, "not-the-password");
  check("a wrong password is refused", badLogin.status, 401);

  const unknownEmail = await postLogin("nobody@example.com", "whatever");
  check("an unknown email is refused", unknownEmail.status, 401);
  check(
    "both refusals give the SAME message, so emails cannot be discovered",
    (await badLogin.json()).error === (await unknownEmail.json()).error,
    true,
  );

  await runRateLimitChecks();

  console.log("\n--- signed in ---");

  await clearLoginRateLimit();
  const goodLogin = await postLogin(ADMIN_EMAIL, ADMIN_PASSWORD);
  check("the right password is accepted", goodLogin.status, 200);

  const setCookie = goodLogin.headers.get("set-cookie") ?? "";
  check("a session cookie was set", setCookie.includes("queenbees_admin"), true);
  check("the cookie is httpOnly", /httponly/i.test(setCookie), true);
  check("the cookie is sameSite lax", /samesite=lax/i.test(setCookie), true);

  const cookie = setCookie.split(";")[0];

  for (const page of ADMIN_PAGES) {
    const response = await fetchPage(page, cookie);
    check(`${page} loads when signed in`, response.status, 200);
  }

  const csv = await fetchPage("/api/admin/bookings/export", cookie);
  check("CSV export works when signed in", csv.status, 200);
  const csvBody = await csv.text();
  check(
    "the CSV has a header row",
    csvBody.includes("Booking reference"),
    true,
  );
  check(
    "the CSV is marked no-store so it is never cached",
    (csv.headers.get("cache-control") ?? "").includes("no-store"),
    true,
  );

  await clearLoginRateLimit();
  await prisma.$disconnect();
  console.log(
    failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

main().catch(async (error) => {
  console.error("failed:", error instanceof Error ? error.message : error);
  await prisma.$disconnect();
  process.exit(1);
});
