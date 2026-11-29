import Link from "next/link";

import { HeroCarousel } from "@/components/hero-carousel";
import { HeroFeatures } from "@/components/hero-features";
import { HeroFlankingFigures } from "@/components/hero-flanking-figures";
import { HeroHeadline } from "@/components/hero-headline";
import { HeroWashes } from "@/components/hero-washes";
import { ART_VERSION } from "@/lib/art-version";
import type { SiteSettings } from "@/lib/site-content";

// The hero, built to the client's artwork.
//
// The type is MAROON AND GOLD ON LIGHT, which is the opposite of the
// trip detail hero and of everything written in CLAUDE.md about
// scrims. Nothing is darkened here. The artwork carries a pale misty
// centre of its own and the ink sits on it the way ink sits on paper.
//
// EVERYTHING HERE IS SIZED IN vw, not in rem.
//
// That is the whole trick, and it took three goes to see it. Each
// artwork is a drawing with the type drawn into it, so the hero is
// not a box with some text in it: it is that drawing, scaled. With
// rem type the words kept their size while the picture shrank, so at
// 1280 the button fell through the wave, and making the box taller to
// fit them cropped a third off each side and threw away the woman and
// the dancers. The numbers are the drawings' own, divided by 1536 for
// the wide one and 1024 for the phone. See CLAUDE.md.
//
// The two breakpoints are genuinely different layouts, not one layout
// reflowed, because the artwork is:
//
//   desktop  everything inside the picture: headline, the five
//            promises and the button, with the gold curve and the
//            dancers filling the right third.
//   phone    the picture holds the headline only. The promises and
//            the button sit on white underneath it, with a Theyyam
//            and a Kathakali leaning in from the edges.
//
// So the promises and the button are written twice, once in each
// branch, rather than being moved about with negative margins. Two
// plain blocks that each read top to bottom beat one block that has
// to be unpicked at 2am.

function HeroCallToAction() {
  return (
    <Link
      href="/trips"
      className="inline-flex min-h-13 items-center gap-2.5 rounded-full bg-magenta-600 px-5 text-[0.95rem] font-semibold text-white no-underline shadow-brand transition-colors duration-200 hover:bg-magenta-700 sm:gap-3 sm:px-8 sm:text-base lg:min-h-0 lg:gap-[1vw] lg:px-[2.6vw] lg:py-[1.05vw] lg:text-[clamp(0.85rem,1.12vw,1.1rem)]"
    >
      Explore Our Journeys
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="h-5 w-5 lg:h-[1.5vw] lg:max-h-6 lg:w-[1.5vw] lg:max-w-6"
      >
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4 12h15m-6-6l6 6-6 6"
        />
      </svg>
    </Link>
  );
}

// Only the GENERATED artwork gets the cache-busting version. The
// client's own uploads keep their plain path, because rebuilding the
// drawings is no reason to make every visitor download her
// photographs again.
function versioned(src: string) {
  if (!src.startsWith("/images/hero-art-")) {
    return src;
  }
  return `${src}?v=${ART_VERSION}`;
}

