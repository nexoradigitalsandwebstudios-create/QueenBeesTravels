import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

// Prepares the client's own trip photographs for the reel in the
// "Every Journey Has a Story" band.
//
//     npx tsx scripts/build-story-photos.ts
//
// The originals are phone photographs: 6.8MB across sixteen files,
// anywhere from 0.56 (a tall portrait of a group under a waterfall) to
// 2.22 (a wide panorama of a hillside). Sending those to a phone in
// Kerala to fill a decorative strip would be indefensible, and a strip
// of mixed shapes does not read as a handful of prints.
//
// So every one is cropped to the same 4:3 print and re-encoded. About
// 30KB each instead of 430KB.
//
// THE CROP USES sharp's "attention" STRATEGY, not a centre crop. These
// are group photographs and the people are rarely in the middle: in
// the waterfall one they are a band along the very bottom under a wall
// of falling water, and a centre crop returns a rectangle of water
// with nobody in it. Attention picks the busiest region, which in a
// photograph of people is the people.
//
// The originals stay in design/story-photos/ and are NOT in public/.
// Nothing should be able to serve a 500KB phone photograph by
// accident.
//
// These are NOT versioned with ART_VERSION. They are content rather
// than brand furniture, they sit in a SiteSetting the client can edit,
// and they are built once. If you ever rebuild them in place, bump
// the filenames or clear the caches by hand.

const SOURCE = path.join(process.cwd(), "design", "story-photos");
const OUT = path.join(process.cwd(), "public", "images", "story");

const PRINT_WIDTH = 440;
const PRINT_HEIGHT = 330;

// Attention is right for fourteen of the sixteen. Two it gets wrong,
// and both for the same reason: the photograph has something more
// textured than the people in it.
//
//   25.jpg  a woman beside the Ooty toy train. Attention chose the
//           jacaranda and the station roof above her and cropped her
//           out of her own photograph.
//   28.jpg  four women standing in a cleft between two boulders. They
//           are small and at the bottom; the rock faces win.
//
// Keyed by the source filename, which is safe because these sixteen
// are fixed design assets rather than anything the client uploads.
const CROP_OVERRIDES: Record<string, string> = {
  "25.jpg": "centre",
  "28.jpg": "bottom",
};

export async function buildStoryPhotos() {
  fs.mkdirSync(OUT, { recursive: true });

  const sources = fs
    .readdirSync(SOURCE)
    .filter((name) => /\.(jpe?g|png)$/i.test(name))
    .sort((a, b) => parseInt(a, 10) - parseInt(b, 10));

  const built: string[] = [];

  for (const [index, name] of sources.entries()) {
    const outputName = `qb-story-${String(index + 1).padStart(2, "0")}.webp`;

    await sharp(path.join(SOURCE, name))
      .rotate()
      .resize({
        width: PRINT_WIDTH,
        height: PRINT_HEIGHT,
        fit: "cover",
        position: CROP_OVERRIDES[name] ?? sharp.strategy.attention,
      })
      .webp({ quality: 72, effort: 6 })
      .toFile(path.join(OUT, outputName));

    built.push(`/images/story/${outputName}`);
  }

  return built;
}

async function main() {
  const built = await buildStoryPhotos();
  let total = 0;
  for (const webPath of built) {
    const onDisk = path.join(process.cwd(), "public", webPath.replace("/images/", "images/"));
    total += fs.statSync(onDisk).size;
  }
  console.log(`${built.length} prints at ${PRINT_WIDTH}x${PRINT_HEIGHT}`);
  console.log(`${Math.round(total / 1024)}KB in total`);
  console.log("");
  console.log("story_images =");
  console.log(built.join(","));
}

main().catch((error) => {
  console.error("Could not build the story photographs:", error);
  process.exitCode = 1;
});
