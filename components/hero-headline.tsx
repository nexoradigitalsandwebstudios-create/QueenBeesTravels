import { HERO_EYEBROW, HERO_HEADLINE_LEAD, HERO_HEADLINE_TAIL } from "@/lib/constants";

// The lettering in the middle of the hero: the eyebrow between its two
// gold rules, the two-part headline, and the gold swash under it.
//
// Its own file because home-hero.tsx went past 200 lines and this is
// the part of it that is a separate job: that file decides where
// things sit at each breakpoint, and this one decides how the words
// are set.
//
// EVERYTHING HERE IS SIZED IN vw FROM sm UP, not in rem.
//
// The hero is a 1536-wide drawing with the type drawn into it, so the
// words are part of a picture that scales, not text in a box. With rem
// type they kept their size while the picture shrank, and at 1280 the
// button below them fell straight through the wave at the bottom of
// the hero. Each number here is the artwork's own measurement divided
// by 1536. The clamps stop it growing without end on a wide monitor.
//
// The phone sizes below come from the phone drawing the same way, but
// they are matched on the WIDTH each line occupies, not on its cap
// height. The drawing uses a narrower display serif than the one this
// site loads, so matching the heights made every line about 25% too
// wide and "UNEXPLORED &" broke onto two lines inside a hero built
// for one. Widths are what hold the composition together; the
// difference in weight is not something anyone can see without the
// two side by side.
export function HeroHeadline() {
  return (
    <>
      {/* A hairline rule either side of the eyebrow, the way the
          artwork has it. Decorative, so hidden from a reader. */}
      <p className="flex items-center justify-center gap-[3.4vw] text-[2.6vw] font-semibold uppercase tracking-[0.42em] text-magenta-900 lg:gap-[1.4vw] lg:text-[clamp(0.6rem,0.78vw,0.8rem)]">
        <span aria-hidden="true" className="h-px w-[7vw] bg-gold-400 lg:w-[4.2vw]" />
        {HERO_EYEBROW}
        <span aria-hidden="true" className="h-px w-10 bg-gold-400 lg:w-[4.2vw]" />
      </p>

      <h1 className="mt-[2.6vw] font-display leading-[1.04] lg:mt-[1.3vw]">
        <span className="block text-[6.5vw] font-semibold uppercase tracking-[0.01em] text-magenta-900 lg:text-[clamp(2.2rem,4.0vw,4.0rem)]">
          {HERO_HEADLINE_LEAD}
        </span>
        {/* The gold italic is the one flourish the page is built
            around, so it gets the larger size and the swash underneath
            rather than a second colour anywhere else.

            gold-700, not the brighter gold-500 the artwork uses.
            Measured on the composited pixels over this picture, 500
            came out at 2.16:1 and 600 at 3.38:1 against the 3:1 that
            large text is allowed; 700 measures 3.89:1. The artwork is
            a flat drawing with the gold painted exactly where it
            wanted it, and a real page has to hold the same colour over
            a sunrise that the client can replace. */}
        <span className="mt-[0.4vw] block text-[8vw] font-medium italic text-gold-700 lg:mt-[0.3vw] lg:text-[clamp(2.6rem,4.6vw,4.6rem)]">
          {HERO_HEADLINE_TAIL}
        </span>
      </h1>

      <svg
        aria-hidden="true"
        viewBox="0 0 320 16"
        className="mx-auto mt-[0.8vw] h-[2.6vw] w-[40vw] text-gold-500 lg:mt-[0.5vw] lg:h-[1.1vw] lg:w-[21vw]"
      >
        <path
          d="M4 11C70 3 120 3 160 8s90 5 156-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </>
  );
}
