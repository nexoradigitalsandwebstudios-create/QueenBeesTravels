"use client";

import Image from "next/image";

import {
  isPhotograph,
  PhotographScrim,
} from "@/components/hero-photograph-scrim";
import { useEffect, useState } from "react";

// The slideshow behind the hero headline.
//
// The SECOND client component on the public site, after the header. The
// rule that there should only be one was there to stop JavaScript
// creeping in by accident, and a crossfading slideshow cannot be done
// without it: no CSS available today can hold an index, advance it on a
// timer and let somebody tap a dot to jump.
//
// The photographs are decorative, so every one of them carries alt="".
// The headline on top of them is what the page is saying; describing
// four holiday pictures underneath it would make a screen reader read
// the hero twice and say nothing more.
//
// Images come from the database, like every other photograph on a
// public page.

const ADVANCE_MS = 7000;

// mobileSrc is art direction, not a size: the phone drawing is a
// DIFFERENT composition, not the wide one cropped. Cropping the wide
// artwork to a phone throws away the woman and keeps the empty middle,
// which is the half nobody drew for.
//
// Both files are rendered and one is hidden by a breakpoint, so a
// phone does fetch the wide one as well. That is roughly 60KB it will
// not show, and it buys art direction from plain next/image; <picture>
// with a media query would avoid it but gives up the resizing and the
// modern formats for every slide.
export type HeroSlide = { src: string; mobileSrc?: string };

export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [stillness, setStillness] = useState(false);

  // Somebody who has asked their operating system to stop animations
  // gets one still photograph and no timer at all. Checked with a
  // listener rather than once, because the setting can change while
  // the page is open.
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    function sync() {
      setStillness(query.matches);
    }
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (stillness || paused || slides.length < 2) {
      return;
    }

    // The interval id is a LOCAL const, deliberately, not a ref on the
    // component.
    //
    // It was a ref and that was a real bug, not a tidiness point. This
    // effect re-runs every time anything in the list below changes, and
    // `paused` changes on every hover. A ref holds one id for the whole
    // component, so the second run overwrote it, and then the first
    // run's cleanup read the ref and cleared the SECOND timer. The
    // first one was left running with nothing pointing at it, so
    // nothing could ever stop it.
    //
    // What that looked like: hovering a dot did not pause the
    // slideshow, and after a few hovers the hero skipped a photograph
    // each tick, because two or three orphaned timers were all firing.
    // A closure over a local const cannot do this: each run clears
    // exactly the timer that run started.
    const intervalId = setInterval(() => {
      setIndex((current) => (current + 1) % slides.length);
    }, ADVANCE_MS);

    return () => clearInterval(intervalId);
  }, [stillness, paused, slides.length]);

  // A slideshow running in a tab nobody is looking at is a phone
  // battery being spent on nothing.
  useEffect(() => {
    function sync() {
      setPaused(document.hidden);
    }
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  if (slides.length === 0) {
    return null;
  }

  return (
    <div className="absolute inset-0">
      {slides.map((slide, slideIndex) => {
        const isActive = slideIndex === index;
        return (
          <div
            key={slide.src}
            aria-hidden="true"
            className="absolute inset-0 transition-opacity duration-1000 ease-soft"
            style={{ opacity: isActive ? 1 : 0 }}
          >
            <Image
              src={slide.src}
              alt=""
              fill
              // Only the first one is worth blocking the page for. The
              // rest are seven seconds away at least.
              priority={slideIndex === 0}
              sizes="100vw"
              // The drift class is NOT gated on `stillness`. CSS turns
              // it off for a reduced-motion visitor on its own at the
              // first paint, earlier than this component can know
              // anything, and gating it caused a visible 6% lurch at
              // hydration for exactly those people. `stillness` still
              // stops the TIMER, which no stylesheet can do. CLAUDE.md
              // has the full account.
              className={`object-cover object-center ${
                slide.mobileSrc ? "hidden lg:block" : ""
              } ${isActive ? "hero-slide-drift" : ""}`}
            />

            {slide.mobileSrc ? (
              <Image
                src={slide.mobileSrc}
                alt=""
                fill
                priority={slideIndex === 0}
                sizes="100vw"
                className={`object-cover object-center lg:hidden ${
                  isActive ? "hero-slide-drift" : ""
                }`}
              />
            ) : null}

            {isPhotograph(slide.src) ? <PhotographScrim /> : null}
          </div>
        );
      })}

      {slides.length > 1 ? (
        <div
          className="absolute inset-x-0 bottom-6 flex justify-center gap-2 lg:bottom-20"
          // Pausing on the DOTS only, not on the whole hero.
          //
          // It was the whole hero to begin with, and that was wrong: the
          // picture fills most of the screen when the page opens, so a
          // cursor left anywhere near the middle froze the slideshow and
          // the visitor never saw the second or third photograph. Nobody
          // would have reported it, because a slideshow that does not
          // move looks exactly like a page with one photograph on it.
          //
          // Over the dots it still earns its place: that is where
          // somebody is about to aim at a 24px target, and a slide
          // changing under her hand would move the thing she is aiming
          // at. Focus does the same for a keyboard, and the dots are the
          // only focusable thing in here.
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={() => setPaused(false)}
        >
          {slides.map((slide, slideIndex) => (
            <button
              key={slide.src}
              type="button"
              onClick={() => setIndex(slideIndex)}
              aria-label={`Show photograph ${slideIndex + 1} of ${slides.length}`}
              aria-current={slideIndex === index}
              // The dot is 8px and the button is 44px: the target a
              // thumb needs is not the same thing as the mark an eye
              // should see.
              className="flex h-11 w-6 items-center justify-center"
            >
              <span
                // Magenta for the current slide, white for the rest,
                // which is what the drawing has and is also the only
                // pair that survives the picture underneath: white on
                // white was invisible over the sunrise in the middle
                // of the first slide, so the slideshow looked like it
                // had no controls at all.
                className={`block h-2 w-2 rounded-full ring-1 ring-magenta-900/25 transition-colors duration-300 ${
                  slideIndex === index ? "bg-magenta-600" : "bg-white"
                }`}
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
