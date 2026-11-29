import Image from "next/image";

import { ART_VERSION } from "@/lib/art-version";

import { STORY_HEADLINE, STORY_LINES } from "@/lib/constants";
import type { SiteSettings } from "@/lib/site-content";

// "Every Journey Has a Story": the band that hands the page from the
// hero to the trips.
//
// The photographs are scattered like prints dropped on a table, which
// is the one place on this site where a deliberate wonkiness is the
// point. The angles are fixed rather than random so the layout is the
// same on every render and a screenshot can be compared with the last.
//
// They come from the database, like every other photograph on a public
// page, so the client swaps them without a deploy.

// Degrees, applied as an inline transform rather than through rotate-*
// utilities. Tailwind generates a class only when it can SEE the name
// in the source, and a name that exists only inside this array and an
// interpolated template never gets emitted: the markup looked right
// and every photograph sat perfectly straight.
const TILTS = [-3, 2, -1, 3, -2];

export function StoryStrip({ settings }: { settings: SiteSettings }) {
  // Every photograph she has given, not a slice of five. The reel
  // has room for all of them because it keeps moving.
  const photos = settings.storyImages;

  return (
    <section className="relative overflow-hidden bg-surface pb-12 pt-0 sm:pb-24 sm:pt-8">
      {/* The two marks the drawing puts in the margins. Both are
          decoration, both are hidden from a reader, and both carry
          pointer-events-none: they are wide, absolutely positioned and
          sit over the photographs below, so without it they would eat
          taps meant for a trip.

          Dropped below sm. On a 375px screen there are no margins to
          put anything in, and the phone drawing does not have them
          either. */}
      <Image
        src={`/images/stamp-postmark.png?v=${ART_VERSION}`}
        alt=""
        width={430}
        height={200}
        aria-hidden="true"
        sizes="200px"
        className="pointer-events-none absolute left-2 top-6 hidden h-auto w-40 opacity-90 lg:block xl:left-10"
      />
      <Image
        src={`/images/palm-shadow.png?v=${ART_VERSION}`}
        alt=""
        width={572}
        height={286}
        aria-hidden="true"
        sizes="300px"
        className="pointer-events-none absolute -right-6 top-0 hidden h-auto w-72 opacity-70 lg:block"
      />

      <div className="relative mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
        {/* The peak, and the long gold diagonals that open out from
            under it and run down past the headline. One SVG rather
            than three marks, because it is one mark in the drawing and
            splitting it would mean keeping three things lined up by
            hand at every breakpoint.

            Absolutely positioned behind the heading rather than pulled
            up with a negative margin. The margin version needed a
            different number at each size and the first one I picked
            lifted the whole thing clean out of the section. An
            absolute box and a padding-top on the heading say what they
            mean. */}
        {/* The peak sits close above the heading, as the drawing
            has it. It was pt-14 at every size and on a phone that put
            112px of near-empty white between the button and the
            heading, with a thin gold line somewhere in the middle of
            it. */}
        <div className="relative pt-4 sm:pt-[4.5rem]">
          <svg
            aria-hidden="true"
            viewBox="0 0 560 150"
            className="pointer-events-none absolute left-1/2 top-0 h-24 w-[22rem] -translate-x-1/2 text-gold-400 sm:h-32 sm:w-[34rem]"
          >
            <path
              d="M236 46l22-28 16 21 11-13 31 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <path
              d="M232 50L94 139M328 50l138 89"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.55"
            />
          </svg>

          {/* One line on a phone. The drawing sets it across 82% of the
              width, x120 to x959 of 1024, and at 2.1rem it wrapped to
              "Every Journey / Has a Story", which breaks the shape of
              the whole band. 6.6vw is the drawing's own size. */}
          <h2 className="relative font-display text-[6.6vw] font-medium italic leading-tight text-magenta-900 sm:text-5xl lg:text-6xl">
            {STORY_HEADLINE}
          </h2>
        </div>

        <div className="relative mt-3 space-y-1 sm:mt-4">
          {STORY_LINES.map((line) => (
            <p
              key={line}
              // Each line has to fit on ONE line at 360px, because the
              // drawing has two lines and a wrap turns them into three.
              // "Thousands of memories. Countless friendships." is the
              // long one: at 0.7rem/0.2em it came to 349px inside a
              // 328px column.
              className="text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-magenta-800 sm:text-sm sm:tracking-[0.26em]"
            >
              {line}
            </p>
          ))}
        </div>

        {/* The short gold rule the drawing closes the wording with. */}
        {/* The gold rule that closes the wording. HIDDEN on a phone,
            where its margins cost 45px and the reel needs them: the
            photographs underneath are the thing the client wants seen
            without scrolling, and a hairline is not worth half of
            them. */}
        <span
          aria-hidden="true"
          className="mx-auto mt-5 hidden h-px w-28 bg-gold-300 sm:mt-6 sm:block sm:w-40"
        />

      </div>

      {/* THE REEL.
      
          Outside the max-w-7xl container on purpose: it runs the full
          width of the screen and off both edges, because a reel that
          starts and stops inside a column reads as a widget rather
          than as something going past.

          The list is rendered TWICE and the track slides exactly -50%.
          That is what makes the loop seamless: at -50% the second copy
          sits precisely where the first began, so the jump back to 0
          is invisible. Both copies take their tilt from the same
          index, so the two are identical and the seam cannot show.

          Hover pauses it. That is the one real pause control this can
          have without JavaScript, and it means somebody who wants to
          look at a photograph can.

          The mask fades both ends, so prints are not sliced off square
          against the edge of the screen. */}
      {photos.length > 0 ? (
        <div
          className="story-reel-mask mt-5 sm:mt-14"
          style={{
            maskImage:
              "linear-gradient(to right, transparent, #000 7%, #000 93%, transparent)",
            WebkitMaskImage:
              "linear-gradient(to right, transparent, #000 7%, #000 93%, transparent)",
          }}
        >
          <ul className="story-reel flex w-max items-center gap-3 sm:gap-6">
            {[...photos, ...photos].map((src, index) => (
              <li
                key={`${src}-${index}`}
                // Alternating tilts, so they read as a handful of
                // prints rather than a filmstrip.
                style={{
                  transform: `rotate(${TILTS[index % photos.length % TILTS.length]}deg)`,
                }}
                // Hidden from a reader on the second pass. The
                // photographs are decorative either way, but there is
                // no reason to put thirty-two of anything in the
                // accessibility tree.
                aria-hidden={index >= photos.length ? "true" : undefined}
                className="w-40 shrink-0 sm:w-56"
              >
                <div className="relative aspect-4/3 w-full overflow-hidden rounded-sm border-4 border-white bg-ink-100 shadow-card">
                  <Image
                    src={src}
                    alt=""
                    fill
                    sizes="(min-width: 640px) 224px, 160px"
                    className="object-cover"
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
