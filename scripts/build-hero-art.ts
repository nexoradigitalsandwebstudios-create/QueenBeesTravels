import sharp from "sharp";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { buildAboutAnimation } from "./build-about-animation";

// Rebuilds the home page artwork from the client's own mockups.
//
//     npx tsx scripts/build-hero-art.ts
//
// WHY this exists: the mockups in design/mockups/ are flat pictures
// with the headline, the five promises and the button DRAWN INTO
// them. They cannot be used as a hero, because then none of that text
// is real text: it would not scale, it would not be searchable, a
// screen reader would find an empty page, and the client could not
// change a word of it without a new drawing.
//
// So the drawing is taken apart into layers that carry no text, and
// the words are set in HTML on top. Every rectangle below was measured
// off the mockups at full size. They are here, in a script that can be
// re-run, rather than done once by hand and forgotten.
//
// The mockups stay in design/mockups/ and are NEVER under public/.
// Serving one would put a second headline behind the real one.

const MOCKUPS = path.join(process.cwd(), "design", "mockups");
const DESKTOP = path.join(MOCKUPS, "home-desktop.jpg");
const MOBILE = path.join(MOCKUPS, "home-mobile.jpg");
const OUT = path.join(process.cwd(), "public", "images");

// The hero band of the desktop mockup: below the white header, above
// the wave. Everything else on that drawing is page, not picture.
const HERO_TOP = 98;
const HERO_HEIGHT = 548;
const HERO_WIDTH = 1536;

function horizontalFade(width: number, height: number, stops: string) {
  return Buffer.from(
    `<svg width="${width}" height="${height}">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="0">${stops}</linearGradient></defs>` +
      `<rect width="${width}" height="${height}" fill="url(#g)"/></svg>`,
  );
}

// The desktop hero: the woman on the left, the gold curve and the
// dancers on the right, and a tea-hill panorama joining them.
//
// The middle has to be invented, because on the mockup it is covered
// by the drawn headline. It comes from the one clean stretch of
// landscape either mockup has, which is on the PHONE drawing below its
// own type. Two copies, the second mirrored, so the same hill does not
// appear twice in a row.
async function buildDesktopArt() {
  const panorama = await sharp(MOBILE)
    .extract({ left: 560, top: 450, width: 464, height: 310 })
    .resize({ height: HERO_HEIGHT })
    .png()
    .toBuffer();
  const panoramaWidth = (await sharp(panorama).metadata()).width ?? 0;

  const mirrored = await sharp(panorama)
    .flop()
    .ensureAlpha()
    .composite([
      {
        input: horizontalFade(
          panoramaWidth,
          HERO_HEIGHT,
          '<stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.16" stop-color="#fff" stop-opacity="1"/>',
        ),
        blend: "dest-in",
      },
    ])
    .png()
    .toBuffer();

  const background = await sharp({
    create: { width: HERO_WIDTH, height: HERO_HEIGHT, channels: 3, background: "#eaf0e8" },
  })
    .composite([
      { input: panorama, left: 170, top: 0 },
      { input: mirrored, left: 170 + panoramaWidth - 140, top: 0 },
    ])
    .png()
    .toBuffer();

  // Left of x=548 the mockup is clean; at 548 the drawn headline starts.
  const leftSceneWidth = 548;
  const leftScene = await sharp(DESKTOP)
    .extract({ left: 0, top: HERO_TOP, width: leftSceneWidth, height: HERO_HEIGHT })
    .ensureAlpha()
    .composite([
      {
        input: horizontalFade(
          leftSceneWidth,
          HERO_HEIGHT,
          '<stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="0.72" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>',
        ),
        blend: "dest-in",
      },
    ])
    .png()
    .toBuffer();

  // Right of x=1142 is clean again: the gold curve and the dancers.
  const rightSceneLeft = 1142;
  const rightSceneWidth = HERO_WIDTH - rightSceneLeft;
  const rightScene = await sharp(DESKTOP)
    .extract({ left: rightSceneLeft, top: HERO_TOP, width: rightSceneWidth, height: HERO_HEIGHT })
    .ensureAlpha()
    .composite([
      {
        input: horizontalFade(
          rightSceneWidth,
          HERO_HEIGHT,
          '<stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.3" stop-color="#fff" stop-opacity="1"/>',
        ),
        blend: "dest-in",
      },
    ])
    .png()
    .toBuffer();

  // Sized by HEIGHT against the phone drawing, not by width. There it
  // fills 27% of the picture's height; the desktop picture is much
  // wider and a little shorter, so matching the width instead would
  // put a branch across a third of the sky.
  const bougainvillea = await sharp(await buildBougainvillea())
    .resize({ height: Math.round(HERO_HEIGHT * 0.3) })
    .png()
    .toBuffer();

  await sharp(background)
    .composite([
      { input: leftScene, left: 0, top: 0 },
      { input: rightScene, left: rightSceneLeft, top: 0 },
      // Last, so it hangs in front of the green branch already in that
      // corner, and a little off the top-left so it reads as coming in
      // from outside the frame rather than starting at the edge.
      { input: bougainvillea, left: -18, top: -10 },
    ])
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(path.join(OUT, "hero-art-desktop.jpg"));
}

