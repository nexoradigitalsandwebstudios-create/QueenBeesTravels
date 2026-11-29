import sharp from "sharp";
import path from "node:path";

import { toHsl, toRgb } from "./hsl";
import { recolourOutfit } from "./recolour-outfit";

// Turns the supplied walk-cycle GIF into the two files the About us
// section serves.
//
// The source is a 426x400 GIF of nine frames at 140ms, 391KB, and it
// is in design/animation/ rather than public/ for the same reason the
// mockups are: nothing should be able to serve it by accident.
//
// Three things happen to it.
//
// 1. WEBP INSTEAD OF GIF. 391KB down to about 125KB for the same nine
//    frames. This site's visitors are on Indian mobile data and the
//    picture is decoration, so a quarter of a megabyte for it was not
//    a reasonable thing to send.
//
// 0. THE OUTFIT IS PUT INTO BRAND COLOURS, before anything else: gold
//    blouse, black trousers, pink backpack, at the client's request.
//    scripts/recolour-outfit.ts owns that and explains it.
//
//    It runs FIRST, and that is not arbitrary. warmTheBlues below
//    moves the sky to hue 40, which is almost exactly the hue of the
//    new blouse, so running it first would hand those rules a sky the
//    same colour as the clothes.
//
// 2. THE BLUE BACKGROUND IS WARMED. The drawing is a cool blue
//    airport and it sits in a warm grey section between cream bands,
//    where it read as a postcard somebody had dropped on the page.
//    Only the blues move: the hue band 185-268 is the sky, the glass
//    and the apron, and nothing on the woman falls in it.
//
// It used to write a still frame too, for prefers-reduced-motion. The
// client asked for the picture to move for everyone, so that is gone;
// about-traveller.tsx records what to restore if it ever comes back.
//
//    The suitcase is deliberately LEFT ALONE. It samples at h37 s97,
//    and gold-400 in this site's palette is h40 s85: it is already
//    almost exactly the brand gold, and recolouring it would throw
//    that away.
//
// Called by build-hero-art.ts rather than run on its own, so the two
// files it writes are covered by the same ART_VERSION hash as
// everything else in public/images.

const SOURCE = path.join(process.cwd(), "design", "animation", "about-traveller-source.gif");
const OUT = path.join(process.cwd(), "public", "images");

const PAGE_HEIGHT = 400;
const FRAME_DELAY_MS = 140;

// The blues to move, and where to move them to.
const BLUE_FROM = 185;
const BLUE_TO = 268;
const WARM_HUE = 40;
const WARM_SATURATION_SCALE = 0.55;

function warmTheBlues(data: Buffer) {
  for (let i = 0; i < data.length; i += 4) {
    const { h, s, l } = toHsl(data[i], data[i + 1], data[i + 2]);
    if (h < BLUE_FROM || h > BLUE_TO || s < 0.04) {
      continue;
    }
    const [r, g, b] = toRgb(WARM_HUE, s * WARM_SATURATION_SCALE, l);
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}

export async function buildAboutAnimation() {
  const { data, info } = await sharp(SOURCE, { animated: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Brand colours first, then the sky. See the note at the top of
  // this file for why that order is load-bearing.
  recolourOutfit(data, info.width, PAGE_HEIGHT);
  warmTheBlues(data);

  // pageHeight has to go INSIDE the raw options. Passed as a sibling
  // of `raw` it is silently ignored and the result is one tall still
  // image rather than nine frames.
  const strip = sharp(data, {
    raw: {
      width: info.width,
      height: info.height,
      channels: 4,
      pageHeight: PAGE_HEIGHT,
    },
  });

  await strip
    .clone()
    .webp({ quality: 78, effort: 6, loop: 0, delay: FRAME_DELAY_MS })
    .toFile(path.join(OUT, "about-traveller.webp"));


}
