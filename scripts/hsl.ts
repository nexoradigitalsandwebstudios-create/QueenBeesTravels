// HSL conversion, for the two scripts that recolour parts of a
// drawing by hue rather than by replacing flat colours.
//
// Its own file because it is colour-space arithmetic and nothing
// else: recolour-outfit.ts is about which pixels are which garment,
// and build-about-animation.ts is about turning a GIF into a WebP.
// Neither wants forty lines of this in the middle of it.

export type Hsl = { h: number; s: number; l: number };

export function toHsl(r: number, g: number, b: number): Hsl {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const highest = Math.max(red, green, blue);
  const lowest = Math.min(red, green, blue);
  const lightness = (highest + lowest) / 2;

  if (highest === lowest) {
    return { h: 0, s: 0, l: lightness };
  }

  const span = highest - lowest;
  const saturation =
    lightness > 0.5 ? span / (2 - highest - lowest) : span / (highest + lowest);

  let hue: number;
  if (highest === red) {
    hue = (green - blue) / span + (green < blue ? 6 : 0);
  } else if (highest === green) {
    hue = (blue - red) / span + 2;
  } else {
    hue = (red - green) / span + 4;
  }

  return { h: hue * 60, s: saturation, l: lightness };
}

function hueToChannel(p: number, q: number, t: number): number {
  let shifted = t;
  if (shifted < 0) shifted += 1;
  if (shifted > 1) shifted -= 1;
  if (shifted < 1 / 6) return p + (q - p) * 6 * shifted;
  if (shifted < 1 / 2) return q;
  if (shifted < 2 / 3) return p + (q - p) * (2 / 3 - shifted) * 6;
  return p;
}

export function toRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const flat = Math.round(l * 255);
    return [flat, flat, flat];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue = h / 360;
  return [
    Math.round(hueToChannel(p, q, hue + 1 / 3) * 255),
    Math.round(hueToChannel(p, q, hue) * 255),
    Math.round(hueToChannel(p, q, hue - 1 / 3) * 255),
  ];
}