// The phone hero is its OWN drawing, not the wide one cropped: it has
// bougainvillea in the top corner and frangipani at the woman's feet,
// neither of which is on the desktop drawing at all, and it leaves the
// dancers out because they move down beside the button.
//
// So it is rebuilt from the phone mockup in three bands, which is what
// its own clean areas allow:
//
//   y 130-212   sky across the full width, clean
//   y 212-455   the drawn headline sits here; only the left column and
//               a narrow strip past x=955 are clean
//   y 455-790   landscape across the full width, clean
//
// The missing middle is filled by stretching that narrow right-hand
// strip of sky sideways. Sky is near enough horizontal bands that
// widening it does not read as a smear, which is not true of the
// landscape lower down.
const MOBILE_HERO_TOP = 130;
const MOBILE_HERO_WIDTH = 1024;
const MOBILE_HERO_HEIGHT = 640;

async function buildMobileArt() {
  // The one column of sky the drawn headline does not cover.
  const sky = await sharp(MOBILE)
    .extract({ left: 955, top: MOBILE_HERO_TOP, width: 69, height: 340 })
    .resize({ width: MOBILE_HERO_WIDTH, height: 340, fit: "fill" })
    .blur(1.2)
    .png()
    .toBuffer();

  // Everything below the headline is clean right across.
  const landscape = await sharp(MOBILE)
    .extract({ left: 0, top: 455, width: MOBILE_HERO_WIDTH, height: 315 })
    .png()
    .toBuffer();

  // The left column carries the bougainvillea, the woman and the
  // frangipani, and the headline never reaches into it.
  const columnWidth = 368;
  const leftColumn = await sharp(MOBILE)
    .extract({
      left: 0,
      top: MOBILE_HERO_TOP,
      width: columnWidth,
      height: MOBILE_HERO_HEIGHT,
    })
    .ensureAlpha()
    .composite([
      {
        input: horizontalFade(
          columnWidth,
          MOBILE_HERO_HEIGHT,
          '<stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="0.86" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>',
        ),
        blend: "dest-in",
      },
    ])
    .png()
    .toBuffer();

  // The mockup has its own carousel dots painted into the tea bushes.
  // The real ones are drawn by hero-carousel.tsx, so these have to go
  // or there are two sets. Patched over with a slab of the same bushes
  // from further along the same rows.
  const dotPatch = await sharp(MOBILE)
    .extract({ left: 620, top: 688, width: 150, height: 52 })
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: MOBILE_HERO_WIDTH,
      height: MOBILE_HERO_HEIGHT,
      channels: 3,
      background: "#dfeaf4",
    },
  })
    .composite([
      { input: sky, left: 0, top: 0 },
      { input: landscape, left: 0, top: 455 - MOBILE_HERO_TOP },
      { input: dotPatch, left: 440, top: 688 - MOBILE_HERO_TOP },
      { input: leftColumn, left: 0, top: 0 },
    ])
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(path.join(OUT, "hero-art-mobile.jpg"));
}

// Lifts a figure off the near-white paper it was drawn on.
//
// It FLOOD FILLS inward from the edges rather than removing every pale
// pixel in the picture, and that is the whole point of it. Keying on
// brightness alone ate the Theyyam's white moustache and the whites of
// both figures' eyes, because those are as pale as the paper. Adding a
// saturation test did not save them either.
//
// Paper is the pale region you can REACH from outside the picture.
// The moustache is pale too, but it is surrounded by red, so the fill
// never gets to it. That is the difference, and no per-pixel rule can
// express it.
//
// Without this the leftover paper showed up on a phone as a pale
// rectangle behind each dancer, which read as a stray card sitting on
// the page rather than as a figure leaning in from the edge.
const PAPER_LOWEST = 205;
const PAPER_SATURATION = 42;

