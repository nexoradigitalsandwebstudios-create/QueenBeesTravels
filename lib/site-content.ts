// Reviews, questions and the editable site numbers.
//
// Separate from lib/trips.ts because these are the parts of the page the
// client edits as copy, not as inventory.

import { prisma } from "@/lib/prisma";

// The categories offered in the trip listing filter. Only active ones,
// in the order the client arranged them.
export async function getFilterableCategories() {
  return prisma.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { slug: true, name: true },
  });
}

export async function getPublishedReviews() {
  return prisma.review.findMany({
    where: { isPublished: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      authorName: true,
      quote: true,
      rating: true,
      tripName: true,
    },
  });
}

export async function getPublishedFaqs() {
  return prisma.faq.findMany({
    where: { isPublished: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, question: true, answer: true },
  });
}

// Only these keys do anything. A row in the table with any other key is
// ignored, so a typo in the admin cannot quietly change the site, and
// the list of what is settable is readable in one place.
export type SiteSettings = {
  googleRating: string | null;
  googleReviewCount: string | null;
  instagramFollowers: string | null;
  instagramImages: string[];
  // The scattered photographs under "Every Journey Has a Story". Her
  // own pictures of her own trips, so they come from the database like
  // every other image on a public page.
  storyImages: string[];
  // The hero slideshow. One image is a still hero; several make a
  // slideshow with dots. Empty means no hero photograph at all.
  heroImages: string[];
  // The phone version of each hero slide, paired with heroImages BY
  // POSITION. This is art direction, not a smaller file: the first
  // slide is a wide drawing whose left third is the woman, and a phone
  // crop of it keeps the empty middle and loses her. A slide with no
  // entry here just uses its wide image on a phone too.
  heroImagesMobile: string[];
  // The About Us wording. Paragraphs are separated by a blank line.
  aboutHeading: string | null;
  aboutBody: string[];
};

export async function getSiteSettings(): Promise<SiteSettings> {
  const rows = await prisma.siteSetting.findMany({
    select: { key: true, value: true },
  });

  const byKey = new Map(rows.map((row) => [row.key, row.value.trim()]));

  // An empty string means the client cleared it, which should hide the
  // thing entirely rather than render a blank gap.
  function read(key: string): string | null {
    const value = byKey.get(key);
    if (!value) {
      return null;
    }
    return value;
  }

  // Two comma separated lists, read the same way. Worth the small
  // helper rather than two near-identical blocks that drift.
  function readList(key: string): string[] {
    const raw = read(key);
    if (!raw) {
      return [];
    }
    return raw
      .split(",")
      .map((path) => path.trim())
      .filter((path) => path.length > 0);
  }

  // Same split, but blanks are KEPT. This list is paired with
  // hero_images by position, so dropping an empty entry would shift
  // every image after it onto the wrong slide: "a,,c" must stay three
  // long, not become two.
  function readPairedList(key: string): string[] {
    const raw = read(key);
    if (!raw) {
      return [];
    }
    return raw.split(",").map((path) => path.trim());
  }

  // Prose rather than a list: paragraphs are separated by a blank
  // line, which is what anyone typing into a textarea does anyway.
  function readParagraphs(key: string): string[] {
    const raw = read(key);
    if (!raw) {
      return [];
    }
    return raw
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.trim())
      .filter((paragraph) => paragraph.length > 0);
  }

  return {
    googleRating: read("google_rating"),
    googleReviewCount: read("google_review_count"),
    instagramFollowers: read("instagram_followers"),
    instagramImages: readList("instagram_images"),
    storyImages: readList("story_images"),
    heroImages: readList("hero_images"),
    heroImagesMobile: readPairedList("hero_images_mobile"),
    aboutHeading: read("about_heading"),
    aboutBody: readParagraphs("about_body"),
  };
}
