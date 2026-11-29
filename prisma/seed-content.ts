// Reviews, questions and site numbers for local development.
//
// THE REVIEWS ARE REAL PEOPLE. They were taken from the Queen Bees demo
// site, which took them from the public Google listing. Before launch
// the client must confirm she is happy to republish each one, and that
// the names are spelled as those women would want.
//
// THE NUMBERS ARE UNVERIFIED. The rating, review count and follower
// count came from the demo and the Instagram profile on the day this was
// written. They go stale. The client edits them in the admin, and the
// site shows nothing at all if they are missing.
//
// THE ANSWERS ARE A FIRST DRAFT, written from what the business says
// publicly about itself. The client should read every one before launch.
//
// Like all seed content this is local only. See
// refuseToSeedRemoteDatabase in seed.ts.

export const SEED_REVIEWS = [
  {
    authorName: "Reshmi RR",
    quote:
      "I've been part of this ladies-only travel group for the past 2 years, and it has truly been a beautiful journey. Every trip feels safe, well-organized, and filled with warmth.",
    rating: 5,
    tripName: null,
    sortOrder: 1,
  },
  {
    authorName: "Arundhathy R Gopan",
    quote:
      "The entire trip was very well organized, safe, comfortable, and filled with fun moments. What made it even more special was meeting such warm and supportive women.",
    rating: 5,
    tripName: null,
    sortOrder: 2,
  },
  {
    authorName: "anugeetha b",
    quote:
      "Had a wonderful time exploring the beautiful Andaman Islands with this ladies travel group. I joined the trip with my friends and my tween and we all thoroughly enjoyed the experience.",
    rating: 5,
    tripName: "Andaman Islands",
    sortOrder: 3,
  },
  {
    authorName: "Amitha Baiju AE",
    quote:
      "I absolutely love traveling with Queen Bees. So far I have explored Vagamon and Uluppuni, then Chinnar Wildlife Sanctuary and Mottamoodu.",
    rating: 5,
    tripName: null,
    sortOrder: 4,
  },
  {
    authorName: "RASEENA A.R",
    quote:
      "I've gone on two trips with this team and both were really good experiences. The coordination was smooth, and the way they planned and covered the places was very well organized.",
    rating: 5,
    tripName: null,
    sortOrder: 5,
  },
  {
    authorName: "Sandhya",
    quote:
      "Their trips are well organised, which meant we could simply relax and enjoy the journey. What stood out most was the welcoming vibe.",
    rating: 5,
    tripName: null,
    sortOrder: 6,
  },
];

export const SEED_FAQS = [
  {
    question: "Is it really women only?",
    answer:
      "Yes. Every Queen Bees trip travels as a group of women, with a woman trip captain travelling alongside you from pickup to drop. The only exception is our mothers and children trips, where children of any gender are welcome.",
    sortOrder: 1,
  },
  {
    question: "Do I need to come with a friend?",
    answer:
      "No, and most women do not. Joining on your own is the normal way to travel with us. You will be among women who are genuinely glad you came, and by the second morning nobody remembers who arrived with whom.",
    sortOrder: 2,
  },
  {
    question: "Can I bring my children?",
    answer:
      "On our mothers and children trips, yes. Those are marked on the trip page. Some members have also brought their daughters along on other trips and to our workshops. Message us and we will tell you what suits.",
    sortOrder: 3,
  },
  {
    question: "Where do trips start?",
    answer:
      "Every trip starts and ends in Trivandrum, with pickup and drop at a known point. You never have to find your own way to the start or home at the end.",
    sortOrder: 4,
  },
  {
    question: "How do I book a seat?",
    answer:
      "Pick a departure date on the trip page and pay the advance to hold your seat. Your seat is held for fifteen minutes while you pay. If you would rather talk it through first, message us on WhatsApp and we will walk you through it.",
    sortOrder: 5,
  },
  {
    question: "What if a trip is full?",
    answer:
      "Join the waitlist on that trip's page. We contact waitlisted travellers first when a seat opens up or when we add another date for the same trip.",
    sortOrder: 6,
  },
];

