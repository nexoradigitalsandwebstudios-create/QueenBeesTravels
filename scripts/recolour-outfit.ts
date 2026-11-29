// Putting the traveller in Queen Bees colours.
//
// The client supplied the walk cycle as stock artwork: cream blouse,
// dark maroon trousers, brown backpack. She asked for the brand
// instead, so the blouse becomes gold, the trousers black and the
// backpack pink, which is the bee and the wordmark.
//
// Its own file rather than more of build-about-animation.ts, which is
// about turning a GIF into a WebP. This is about which pixels are
// which garment, and that is the part with all the reasons in it.
//
// IT RUNS BEFORE warmTheBlues, and the order is not arbitrary. That
// pass moves the cool blue airport to hue 40, which is almost exactly
// the hue of the new blouse. Run afterwards, these rules would see a
// sky the same colour as the clothes and repaint half the picture.
//
// NOTHING HERE IS A FLAT FILL. Each garment keeps its own lightness
// structure, remapped into a new range, so the folds, the shading and
// the line work survive. A flat fill turns a drawing into a sticker.

import { toHsl, toRgb, type Hsl } from "./hsl";

// Hue runs 0-360 and three of the four things here sit either side of
// zero, so they are compared on a scale that runs through it.
function signedHue(hue: number): number {
  return hue > 180 ? hue - 360 : hue;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

// Measured off frame zero of the source, not guessed. Each garment was
// sampled at a dozen points and the ranges are drawn round what came
// back:
//
//     blouse    #f5e2d4  h25 s0.62 l0.90   cream, LOW saturation
//     skin      #fac1a1  h22 s0.90 l0.81   same hue, HIGH saturation
//     trousers  #492829  h358 s0.29 l0.22
//     hair      #331e1c  h5  s0.29 l0.15   same family as the trousers
//     backpack  #7b412b  h16 s0.48 l0.33
//     suitcase  #fcb545  h37 s0.97 l0.63   left alone, see below
//
// Two pairs collide and each is separated differently.
//
// BLOUSE AND SKIN are the same hue and only saturation tells them
// apart: the blouse tops out at 0.67 and skin starts at 0.87. That is
// the whole reason the blouse rule has an upper saturation bound,
// which looks odd until you try it without one and get a yellow face.
//
// TROUSERS AND HAIR are the same colour outright, so only position
// separates them. See the waist constants below.

// The backpack, including the strap that runs up over her shoulder.
// Boxed because the same brown appears in the hair outline and round
// the suitcase, and a strap that stayed brown while the bag went pink
// would read as a mistake rather than as a detail.
const BAG_BOX = { x0: 142, x1: 250, y0: 84, y1: 196 };

// Where the trousers start, and it is TWO numbers because her hair is
// the same colour as her trousers and hangs down her back to roughly
// the same height.
//
// Above HIP_Y the trousers are only the waistband, which sits to the
// right of x=WAIST_X; everything to the left of it up there is hair.
// Below HIP_Y the hair has ended and both legs count, so the limit
// drops to LEG_X, which keeps the suitcase's dark outline out.
//
// WAIST_Y is 136 because the blouse's hem is the last cream pixel at
// y135. It was 148 for a while and the eight rows in between stayed
// maroon, which looked exactly like a brown belt nobody had asked for.
const WAIST_Y = 136;
const HIP_Y = 152;
const WAIST_X = 203;
const LEG_X = 170;

// The blouse stops here. Her shoes are the same cream as the blouse,
// and so is the rim light down the outside of the trouser leg, so
// without a floor both turn gold. Her sleeve ends at y137, so this
// loses nothing.
const BLOUSE_FLOOR_Y = 150;

// Hue and saturation are set outright; lightness is remapped from
// whatever the original pixel had, which is what keeps the folds.
const GARMENTS = {
  // magenta-400 is #ea4fa2, h330 s0.80 l0.61. The bag lands either
  // side of that.
  bag: {
    hue: 332,
    saturation: 0.72,
    lightness: (l: number) => clamp(0.4 + (l - 0.16) * 0.85, 0.34, 0.72),
  },
  // Not pure black. A drawing with a dead flat #000 garment in it
  // reads as a hole, so this keeps a trace of warmth and a lightness
  // range wide enough to still show the folds of a wide-leg trouser.
  pants: {
    hue: 30,
    saturation: 0.06,
    lightness: (l: number) => clamp(0.06 + (l - 0.15) * 0.45, 0.05, 0.22),
  },
  // gold-300 is #fbcf38, h44 s0.96 l0.60. The blouse is lifted to sit
  // around it rather than at the cream's own l0.90, which at this
  // saturation would be a pale butter yellow and would not read as
  // the brand colour at all.
  blouse: {
    hue: 45,
    saturation: 0.9,
    lightness: (l: number) => clamp(0.44 + (l - 0.7) * 0.9, 0.42, 0.7),
  },
};

type Garment = keyof typeof GARMENTS;

function garmentAt(x: number, y: number, pixel: Hsl): Garment | null {
  const hue = signedHue(pixel.h);
  const { s, l } = pixel;

  if (
    x >= BAG_BOX.x0 &&
    x <= BAG_BOX.x1 &&
    y >= BAG_BOX.y0 &&
    y <= BAG_BOX.y1 &&
    hue >= 6 &&
    hue <= 32 &&
    s >= 0.35 &&
    l >= 0.16 &&
    l <= 0.5
  ) {
    return "bag";
  }

  const belowHair = y >= HIP_Y ? x >= LEG_X : y >= WAIST_Y && x >= WAIST_X;
  if (belowHair && hue >= -14 && hue <= 20 && s >= 0.18 && s <= 0.45 && l <= 0.4) {
    return "pants";
  }

  if (
    y >= 85 &&
    y < BLOUSE_FLOOR_Y &&
    x >= 185 &&
    hue >= 12 &&
    hue <= 40 &&
    s >= 0.3 &&
    s <= 0.78 &&
    l >= 0.7
  ) {
    return "blouse";
  }

  return null;
}

// THE SUITCASE IS DELIBERATELY NOT IN HERE. It samples at h37 s0.97,
// and gold-400 is h40 s0.85: it is already almost exactly the brand
// gold, and every rule above excludes it, the blouse's by capping
// saturation at 0.78.
//
// `data` is the whole animation as one tall strip, so the y used for
// the rules is the row WITHIN a frame. Using the strip's own y would
// put every garment boundary in a different place on each of the nine
// frames.
export function recolourOutfit(
  data: Buffer,
  width: number,
  frameHeight: number,
): void {
  for (let i = 0; i < data.length; i += 4) {
    const pixelIndex = i / 4;
    const x = pixelIndex % width;
    const y = Math.floor(pixelIndex / width) % frameHeight;

    const pixel = toHsl(data[i], data[i + 1], data[i + 2]);
    const garment = garmentAt(x, y, pixel);
    if (!garment) {
      continue;
    }

    const recipe = GARMENTS[garment];
    const [r, g, b] = toRgb(
      recipe.hue,
      recipe.saturation,
      recipe.lightness(pixel.l),
    );
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}
