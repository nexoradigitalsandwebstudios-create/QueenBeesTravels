// The pale misty centre the artwork paints in, laid over the hero in
// CSS so it also lands on whatever the client adds to the slideshow
// later.
//
// Its own file because home-hero.tsx went past two hundred lines and
// this is the part of it that is a separate job: that file decides
// where everything sits at each breakpoint, and this one is a measured
// pair of gradients with the reasons attached.
//
// Measured, not guessed, and deliberately NOT strong enough to be a
// panel: a wash heavy enough to make the type trivially safe erased
// the drawing, which is the thing anyone actually came for. Radial
// percentages are HALF-extents, so 40% spans 80% of the box.
//
// TWO ELEMENTS rather than two layers of one backgroundImage, so the
// low one can carry a breakpoint. The high one comes FIRST so the low
// one still paints on top of it: a single backgroundImage paints its
// first-listed layer last, so keeping the old order would have
// reversed them.
//
// Not to be confused with the PhotographScrim in
// hero-photograph-scrim.tsx. That one is per slide, much heavier, and
// exists because a maroon headline cannot sit on a photograph at all.
// These two are tuned to the drawing and must stay gentle.
//
// BOTH ARE DESKTOP ONLY NOW. Each was measured off the phone
// separately and for the same finding: neither was carrying any
// contrast there, and both were visible as white ovals over the
// drawing. The measured figures are in CLAUDE.md, under
// "The home hero".
export function HeroWashes() {
  return (
    <>
      {/* HIGH AND WIDE, behind the headline.

          DESKTOP ONLY, which is the second of these two to be taken
          off the phone and for exactly the reason the first was: it
          was bleaching the picture and buying nothing. The client
          reported a white oval with the drawing not fully clear
          through it, and she was right.

          Measured at 360, every slide, with this wash and without it:

                        with           without
              artwork   10.70/10.73/4.83   9.29/10.53/4.52
              Theyyam   11.40/ 8.99/4.36  10.40/ 8.80/4.08
              tea hills 12.86/10.59/4.81  12.86/10.50/4.59
              Vagamon   12.77/10.46/5.04  12.22/10.37/4.86
              Konni     11.81/ 8.72/4.44  10.91/ 8.72/4.19

          against the 4.5 / 3 / 3 those three lines need. Removing it
          costs between nothing and a quarter of a point and never
          comes near a floor, because on a phone the type sits over
          the artwork's OWN painted mist, and every other slide has
          the photograph scrim, which is far stronger. On the wide
          layout it still does real work, so it stays there. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden lg:block"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 40% 56% at 55% 43%, rgba(255,255,255,0.80) 0%, rgba(255,255,255,0.68) 45%, rgba(255,255,255,0.34) 74%, rgba(255,255,255,0.08) 90%, rgba(255,255,255,0) 100%)",
        }}
      />

      {/* LOW AND NARROW, under the five promises and the button, which
          on the wide layout sit on tea bushes: the most saturated
          green in the picture, and maroon on that is nowhere near the
          4.5:1 small text needs.

          DESKTOP ONLY, because on a phone those two are on white BELOW
          the picture, so this had nothing over it and showed as a bare
          white oval bleaching the tea hills. It was doing no contrast
          work there either: the headline sits at 13-50% of the box and
          this ellipse spans 47-85%, so it never reaches the lettering,
          and the mobile figures are the same with it and without it. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden lg:block"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 28% 19% at 55% 66%, rgba(255,255,255,0.90) 0%, rgba(255,255,255,0.88) 62%, rgba(255,255,255,0.62) 84%, rgba(255,255,255,0.18) 94%, rgba(255,255,255,0) 100%)",
        }}
      />
    </>
  );
}