// Keys are referenced by name in lib/site-settings.ts. Adding one here
// without adding it there does nothing, which is deliberate: a stray
// row should not be able to change the site.
export const SEED_SITE_SETTINGS = [
  {
    key: "google_rating",
    value: "4.9",
    label: "Google rating, e.g. 4.9. Leave empty to hide the rating.",
  },
  {
    key: "google_review_count",
    value: "112",
    label: "Number of Google reviews, e.g. 112.",
  },
  {
    key: "instagram_followers",
    value: "15.1K",
    label: "Instagram follower count as text, e.g. 15.1K.",
  },
];

// The six photographs in the Instagram strip. These live in the database
// rather than the component so the client can swap them, but they are
// seeded here to give the strip something to show in development.
// The About Us wording.
//
// THIS IS THE CLIENT'S OWN COPY, supplied verbatim on 2026-11-29. It
// replaced a seeded placeholder that only restated facts already in
// this repository. Do not edit it for tone, length or house style: it
// is her account of her own company, and the one thing on this page
// that is not ours to write. If it needs changing, she changes it in
// the admin, or she sends new words.
//
// Seeded rather than hardcoded in the component for that same reason.
// Note the seed upserts with `update: {}`, so re-running it will NOT
// overwrite a row she has already edited.
//
// Her document was titled "Our Story – Queen Bees". Only "Our Story"
// is the heading here: the section already sits under an "About us"
// eyebrow on the Queen Bees site, so the brand half of that line read
// as a document title rather than a heading. She can put the full
// line back from the admin in one edit if she meant it literally.
export const SEED_ABOUT_HEADING = "Our Story";

// Paragraphs, separated by a blank line.
//
// Seven of them, where the placeholder had three, and the last two are
// one thought she chose to split across two lines. Both kept as she
// wrote them: a blank line is a paragraph, and joining them would be
// editing her copy.
export const SEED_ABOUT_BODY = [
  "Every woman is a Queen, and every Queen deserves a world of her own to discover.",
  "At Queen Bees – Her Travel Partner, we believe the world is too beautiful to be left unexplored. Every woman deserves the freedom to wander, the courage to embrace the unfamiliar and the joy of discovering life through travel.",
  "What began in 2019 as a little dream has blossomed into a beautiful sisterhood, where strangers become friends, journeys become stories and memories last a lifetime.",
  "We create thoughtfully curated experiences where every Queen feels safe, comfortable and cared for, because her happiness and well-being are at the heart of everything we do.",
  "From hidden treasures to distant horizons, we journey together, discovering the world, celebrating womanhood and sometimes rediscovering ourselves along the way.",
  "At Queen Bees, every journey is more than a getaway.",
  "It is a celebration of freedom, friendship and the beautiful things that happen when women explore the world together.",
].join("\n\n");

