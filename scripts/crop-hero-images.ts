import sharp from "sharp";
import path from "node:path";

// Cuts the hero slideshow photographs out of the Queen Bees Instagram
// posters.
//
// WHY this exists at all: every post on that account is a promotional
// flyer. The trip name, the date, the logo, the WhatsApp number and the
// Instagram handle are all baked into the image. Dropping one behind
// the hero headline puts a second headline behind the first, repeats
// the logo that is already in the header 100px away, prints a phone
// number at a size nobody can read, and advertises one specific past
// date that the client cannot change from the dashboard.
//
// So each entry below is the largest rectangle of its poster that holds
// photograph and nothing else, measured off the poster at full size.
// The rectangles are here, in a script that can be re-run, rather than
// done once by hand and forgotten: when the client posts something
// better, the next person needs to see how these were made.
//
// The sources are in design/instagram-posters/ and NOT in public/.
// They are never served: a poster behind the hero is the thing this
// script exists to avoid, so it should not be one typo away.
//
//     npx tsx scripts/crop-hero-images.ts
//
// The fourth poster, Chimminy Trek, is deliberately absent. Its date
// block sits inside the only clear strip, and the walker in it is cut
// off at the shoulders whichever way the strip is cut. There is no
// rectangle of that poster worth shipping.

const SOURCE_DIR = path.join(process.cwd(), "design", "instagram-posters");
const OUTPUT_DIR = path.join(process.cwd(), "public", "images");

type Crop = {
  from: string;
  to: string;
  left: number;
  top: number;
  width: number;
  height: number;
  // Only set where the clear rectangle is too narrow to fill a hero on
  // a desktop. See the Chekadi note below.
  upscaleTo?: number;
};

const CROPS: Crop[] = [
  {
    // Kaliyattam: the Theyyam dancer. The title sits above y=350 and
    // the logo block below y=1010, so the middle is clear.
    from: "qb-ig-1.jpg",
    to: "qb-hero-1.jpg",
    left: 0,
    top: 360,
    width: 1440,
    height: 650,
  },
  {
    // Kudukkathupara: the sunrise over the hills. Clear between the
    // "One Day Trip" line and the three photo cards lower down.
    from: "qb-ig-2.jpg",
    to: "qb-hero-2.jpg",
    left: 0,
    top: 545,
    width: 1440,
    height: 500,
  },
  {
    // Chekadi: the elephants crossing. This poster is a two-panel
    // carousel, so the clear band is only 706px wide: half the width of
    // the others. It is upscaled rather than left out because the
    // poster art is soft and painterly to begin with, so doubling it
    // costs almost nothing visible. A sharp photograph would not
    // survive this and should be cropped at its real size instead.
    from: "qb-ig-4.jpg",
    to: "qb-hero-4.jpg",
    left: 8,
    top: 800,
    width: 706,
    height: 348,
    upscaleTo: 1412,
  },
];

async function cropOne(crop: Crop) {
  let pipeline = sharp(path.join(SOURCE_DIR, crop.from)).extract({
    left: crop.left,
    top: crop.top,
    width: crop.width,
    height: crop.height,
  });

  if (crop.upscaleTo) {
    pipeline = pipeline.resize({ width: crop.upscaleTo, kernel: "lanczos3" });
  }

  const outputPath = path.join(OUTPUT_DIR, crop.to);
  await pipeline.jpeg({ quality: 84, mozjpeg: true }).toFile(outputPath);

  const written = await sharp(outputPath).metadata();
  console.log(`${crop.to}  ${written.width}x${written.height}`);
}

async function main() {
  for (const crop of CROPS) {
    await cropOne(crop);
  }
}

main().catch((error) => {
  console.error("Could not crop the hero images:", error);
  process.exitCode = 1;
});
