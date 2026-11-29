"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

// The desktop navigation, lifted out of site-header.tsx.
//
// It is its own file because it is its own concern: the header is a bar
// with a logo and a button, and this is a menu with an open state, an
// Escape key, an outside click and an active route. Both were over 200
// lines together and the two jobs kept getting tangled.
//
// "Our Trips" is a real dropdown of the client's own categories, read
// from the database and handed down from the public layout. The caret
// in the artwork promises a menu, and a caret that opens nothing is
// worse than no caret.

export type NavCategory = { slug: string; name: string };

const LINKS = [
  { href: "/", label: "Home" },
  // There is no About page yet, so this goes to the band on the home
  // page that tells the story. A nav item pointing at a 404 is worse
  // than one pointing somewhere honest.
  { href: "/#about", label: "About Us" },
  { href: "/trips", label: "Our Trips", hasMenu: true },
  { href: "/#reviews", label: "Travel Stories" },
  { href: "/#contact", label: "Contact Us" },
];

export function SiteNav({ categories }: { categories: NavCategory[] }) {
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuWrapper = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (!isMenuOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    }

    // A dropdown that only closes on Escape stays open while you click
    // around the rest of the page, which looks like it is stuck.
    function handlePointerDown(event: PointerEvent) {
      if (!menuWrapper.current) {
        return;
      }
      if (!menuWrapper.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isMenuOpen]);

  function isActive(href: string) {
    if (href === "/") {
      return pathname === "/";
    }
    if (href.startsWith("/#")) {
      return false;
    }
    return pathname.startsWith(href);
  }

  return (
    <nav aria-label="Main" className="hidden lg:mx-auto lg:block">
      <ul className="flex items-center gap-x-9 text-[0.95rem]">
        {LINKS.map((link) => {
          const active = isActive(link.href);
          return (
            <li key={link.href} ref={link.hasMenu ? menuWrapper : null} className="relative">
              <span className="flex items-center">
                <Link
                  href={link.href}
                  onClick={() => setIsMenuOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center no-underline transition-colors duration-200 hover:text-magenta-600 ${
                    active
                      ? "font-semibold text-magenta-600"
                      : "font-medium text-magenta-900"
                  }`}
                >
                  {link.label}
                </Link>

                {link.hasMenu && categories.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setIsMenuOpen(!isMenuOpen)}
                    aria-expanded={isMenuOpen}
                    aria-label={isMenuOpen ? "Hide trip categories" : "Show trip categories"}
                    className="ml-1 inline-flex h-11 w-5 items-center justify-center text-magenta-900"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5">
                      <path
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M6 9l6 6 6-6"
                      />
                    </svg>
                  </button>
                ) : null}
              </span>

              {/* The gold rule under the current page, as the artwork
                  has it. Decorative: aria-current already says it. */}
              {active ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-1.5 mx-auto block h-0.5 w-7 rounded-full bg-gold-500"
                />
              ) : null}

              {link.hasMenu && isMenuOpen ? (
                <div className="absolute left-0 top-full z-50 min-w-52 rounded-xl border border-gold-200 bg-surface py-2 shadow-lifted">
                  <ul>
                    {categories.map((category) => (
                      <li key={category.slug}>
                        <Link
                          href={`/trips?category=${category.slug}`}
                          onClick={() => setIsMenuOpen(false)}
                          className="flex min-h-11 items-center whitespace-nowrap px-4 text-[0.95rem] font-medium text-magenta-900 no-underline hover:bg-gold-50 hover:text-magenta-600"
                        >
                          {category.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