// The hero slideshow, cropped out of the Queen Bees Instagram account.
//
// Every post on that account is a PROMOTIONAL FLYER, not a photograph:
// the trip name in display type, a date, the logo, the WhatsApp number
// and the Instagram handle are all baked into the pixels. Using one
// whole would put a second headline behind this page's headline, repeat
// the logo that is already in the header, print a phone number too
// small to read, and advertise one specific past date that the client
// cannot change from the dashboard.
//
// So each file here is the largest rectangle of its poster that holds
// photograph and nothing else. The crops are in scripts/crop-hero-images.ts,
// which is kept so the next person can see where these came from and
// redo them if she posts something better.
//
// A fourth poster, the Chimminy Trek one, yields no usable band: its
// date block sits inside the only clear strip and the figure is cut off
// at the shoulders whichever way it is cut. It is left out rather than
// shipped badly.
// The first slide is the ARTWORK, rebuilt from the client's own mockup
// in scripts/build-hero-art.ts. The other two are the Instagram crops.
//
// The dark Theyyam crop is not in THIS list, which is the wide one.
// It is the phone's second slide instead: see
// SEED_HERO_IMAGES_MOBILE below.
export const SEED_HERO_IMAGES = [
  "/images/hero-art-desktop.jpg",
  "/images/qb-hero-2.jpg",
  "/images/qb-hero-4.jpg",
  // Two more Kerala landscapes, at the client's request for a
  // slideshow that glorifies the place rather than showing holiday
  // snaps: the green hills at Vagamon and the banyan roots over the
  // river at Konni Adavi. Her own trip photographs, already in
  // public/images, so they are shared by both breakpoints.
  //
  // PICKED FOR A STRONG SUBJECT ON THE LEFT, which is a real
  // constraint rather than taste. The photograph scrim is heavy by
  // design, and over an already pale picture it leaves almost
  // nothing: the misty Attappadi valley and the sunset at Pullu were
  // both tried here and both came out as a white rectangle with a
  // headline on it. They measured FINE, which is the point worth
  // remembering. Contrast and legibility are not the same question
  // as whether the photograph is still there.
  "/images/vagamon.jpg",
  "/images/konni-adavi.jpg",
];

// Paired with SEED_HERO_IMAGES by position. An empty entry means "use
// the wide one".
//
// All three differ on a phone now, and only the first does so for the
// original reason. The artwork is a different COMPOSITION on a phone,
// drawn that way; the other two are a different CHOICE, at the
// client's request. She wants a phone visitor to meet Kerala rather
// than a holiday snap: the Theyyam for the tradition, the tea hills
// in mist for the landscape. The wide screen keeps the boulder and
// the elephants, which have room to read at that size.
//
// This is what the paired mechanism is FOR, and it needed no code to
// do: art direction per breakpoint, editable by her in the admin.
//
// Both new ones were measured under the headline with the photograph
// scrim composited, at 360: Theyyam 11.41 / 8.81 / 4.37 and tea hills
// 12.78 / 10.80 / 4.90, against the 4.5 / 3 / 3 the three lines need.
// The Theyyam used to be excluded for being scarlet and black edge to
// edge, which was true before components/hero-photograph-scrim.tsx
// existed and is not any more.
export const SEED_HERO_IMAGES_MOBILE = [
  "/images/hero-art-mobile.jpg",
  "/images/qb-hero-1.jpg",
  "/images/hero1.jpg",
  // Blank: the last two are photographs rather than compositions, so
  // the wide file is the right picture at both sizes and this is what
  // a blank entry means.
  "",
  "",
];

// The scattered photographs under "Every Journey Has a Story".
// Trip pictures already in public/images, so the band has something to
// show before the client uploads her own.
// The client's own trip photographs, cropped to a common print by
// scripts/build-story-photos.ts. All sixteen: the reel in the story
// band keeps moving, so it has room for every one of them.
export const SEED_STORY_IMAGES = [
  "/images/story/qb-story-01.webp",
  "/images/story/qb-story-02.webp",
  "/images/story/qb-story-03.webp",
  "/images/story/qb-story-04.webp",
  "/images/story/qb-story-05.webp",
  "/images/story/qb-story-06.webp",
  "/images/story/qb-story-07.webp",
  "/images/story/qb-story-08.webp",
  "/images/story/qb-story-09.webp",
  "/images/story/qb-story-10.webp",
  "/images/story/qb-story-11.webp",
  "/images/story/qb-story-12.webp",
  "/images/story/qb-story-13.webp",
  "/images/story/qb-story-14.webp",
  "/images/story/qb-story-15.webp",
  "/images/story/qb-story-16.webp",
];

export const SEED_INSTAGRAM_IMAGES = [
  "/images/insta-1.jpg",
  "/images/insta-2.jpg",
  "/images/insta-3.jpg",
  "/images/insta-4.jpg",
  "/images/insta-5.jpg",
  "/images/insta-6.jpg",
];