export function HomeHero({ settings }: { settings: SiteSettings }) {
  // heroImagesMobile is paired with heroImages BY POSITION, and a
  // blank entry means this slide has no separate phone version.
  const slides = settings.heroImages.map((src, index) => {
    const mobileSrc = settings.heroImagesMobile[index];
    if (mobileSrc) {
      return { src: versioned(src), mobileSrc: versioned(mobileSrc) };
    }
    return { src: versioned(src) };
  });

  return (
    <section className="relative bg-surface">
      {/* THE PICTURE

          The box takes the ARTWORK's own aspect ratio from sm up, so
          the whole 1536x548 drawing is on screen at every width and
          object-cover never has sides to crop. max-h is the other end
          of it: past about 1850px the ratio would make the hero taller
          than a laptop screen, and once the box is WIDER in ratio than
          the artwork, cover crops top and bottom instead, which costs
          nothing but sky. */}
      {/* Phone drawing 1024x640, wide one 1536x548: the box takes
          whichever ratio belongs to the picture it is showing, so
          object-cover never has anything to crop. */}
      {/* w-full is LOAD-BEARING and is the fix for a real bug.

          With `aspect-ratio` and a `min-height` but no stated width,
          Chrome resolves the width FROM the height: the ratio is 1.6,
          the floor is 240px, so the box came out 384px wide whatever
          the screen was. On any phone narrower than that, which is
          most of them, the hero stuck 24px past the right edge and the
          whole page could be dragged sideways. It was invisible at
          390px and obvious at 360.

          A stated width settles it the other way round: 100% of the
          parent, then the ratio gives the height, then min-height
          raises it if the screen is very narrow, and object-cover
          crops a sliver of sky rather than the page growing.

          The floor is 11rem rather than the 15rem it was. At 15rem it
          engaged on every phone under 384px and made the box TALLER
          than the drawing's own ratio, so object-cover went back to
          cropping the sides: twelve pixels off each edge of a
          composition measured to the pixel. At 11rem nothing under
          282px reaches it, so every real phone now shows the whole
          phone drawing uncropped, and the hero is fifteen pixels
          shorter, which the reel below needed. */}
      <div className="relative w-full aspect-[1024/640] min-h-[11rem] overflow-hidden lg:aspect-[1536/548] lg:min-h-0 lg:max-h-[40rem]">
        <HeroCarousel slides={slides} />

        {/* Two measured gradients over the picture. See hero-washes:
            the reasons are long and they are all in there. */}
        <HeroWashes />

        {/* The extra left padding is how the type column is pushed
            RIGHT OF CENTRE, which is where the artwork puts it.
            
            Measured off the drawing: the headline spans x557 to x1125
            of 1536, so its centre is 841, not the 768 you would get by
            centring. The woman and the foliage fill the left third, so
            type centred in the box reads as crowding her; the drawing
            leans everything 4.8% to the right to balance her, and the
            two washes below are moved to 55% to follow it. With
            items-center, padding one side is all it takes. */}
        <div className="relative mx-auto flex max-w-5xl flex-col items-center pb-[10vw] pl-[33vw] pr-4 pt-[8vw] text-center lg:max-w-none lg:px-6 lg:pb-[4.2vw] lg:pl-[9.6vw] lg:pt-[2.6vw]">
          <HeroHeadline />

          {/* Desktop only: the promises and the button sit inside the
              picture. On a phone they are on white below it. */}
          <div className="hidden w-full flex-col items-center lg:flex">
            {/* 38vw, not max-w-4xl.
                
                The artwork puts the five promises across the middle
                third of the picture, x575 to x1150 of 1536, and that
                is not a styling detail: outside that band they leave
                the misty centre and land on the woman's saree on one
                side and the Theyyam's red headdress on the other.
                Measured at max-w-4xl they came out at 1.83:1 and
                1.03:1 against the 4.5:1 small text needs. Narrow
                enough to stay on the mist is the same thing as
                narrow enough to match the drawing. */}
            <div className="mt-[2.4vw] w-full lg:max-w-[38vw]">
              <HeroFeatures />
            </div>
            <div className="mt-[2.2vw]">
              <HeroCallToAction />
            </div>
          </div>
        </div>

        {/* The wave sits INSIDE the picture, lifting the white band
            into it. Below the band it would be white on white. */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 80"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 block h-7 w-full text-surface lg:h-[3.4vw]"
        >
          <path
            fill="currentColor"
            d="M0 80V34c180 26 340 34 480 24s280-40 480-40 300 22 480 34v28z"
          />
        </svg>
      </div>

      {/* PHONE ONLY: the promises and the button on white, with a
          Theyyam and a Kathakali leaning in from the edges. */}
      {/* Tighter below sm than it was, and that is the client's ask
          rather than a styling whim: the reel of past trip
          photographs had to reach the first screen on a phone. Every
          number here is restored at sm. See CLAUDE.md, "The first
          screen on a phone". */}
      <div className="px-4 pb-2 pt-4 text-center sm:pt-6 lg:hidden">
        <HeroFeatures />

        {/* The dancers lean in beside the BUTTON, not beside the
            promises. They were around the whole block and ended up
            standing on top of "Safe & Secure Travel" and "Rewards &
            Benefits" at 375px, which is the one width this layout
            exists for. */}
        <div className="relative mt-4 overflow-hidden py-5 sm:mt-8 sm:py-9">
          <HeroFlankingFigures />
          <div className="relative">
            <HeroCallToAction />
          </div>
        </div>
      </div>
    </section>
  );
}
