// What goes over a hero slide that is a PHOTOGRAPH rather than the
// client's artwork.
//
// Its own file for the same reason hero-washes.tsx is: hero-carousel
// is about timing, pausing and crossfading, and this is a measured
// treatment with a long reason attached.
//
// WHY IT EXISTS. Slide one is the artwork rebuilt by
// scripts/build-hero-art, and the headline is maroon and gold on
// light, which is exactly right for a drawing and measures
// beautifully over it. The other slides are crops from the client's
// Instagram. Over the elephants crop the headline measured 1.00:1 on
// a phone, which is not "a bit low": the type and the picture behind
// it were the same brightness, so the headline simply disappeared for
// seven seconds at a time on the first screen of the site.
//
// WHY A SCRIM AND NOT A SECOND TYPE COLOUR. White lettering on the
// photographs would mean the H1 changing colour in the middle of a
// crossfade, and it would couple the carousel to the headline. This
// way the treatment is stacked on the thing that is wrong and the
// drawing is left exactly as it was measured.

// Anything that is not the generated artwork gets the scrim,
// INCLUDING a pale photograph the client uploads later. That is the
// right way round: the cost of scrimming a photograph that did not
// need it is a slightly softer picture, and the cost of missing one
// is a headline nobody can read. `/images/hero-art-` is the same
// prefix versioned() keys on in home-hero.tsx.
//
// Takes the src rather than the slide, so this file imports nothing
// from hero-carousel and the two do not form a cycle.
export function isPhotograph(src: string): boolean {
  return !src.startsWith("/images/hero-art-");
}

// Two layers, measured over the darkest crop rather than guessed.
//
// The flat veil lifts the whole frame so the edges of the lettering
// and the eyebrow's gold rules have something to sit on, and the
// ellipse does the real work where the words are: high and right of
// centre, which is where home-hero puts the type at both sizes.
//
// It is much heavier than the washes in hero-washes.tsx, and that is
// the point. Those are tuned to the drawing and must stay gentle,
// because bleaching the drawing throws away the thing people came to
// look at. There is no such loss here: these are backdrops, and a
// photograph softened into morning mist is a better backdrop for
// maroon type than the photograph was.
//
// Measured, worst pixel under the glyph boxes, phone 360 with no
// wash above it, which is what a phone now gets:
//
//                   EXPLORE   UNEXPLORED &   Exotic Places
//     artwork        9.29      10.53          4.52   (no scrim)
//     Theyyam        9.75       8.17          3.79
//     tea hills     12.86      10.03          4.37
//     Vagamon       11.90       9.85          4.64
//     Konni         10.34       7.94          3.90
//
// against the 4.5 / 3 / 3 those three lines need. Before any scrim
// existed the elephants crop measured 4.45 / 1.00 / 1.00 on a phone,
// which is the headline and the picture at the same brightness.
//
// RE-MEASURE after changing these numbers or the slideshow images.
// The method is the one in CLAUDE.md: sample the GLYPH boxes through
// a Range, draw the image into a canvas with the same object-cover
// mapping, then paint the same gradients over it in the same order.
// A very dark photograph can still defeat it; this holds the ones the
// client has, with room to spare, and is not a licence to stop
// looking.
// TWO OF THEM, one per breakpoint, because the phone can afford a
// lighter touch and needs one.
//
// hero-washes.tsx is desktop-only now, so on a phone this is the only
// thing between the headline and the photograph: it stopped having to
// cover for a wash that was also there. The client said the picture
// was not fully clear through it, which it was not.
//
// The flat veil is what she was seeing, so that is where the change
// is: 0.42 to 0.36. The ellipse barely moves, because it is the part
// holding the darkest slides up.
export function PhotographScrim() {
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 lg:hidden"
        style={{
          backgroundImage: [
            "radial-gradient(ellipse 51% 51% at 55% 36%, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.88) 45%, rgba(255,255,255,0.65) 72%, rgba(255,255,255,0.22) 90%, rgba(255,255,255,0) 100%)",
            "linear-gradient(rgba(255,255,255,0.36), rgba(255,255,255,0.36))",
          ].join(", "),
        }}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden lg:block"
        style={{
          backgroundImage: [
            "radial-gradient(ellipse 52% 52% at 55% 36%, rgba(255,255,255,0.94) 0%, rgba(255,255,255,0.90) 45%, rgba(255,255,255,0.66) 72%, rgba(255,255,255,0.22) 90%, rgba(255,255,255,0) 100%)",
            "linear-gradient(rgba(255,255,255,0.42), rgba(255,255,255,0.42))",
          ].join(", "),
        }}
      />
    </>
  );
}