// Sky is paler and bluer than paper, so it needs its own pair. The
// bougainvillea hangs against sky rather than against the white
// margin, and the paper numbers left most of it behind.
const SKY_LOWEST = 175;
const SKY_SATURATION = 70;

// The two thresholds are the only thing that differs between lifting a
// figure off paper and lifting a branch off sky, so they are arguments
// rather than a second copy of the fill.
async function floodKeyBackground(
  source: string,
  rect: { left: number; top: number; width: number; height: number },
  resizeWidth: number | undefined,
  lowestAbove: number,
  saturationBelow: number,
) {
  let pipeline = sharp(source).extract(rect);
  if (resizeWidth) {
    pipeline = pipeline.resize({ width: resizeWidth });
  }

  const { data, info } = await pipeline.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;

  function isPaper(index: number) {
    const lowest = Math.min(data[index], data[index + 1], data[index + 2]);
    const saturation = Math.max(data[index], data[index + 1], data[index + 2]) - lowest;
    return lowest > lowestAbove && saturation < saturationBelow;
  }

  // Breadth first from every border pixel. A plain array used as a
  // queue with a read cursor, rather than shift(), which is O(n) and
  // turns a 360x760 image into a noticeable pause.
  const paper = new Uint8Array(width * height);
  const queue: number[] = [];
  function visit(x: number, y: number) {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const pixel = y * width + x;
    if (paper[pixel]) return;
    if (!isPaper(pixel * 4)) return;
    paper[pixel] = 1;
    queue.push(pixel);
  }

  for (let x = 0; x < width; x++) {
    visit(x, 0);
    visit(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    visit(0, y);
    visit(width - 1, y);
  }

  for (let cursor = 0; cursor < queue.length; cursor++) {
    const pixel = queue[cursor];
    const x = pixel % width;
    const y = (pixel - x) / width;
    visit(x - 1, y);
    visit(x + 1, y);
    visit(x, y - 1);
    visit(x, y + 1);
  }

  for (let pixel = 0; pixel < paper.length; pixel++) {
    if (paper[pixel]) {
      data[pixel * 4 + 3] = 0;
    }
  }

  // One feathering pass, so the cut edge is not a staircase. A kept
  // pixel touching the paper fades in proportion to how pale it is.
  const feathered = Uint8Array.from(data);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const pixel = y * width + x;
      if (paper[pixel]) continue;
      const touchesPaper =
        paper[pixel - 1] || paper[pixel + 1] || paper[pixel - width] || paper[pixel + width];
      if (!touchesPaper) continue;
      const lowest = Math.min(data[pixel * 4], data[pixel * 4 + 1], data[pixel * 4 + 2]);
      if (lowest > 170) {
        feathered[pixel * 4 + 3] = Math.round((255 * (235 - lowest)) / 65);
      }
    }
  }

  return sharp(Buffer.from(feathered), { raw: { width, height, channels: 4 } }).png({
    compressionLevel: 9,
  });
}

async function keyOutPaper(
  source: string,
  rect: { left: number; top: number; width: number; height: number },
  outputName: string,
  resizeWidth?: number,
) {
  const keyed = await floodKeyBackground(
    source,
    rect,
    resizeWidth,
    PAPER_LOWEST,
    PAPER_SATURATION,
  );
  await keyed.toFile(path.join(OUT, outputName));
}

// The bougainvillea that hangs into the top-left corner.
//
// It exists only on the PHONE drawing. The desktop drawing has a plain
// green branch in that corner instead, and the client asked for the
// flowers on both, so the branch is lifted off the phone drawing and
// composited over the desktop one. The green branch stays underneath:
// two layers of foliage in a corner read as a dense corner, which is
// what the phone drawing does anyway.
//
// y126 to y300 on purpose. A few rows lower and the crop catches the
// crown of the woman's straw hat, which then floats in the sky above
// the real one.
async function buildBougainvillea() {
  const keyed = await floodKeyBackground(
    MOBILE,
    { left: 0, top: 126, width: 300, height: 174 },
    undefined,
    SKY_LOWEST,
    SKY_SATURATION,
  );
  return keyed.toBuffer();
}

