"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

// Every screen the client needs, in the order she will use them. The
// bookings list is first because it is the one she opens daily.
const ADMIN_LINKS = [
  { href: "/admin", label: "Bookings" },
  // Second, right after Bookings, because this is the screen the client
  // works from every day now: nobody's seat is confirmed until somebody
  // clears this queue.
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/trips", label: "Trips" },
  { href: "/admin/waitlist", label: "Waitlist" },
  { href: "/admin/enquiries", label: "Enquiries" },
  { href: "/admin/reviews", label: "Reviews" },
  { href: "/admin/faqs", label: "Questions" },
  { href: "/admin/settings", label: "Settings" },
];

// Not in ADMIN_LINKS. The row above is the client's work; this is her
// own sign-in details, which she will touch once a year. It hangs off
// the email on the right instead, where every dashboard puts it.
const ACCOUNT_HREF = "/admin/account";

// A client component because signing out is a POST and the active link
// depends on the current path. Nothing secret passes through it: the
// email shown is already in this admin's own session.
export function AdminNav({ email }: { email: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  function isActive(href: string): boolean {
    // /admin would otherwise match every page beneath it.
    if (href === "/admin") {
      return pathname === "/admin";
    }
    return pathname.startsWith(href);
  }

  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/admin" className="flex min-h-11 items-center gap-2.5 no-underline">
          <Image
            src="/bee.png"
            alt=""
            width={36}
            height={36}
            className="h-9 w-9 object-contain"
          />
          <span className="font-display text-lg font-semibold text-ink-900">
            Queen Bees admin
          </span>
        </Link>

        <div className="order-last flex w-full items-center gap-4 overflow-x-auto sm:order-none sm:w-auto">
          <nav aria-label="Admin">
            <ul className="flex items-center gap-1 text-sm font-semibold">
              {ADMIN_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={isActive(link.href) ? "page" : undefined}
                    className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 no-underline transition-colors ${
                      isActive(link.href)
                        ? "bg-magenta-50 text-magenta-700"
                        : "text-text-muted hover:text-magenta-600"
                    }`}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {/* The email was plain text here. It is the link to the
              account screen now, which is where every dashboard puts
              it and the only reason anybody clicks their own name.

              Below lg it becomes an icon, because "Queen Bees admin",
              "View website" and "Sign out" already fill a 360px row
              and the address itself is long. The accessible name says
              the email either way: the visible text at lg and up, the
              sr-only span below it, and `display: none` keeps exactly
              one of them in the tree at each size. */}
          <Link
            href={ACCOUNT_HREF}
            aria-current={isActive(ACCOUNT_HREF) ? "page" : undefined}
            title={email}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-xs no-underline transition-colors ${
              isActive(ACCOUNT_HREF)
                ? "bg-magenta-50 text-magenta-700"
                : "text-text-muted hover:text-magenta-600"
            }`}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
              <circle
                cx="12"
                cy="8.5"
                r="3.75"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              />
              <path
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                d="M4.75 19.5c1.4-3.3 4.1-5 7.25-5s5.85 1.7 7.25 5"
              />
            </svg>
            <span className="hidden lg:inline">{email}</span>
            <span className="sr-only lg:hidden">{email}</span>
          </Link>

          {/* Back to the public site, which she wants constantly:
              change a price or a photograph here, then go and look at
              it. Without this the only way back is editing the url.

              The SAME tab, not a new one. She reaches this after
              saving, so there is no half-typed form to protect, and a
              second tab is a worse thing to be handed on a phone than
              on a desktop. The back button brings her straight back.

              Icon only below sm. "Queen Bees admin" and "Sign out"
              already fill that row on a 360px screen, and a third
              label pushes the whole group onto a line of its own. */}
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-ink-300 px-3 text-sm font-semibold text-text-strong no-underline transition-colors hover:border-magenta-300 hover:text-magenta-600 sm:px-4"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
              <circle
                cx="12"
                cy="12"
                r="9"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              />
              <path
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                d="M3 12h18M12 3c2.5 2.6 2.5 15.4 0 18M12 3c-2.5 2.6-2.5 15.4 0 18"
              />
            </svg>
            <span className="hidden sm:inline">View website</span>
            <span className="sr-only sm:hidden">View website</span>
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="inline-flex min-h-11 items-center rounded-full border border-ink-300 px-4 text-sm font-semibold text-text-strong transition-colors hover:border-magenta-300 disabled:opacity-60"
          >
            {signingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      </div>
    </header>
  );
}
