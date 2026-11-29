"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// A way back, from anywhere on a long page.
//
// The header is already sticky and already carries "Home", so on a
// desktop nobody is stranded. On a PHONE that row is the logo, two
// round buttons and a hamburger: "Home" is one tap further in, behind
// a menu, and the logo being a link is something a designer knows and
// a customer does not. This page is also very long. So a visitor two
// thousand pixels into the trip listing has no visible way back that
// she can see without thinking about it, and that is what the client
// reported.
//
// It is the FOURTH client component on the public site, where
// CLAUDE.md says there are three. The rule is about keeping the public
// pages server-rendered rather than about the number, and the whole
// point of this one is that it is not there until it is wanted: a
// button sitting over the hero artwork from the first paint would be a
// visible regression on the page the site is built around. Appearing
// on scroll needs a scroll position, and nothing but JavaScript knows
// one.

// Roughly one phone screen. Below this the sticky header is still the
// obvious thing to reach for and a floating button is just clutter.
const SHOW_AFTER_PX = 600;

export function HomeShortcut() {
  const pathname = usePathname();
  const [hasScrolled, setHasScrolled] = useState(false);
  const [footerInView, setFooterInView] = useState(false);

  useEffect(() => {
    function sync() {
      setHasScrolled(window.scrollY > SHOW_AFTER_PX);
    }
    sync();
    // Passive: this listener never calls preventDefault, and saying so
    // lets the browser scroll without waiting to find out.
    window.addEventListener("scroll", sync, { passive: true });
    return () => window.removeEventListener("scroll", sync);
  }, []);

  // Out of the way once the footer arrives, for two reasons and the
  // second is the better one.
  //
  // It would sit on top of "Staff sign in", which is the last thing in
  // the colophon and therefore bottom right on a desktop: a floating
  // button would cover the only link into the admin area.
  //
  // And by then it has nothing to offer. The footer is a full set of
  // links, including the home page. A button that stays visible over
  // the navigation it duplicates is the kind of thing that makes a
  // site feel busy.
  useEffect(() => {
    // The footer carries this id because "Contact Us" in the nav
    // points at it. See the list of anchors in CLAUDE.md.
    const footer = document.getElementById("contact");
    if (!footer) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => setFooterInView(entries[0].isIntersecting),
      // A little before it actually arrives, so the button is gone by
      // the time the colophon is readable rather than vanishing from
      // under the cursor.
      { rootMargin: "0px 0px -80px 0px" },
    );
    observer.observe(footer);
    return () => observer.disconnect();
  }, [pathname]);

  // NOT on the two screens where somebody is part way through giving
  // us money. A floating "Home" over a half-filled booking form is an
  // invitation to lose the form, and the sticky header is still right
  // there for anyone who means to leave.
  const isTransactional =
    pathname.endsWith("/book") || pathname.startsWith("/booking/");

  if (isTransactional || !hasScrolled || footerInView) {
    return null;
  }

  const isHomePage = pathname === "/";

  // Two jobs, and they are the same wish: get me back to the start.
  // Which one it is depends on where she is, so the label and the icon
  // change with it rather than one of them quietly doing the wrong
  // thing. A link to "/" from the home page would navigate to the page
  // she is already on and look broken.
  if (isHomePage) {
    return (
      <button
        type="button"
        onClick={scrollToTop}
        aria-label="Back to the top of the page"
        className={BUTTON_CLASS}
      >
        <ChevronUpIcon />
        <span className="hidden sm:inline">Back to top</span>
      </button>
    );
  }

  return (
    <Link href="/" aria-label="Go to the home page" className={BUTTON_CLASS}>
      <HouseIcon />
      <span className="hidden sm:inline">Home</span>
    </Link>
  );
}

function scrollToTop() {
  // Honoured here because there is a lever to honour it with, unlike
  // the animations in About us and the story reel. Smooth scrolling a
  // whole long page is exactly the sort of movement the setting is
  // asking us not to do.
  const stillness = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: stillness ? "auto" : "smooth" });
}

// White with a magenta outline, NOT a solid magenta button.
//
// "Enquire Now" in the header is the one solid magenta thing on the
// page and it has to stay the loudest, because WhatsApp is how a trip
// actually gets booked. This floats over the content, so solid magenta
// would out-shout it from anywhere on the page. Same outlined
// treatment as the Instagram button, for the same reason.
//
// A circle below sm and a labelled pill from sm up, which is the
// pattern the header's own buttons use.
const BUTTON_CLASS =
  "fixed bottom-4 right-4 z-40 inline-flex h-12 w-12 items-center justify-center gap-2 rounded-full border border-magenta-200 bg-surface text-sm font-semibold text-magenta-700 no-underline shadow-lifted transition-colors duration-200 hover:border-magenta-300 hover:bg-magenta-50 sm:bottom-6 sm:right-6 sm:h-12 sm:w-auto sm:px-5";

function ChevronUpIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 sm:h-4 sm:w-4">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M6 15l6-6 6 6"
      />
    </svg>
  );
}

function HouseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 sm:h-4 sm:w-4">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10"
      />
    </svg>
  );
}