// The palm shadow is not a thing on paper, it is an absence of light,
// so keying it like the figures would leave nothing. It becomes an
// alpha mask instead: how dark a pixel is becomes how opaque it is,
// over one flat warm grey.
async function buildPalmShadow() {
  const { data, info } = await sharp(DESKTOP)
    .extract({ left: 1252, top: 680, width: 284, height: 142 })
    .resize({ width: 572 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  for (let i = 0; i < data.length; i += 4) {
    const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
    const darkness = Math.max(0, 252 - brightness);
    data[i] = 150;
    data[i + 1] = 152;
    data[i + 2] = 146;
    data[i + 3] = Math.min(255, Math.round(darkness * 5));
  }

  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT, "palm-shadow.png"));
}

// Everything that caches one of these pictures keys on its PATH and
// not on its contents: Next's own optimiser, the browser, and in
// production whatever CDN is in front of the site. Rebuild a picture
// under the same name and they all keep serving the old one.
//
// That is not a development annoyance, it is a deployment bug waiting
// to happen: push new artwork and visitors keep the old for as long as
// the cache header says, which for Next's optimiser is up to a year.
//
// So the generated files carry a version in their URL. The components
// read ART_VERSION and append it, and when any of the pictures change
// the string changes and every cache misses at once. Nothing has to be
// cleared or restarted by hand.
const VERSION_MODULE = path.join(process.cwd(), "lib", "art-version.ts");

function writeArtVersion(fileNames: string[]) {
  const digest = crypto.createHash("sha256");
  for (const name of fileNames) {
    digest.update(fs.readFileSync(path.join(OUT, name)));
  }
  const version = digest.digest("hex").slice(0, 10);

  fs.writeFileSync(
    VERSION_MODULE,
    [
      "// GENERATED by scripts/build-hero-art.ts. Do not edit by hand.",
      "//",
      "// A hash of every generated artwork file, appended to their urls",
      "// so that rebuilding the artwork cannot be served from a cache.",
      "// See the comment in that script for why this exists.",
      `export const ART_VERSION = "${version}";`,
      "",
    ].join("\n"),
    "utf8",
  );
  console.log("");
  console.log(`lib/art-version.ts  ART_VERSION = ${version}`);
  console.log("");
  console.log("RESTART THE DEV SERVER. next.config.ts reads ART_VERSION");
  console.log("into images.localPatterns and only reads it at startup, so");
  console.log("until you do, next/image rejects the new urls with a 500.");
  return version;
}

async function main() {
  await buildDesktopArt();
  await buildMobileArt();
  // y925 is just below the five promises and y1270 just above the
  // white wave: a row lower and the Kathakali crop catches the word
  // "Benefits", a row further down and both catch the wave as a pale
  // wedge the flood fill cannot reach, because it is not connected to
  // an edge.
  await keyOutPaper(MOBILE, { left: 0, top: 925, width: 180, height: 345 }, "figure-theyyam.png", 360);
  await keyOutPaper(MOBILE, { left: 842, top: 935, width: 182, height: 335 }, "figure-kathakali.png", 364);
  await keyOutPaper(DESKTOP, { left: 85, top: 672, width: 215, height: 100 }, "stamp-postmark.png", 430);
  // The horizontal logo lockup out of the header band: the bee, then
  // "Queen Bees" beside it with the tagline underneath.
  //
  // public/logo.png is the SQUARE lockup, bee stacked above the words,
  // and it is the only one the client supplied as a file. Setting the
  // words again in web type next to it was never going to match: the
  // wordmark is hand-lettered script, with "Bees" in a pink that is
  // not in the site palette.
  await keyOutPaper(MOBILE, { left: 45, top: 8, width: 400, height: 120 }, "logo-wordmark.png", 800);
  await buildPalmShadow();
  // Its own file, called from here so the two webps it writes are
  // covered by the same ART_VERSION hash as everything else.
  await buildAboutAnimation();

  const generated = [
    "hero-art-desktop.jpg",
    "hero-art-mobile.jpg",
    "figure-theyyam.png",
    "figure-kathakali.png",
    "stamp-postmark.png",
    "palm-shadow.png",
    "logo-wordmark.png",
    "about-traveller.webp",
  ];

  for (const name of generated) {
    const meta = await sharp(path.join(OUT, name)).metadata();
    console.log(`${name}  ${meta.width}x${meta.height}`);
  }

  writeArtVersion(generated);
}

main().catch((error) => {
  console.error("Could not rebuild the hero artwork:", error);
  process.exitCode = 1;
});
