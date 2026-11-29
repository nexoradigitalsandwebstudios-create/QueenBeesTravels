import Image from "next/image";

import { ART_VERSION } from "@/lib/art-version";

// The Theyyam and the Kathakali that lean in from the edges beside the
// button on a phone.
//
// Decoration, and nothing else: they carry alt="" and sit behind the
// content with pointer-events-none, so they can never swallow a tap
// meant for the button in front of them. That is not hypothetical. The
// white veil over the hero slideshow did exactly that and the carousel
// dots underneath it were dead for a while before anyone noticed.
//
// They are cropped off the client's own artwork and bleed off the left
// and right edges there too, so there is no need to fit a whole figure
// on a 375px screen.
//
// How far out they sit is not decoration, it is clearance. The button
// between them is the widest thing on the phone layout, and at -left-3
// the Theyyam ran 15px underneath it: a dancer with a magenta pill
// through his chest. The drawing keeps about 8% of the width clear on
// each side of the button, and these offsets are what reproduce that.
export function HeroFlankingFigures() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <Image
        src={`/images/figure-theyyam.png?v=${ART_VERSION}`}
        alt=""
        width={360}
        height={760}
        sizes="120px"
        className="absolute -left-7 bottom-0 h-32 w-auto opacity-95"
      />
      <Image
        src={`/images/figure-kathakali.png?v=${ART_VERSION}`}
        alt=""
        width={364}
        height={800}
        sizes="120px"
        className="absolute -right-7 bottom-0 h-32 w-auto opacity-95"
      />
    </div>
  );
}
