"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import { SiteNav, type NavCategory } from "@/components/site-nav";
import {
  BUSINESS_INSTAGRAM_URL,
  BUSINESS_NAME,
  BUSINESS_TAGLINE,
  BUSINESS_WHATSAPP_URL,
} from "@/lib/constants";

// A solid white bar above the hero, not a transparent one over it.
//
// The hero sets deep wine and gold type on pale artwork, so a header
// floating over it would be dark text on near-white either way: the
// transparency, the scroll listener that drove it and the whole
// business of measuring a scrim against the worst photograph the
// client might upload all stopped earning their keep at once.
//
// It stays a client component for the mobile menu. No CSS can open and
// close a panel from a button and also close it on Escape, and every
// visitor here is on a phone.
//
// Sticky rather than fixed, so it keeps its own space in the flow and
// nothing underneath needs a spacer sized to match it. The spacer that
// used to live here was wrong by 35px on a phone for a while, which is
// the argument against ever having one.
//
// The desktop menu lives in site-nav.tsx. Together they were past 200
// lines and the bar kept getting tangled with the dropdown.

const MOBILE_LINKS = [
  { href: "/", label: "Home" },
  { href: "/#about", label: "About Us" },
  { href: "/trips", label: "Our Trips" },
  { href: "/#reviews", label: "Travel Stories" },
  { href: "/#contact", label: "Contact Us" },
];

export function SiteHeader({ categories }: { categories: NavCategory[] }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    if (!isMenuOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMenuOpen]);

  return (
    <header className="sticky top-0 z-50 border-b border-gold-200/70 bg-surface">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-md focus:bg-magenta-600 focus:px-4 focus:text-base focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      {/* THE BAR IS TALL BECAUSE THE LOCKUP IS STACKED. At the client's
          request this is public/logo.png, her own square mark: the bee,
          then "Queen Bees" under it, then "Her Travel Partner" under
          that. It replaced the horizontal logo-wordmark.png cut from
          the mockup, which is still generated and still correct for
          anywhere wide and short.

          A stacked mark costs height in a way a horizontal one does
          not, and the tagline is the line that pays. Measured on the
          two files, the band "Her Travel Partner" occupies:

              logo-wordmark.png (800x240)   20.8% of the image height
              logo.png          (644x644)    6.5%

          So at the old 56px render the tagline was ~11.6px, and the
          same 56px of the square mark gives ~3.6px, which is a grey
          smudge rather than words. Matching the old legibility exactly
          would need a ~180px logo and therefore a ~190px sticky bar,
          which is a banner, not a header.

          THE DEAD SPACE IS CROPPED IN CSS, which buys back most of it
          for free. logo.png is a circular mark on a square canvas and
          the ink only spans x 25-628, y 79-529: 30% of the height is
          empty paper. aspect-[604/451] plus object-cover throws that
          away, so the artwork renders 1.43x larger inside the same bar
          and the tagline goes from 5.2px to 7.4px at a given height.
          object-[50%_41%] rather than centre because the waste is not
          symmetric, 79px above and 114px below; centring would crop
          18px into the top of the bee's crown.

          THE PHONE SIZE IS HELD DOWN ON PURPOSE. At h-20 the bar came
          to 97px and pushed the story reel's top from 576px to 616px,
          past the ~600px budget in CLAUDE.md for it to show on the
          first screen, which the client asked for specifically. h-16
          keeps the bar at 80px and the reel at ~599px. If she would
          rather have the bigger mark than the reel, h-20/h-24 here is
          the one-line change. */}
      <div className="mx-auto flex h-20 max-w-7xl items-center gap-x-4 px-4 sm:h-28 sm:px-6 lg:px-8">
        {/* ONE image, never the bee beside "Queen Bees" set in web
            type. That was tried and it cannot work: the words are
            hand-lettered script with "Bees" in a pink that is not in
            the site palette, and two letterforms side by side read as
            a mistake.

            NOT versioned with ?v=. logo.png is the client's own
            supplied file under public/, not something
            scripts/build-hero-art.ts generates, so it is not part of
            the ART_VERSION cache-busting scheme and matches the
            `{ pathname: "/**", search: "" }` localPattern as it is.

            The alt carries the name, because the name is now a
            picture and nothing else on the bar says it. */}
        {/* shrink-0 AND a stated width, both load-bearing. The img's
            intrinsic width is 644, so the Link asked for 644px, got
            squeezed by flex-shrink to whatever the buttons left over
            (172px on a 360 phone), and because width and height were
            then both definite the aspect-ratio was ignored entirely:
            the mark rendered 172x64, stretched, and spilled out of
            the bar. Same family as the hero bug in CLAUDE.md, where a
            box with an aspect-ratio and no stated width resolved its
            width from the height. State the width and it cannot
            happen either way.

            The widths ARE the heights times the 604/451 content
            ratio: 4rem -> 5.36rem, 6rem -> 8.04rem. */}
        <Link href="/" className="flex min-h-11 shrink-0 items-center rounded-md no-underline">
          <Image
            src="/logo.png"
            alt={`${BUSINESS_NAME}, ${BUSINESS_TAGLINE}`}
            width={644}
            height={644}
            priority
            className="h-16 w-[5.36rem] object-cover object-[50%_41%] sm:h-24 sm:w-[8.04rem]"
          />
        </Link>

        <SiteNav categories={categories} />

        <div className="ml-auto flex items-center gap-1 lg:ml-0">
          {/* A round icon button on a phone and a labelled pill from sm
              up, which is what the two artworks show. */}
          <a
            href={BUSINESS_WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 w-11 items-center justify-center gap-2 rounded-full bg-magenta-700 text-sm font-semibold text-white no-underline shadow-brand transition-colors duration-200 hover:bg-magenta-800 sm:h-12 sm:w-auto sm:px-6"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 sm:h-4 sm:w-4">
              <path
                fill="currentColor"
                d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.3-1.38a9.9 9.9 0 0 0 4.74 1.2h.01c5.46 0 9.9-4.44 9.9-9.9 0-2.64-1.03-5.13-2.9-7A9.82 9.82 0 0 0 12.04 2m0 1.67c2.2 0 4.27.86 5.82 2.42a8.2 8.2 0 0 1 2.42 5.82c0 4.54-3.7 8.23-8.24 8.23a8.2 8.2 0 0 1-4.2-1.15l-.3-.18-3.12.82.83-3.06-.2-.31a8.17 8.17 0 0 1-1.26-4.36c0-4.54 3.7-8.23 8.25-8.23m-3.6 4.1c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1s.9 2.44 1.03 2.6c.13.18 1.76 2.7 4.28 3.78.6.26 1.06.41 1.42.53.6.19 1.14.16 1.57.1.48-.07 1.48-.6 1.69-1.2.2-.58.2-1.08.14-1.19-.06-.1-.23-.16-.48-.28-.25-.13-1.48-.73-1.71-.82-.23-.08-.4-.12-.56.13-.17.25-.64.81-.79.98-.14.16-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.1-.51.12-.11.26-.29.38-.44.13-.15.17-.25.26-.42.08-.17.04-.31-.02-.44-.06-.12-.56-1.35-.77-1.85-.2-.48-.4-.42-.55-.42z"
              />
            </svg>
            <span className="hidden sm:inline">Enquire Now</span>
            <span className="sr-only sm:hidden">Enquire Now</span>
          </a>

          {/* Instagram, right of the WhatsApp button.

              Outlined rather than filled, and an icon at every size:
              15,000 people follow that account and it is where most of
              them met the company, but WhatsApp is how a trip actually
              gets booked. Two solid magenta buttons side by side would
              make them compete, and the booking one has to win.

              A real aria-label, not a visually hidden span, because
              this one has no visible text to hide at any width. */}
          <a
            href={BUSINESS_INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${BUSINESS_NAME} on Instagram`}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-magenta-200 text-magenta-700 no-underline transition-colors duration-200 hover:border-magenta-300 hover:bg-magenta-50 sm:h-12 sm:w-12"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
              <path
                fill="currentColor"
                d="M12 2.2c3.2 0 3.6 0 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.25.07 1.65.07 4.85s0 3.6-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.25.06-1.65.07-4.85.07s-3.6 0-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.8 3.8 0 0 1-1.38-.9 3.8 3.8 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23C2.2 15.6 2.2 15.2 2.2 12s0-3.6.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41C8.4 2.2 8.8 2.2 12 2.2m0 1.8c-3.14 0-3.5.01-4.74.07-1.14.05-1.76.24-2.17.4-.55.21-.94.47-1.35.88-.41.41-.67.8-.88 1.35-.16.41-.35 1.03-.4 2.17C2.4 10.1 2.4 10.46 2.4 12s0 1.9.06 3.14c.05 1.14.24 1.76.4 2.17.21.55.47.94.88 1.35.41.41.8.67 1.35.88.41.16 1.03.35 2.17.4 1.24.06 1.6.07 4.74.07s3.5-.01 4.74-.07c1.14-.05 1.76-.24 2.17-.4.55-.21.94-.47 1.35-.88.41-.41.67-.8.88-1.35.16-.41.35-1.03.4-2.17.06-1.24.07-1.6.07-3.14s-.01-1.9-.07-3.14c-.05-1.14-.24-1.76-.4-2.17a3.6 3.6 0 0 0-.88-1.35 3.6 3.6 0 0 0-1.35-.88c-.41-.16-1.03-.35-2.17-.4C15.5 4.01 15.14 4 12 4m0 3.06a4.94 4.94 0 1 1 0 9.88 4.94 4.94 0 0 1 0-9.88m0 1.8a3.14 3.14 0 1 0 0 6.28 3.14 3.14 0 0 0 0-6.28m5.14-3.2a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3"
              />
            </svg>
          </a>

          {/* 44x44, because a thumb needs it. */}
          <button
            type="button"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            aria-label={isMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-nav"
            className="inline-flex h-11 w-11 items-center justify-center rounded-md text-magenta-900 lg:hidden"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-7 w-7">
              <path
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                d={isMenuOpen ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"}
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Always rendered so aria-controls always points at something,
          and hidden with a class rather than unmounted. */}
      <div
        id="mobile-nav"
        className={`absolute inset-x-0 top-full border-b border-border bg-surface shadow-lifted lg:hidden ${
          isMenuOpen ? "block" : "hidden"
        }`}
      >
        <nav aria-label="Main" className="mx-auto max-w-7xl px-4">
          <ul className="flex flex-col py-2 text-base font-semibold">
            {MOBILE_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setIsMenuOpen(false)}
                  className="flex min-h-12 items-center text-magenta-900 no-underline hover:text-magenta-600"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
