@AGENTS.md

# Queen Bees

A ladies-only travel company in Trivandrum, Kerala, operating since 2019.

The company is called **Queen Bees** everywhere a visitor can see:
`BUSINESS_NAME` in `lib/constants.ts`, and every title, heading and
footer reads it from there. It used to be "Queen Bees Travels". Two
places deliberately did NOT follow:

- `scripts/print-upi-link.ts` still falls back to "Queen Bees
  Travels". That string is a PAYEE NAME, and a payee name has to match
  the bank account, not the brand. The real one comes from
  `UPI_PAYEE_NAME` and nothing in a rename should touch it.
- The footer copyright now reads "© Queen Bees". If the registered
  entity is something longer, that line wants the legal name rather
  than the brand, and it should stop using `BUSINESS_NAME`.
Weekend trips, All-India trips and international trips, with pickup and
drop in Trivandrum.

This is a live client project. Real customers, real money, real personal
data. Customer records here are women's names, phone numbers and travel
dates. Treat all of it as sensitive.

It must work correctly, not just look finished.

## Who maintains this

One developer, working alone, with about a year of professional
experience. Every line has to be understandable at 2am with a bug in
production. That is the standard for all code in this repository.

## How to write code here

- No abstraction until the same pattern appears three times. Duplicated
  code that reads clearly beats a clever helper that doesn't.
- No barrel files. No higher-order components. No custom hooks unless a
  hook is genuinely the only option. No generics beyond basic typing.
- Named functions over inline arrow functions for anything longer than
  one line.
- No nested ternaries. Use if/else, even when it is longer.
- Descriptive names. `availableSeats`, not `n`. `departureId`, not `id`
  when there are three kinds of id in scope.
- Comments explain WHY, never WHAT. "A UPI link needs two decimals, we
  store whole rupees" is useful. "loop through trips" is noise.
- One concern per file. A file that does two things gets split.
- Keep files under 200 lines. If one grows past that, say so and suggest
  how to split it rather than splitting it silently.

## How to keep it debuggable

- Every API route wraps its body in try/catch, logs the real error with
  context, and returns a generic message to the client. Never swallow an
  error silently.
- Validate every request body with zod at the top of the route. Return
  the validation errors in development only.
- Log every money operation: order created, signature verified, webhook
  received, booking confirmed, refund issued. Include the booking
  reference in every log line so one booking can be traced through the
  whole flow.
- Error messages say what went wrong AND what to check. "Departure not
  found: <id>" beats "Something went wrong".
- When something can fail in two different ways, handle them separately
  so the logs say which one happened.

## Non-negotiable rules

These are security rules, not style preferences. Do not violate them
even if asked to.

There is NO payment gateway. Razorpay was removed: customers pay by
UPI and a human verifies it against the bank statement. Nothing tells
this server that money arrived, so every rule below exists because
there is no automated authority to fall back on.

1. NEVER take a payment amount from the request body. Look up the
   Departure server-side and compute the amount from `pricePerPerson`
   and `advanceAmount`. A client-supplied amount is an exploit.
2. The payee UPI id and payee name come from `UPI_PAYEE_VPA` and
   `UPI_PAYEE_NAME` ONLY. Never from the request, never hardcoded,
   never assembled in the browser. The link is built server-side. A
   payee a visitor can influence is a payee an attacker can choose,
   and the money is real.
3. `upiRef`, the 12 digit UTR, is UNIQUE in the database. This is the
   main anti-fraud control: it stops one payment being claimed against
   two bookings. A duplicate must fail with a message telling her to
   contact Queen Bees, never a 500.
4. `amount` (what we asked for) and `amountReceived` (what actually
   arrived) are separate columns and are never assumed equal. Several
   UPI apps let the payer edit the amount in a deep link before paying.
   The admin types in what the statement shows.
5. Seats increment ONLY when an admin verifies a payment. A customer
   claiming a payment moves nothing but her own booking's status.
6. The claim endpoint is rate limited. Without it somebody can spray
   UTRs at it until one sticks.
7. `SESSION_SECRET` must never be prefixed `NEXT_PUBLIC_` and never
   imported into a "use client" file.
8. No booking data on any public route.
9. Public pages read ALL content from the database. Never hardcode a
   trip, image, category or price into a component. The client adds
   everything through the admin dashboard.
10. Always run `npx prisma@7`, never bare `npx prisma`. Bare installs
    the v8 release candidate, which cannot read this schema.
11. Store money as integers in rupees. The only place a decimal
    appears is the `am=` field of a UPI link, formatted to exactly two
    places at the moment the string is built.

## Seat availability

Available seats = `totalSeats` − `seatsConfirmed` − seats held by pending
bookings whose `expiresAt` is still in the future. Pending bookings hold
their seats for 15 minutes.

Check availability TWICE: once when the booking is created, and again
under a row lock when an ADMIN verifies the payment. The gap between
the two is now hours rather than seconds, so the second check matters
more than it ever did with a gateway. If it fails, the admin is told
the date is full and refunds by hand; there is no refund API any more.
This is what stops a trip being oversold when two people claim the last
seat.

Fullness is never stored. It is computed from seats every time. See
`lib/availability.ts`.

## Build order

Phase 1  Foundation: lib/ and prisma/seed.ts                    DONE
Phase 2  Design system, header, footer, root layout             DONE
Phase 3  Public pages: home, trip listing with filters, trip      DONE
         detail. Plus Review, Faq and SiteSetting models for the
         social proof and FAQ sections.
         Phase 5 owes admin screens for reviews, questions and site
         settings. A Workshops section is still undecided: a workshop
         is neither a trip nor a departure in the current schema.
Phase 3  Public pages: home, trip listing with filters, trip detail
Phase 4  Booking and payment                                     DONE
         Originally reserved for the project owner; built by AI at
         the owner's explicit request. Everything in it is covered by
         check scripts, because none of it can be eyeballed.
         Rebuilt on manual UPI after the client dropped the gateway.
Phase 5  Admin: login, bookings dashboard, CSV export, trip and     DONE
         departure CRUD, image upload, waitlist, enquiries, plus
         reviews, questions and site settings.
         Outstanding: image upload writes to the local disk and
         therefore does NOT work in production; it needs an object
         storage service. See lib/image-storage.ts, which is the only
         file that has to change.

Stop at the end of each phase and wait before starting the next one.

## Rendering and images

Every page that shows seats remaining declares
`export const dynamic = "force-dynamic"`. Seat counts change the moment
somebody books, and a statically built page would tell a visitor three
seats are left when the trip is full. That is a refund and an apology,
not a stale-cache annoyance. It also means a production build never
touches the database.

CSS base styles in `app/globals.css` must stay inside `@layer base`.
Unlayered CSS outranks every layered rule, so a bare `h2 { color }`
there silently beats `class="text-white"` on that same heading.

Trip photographs live in `public/images/` and are referenced from
`Trip.images` in the database, never hardcoded in a component. The logo
is `public/logo.png`, the bee mark `public/bee.png`, and the browser
icons are `app/icon.png` and `app/apple-icon.png`.

Any text sitting over a photograph needs a scrim that works for the
worst photo the client might upload, not just the one in front of you.
The trip detail hero still works that way: white type over a dark
gradient, measured against the composited pixels including against a
hypothetical solid white upload.

RE-MEASURE after changing a hero image. Swapping to the sunrise photo
showed why: it cleared everything comfortably, while the mobile scrim
underneath it would still have failed a plain bright photograph on the
header nav and the eyebrow. A scrim that passes for the picture in
front of you is not the same as a scrim that passes.

When measuring contrast over a photo, measure the GLYPH boxes, not the
element box. A block paragraph stretches to its container width, so
sampling its rectangle reports the darkest pixel in empty space beside
the text and reports failures that are not real. Use a Range over the
text nodes and its client rects.

### The home hero

The home hero is a DRAWING, not a photograph with text on it, and
everything written above about scrims is about the trip detail hero
and does not apply here. Deep wine and gold ink sit on the pale misty
middle of the client's own artwork, the way ink sits on paper.

**Everything on the desktop hero is sized in vw, never rem.** This is
the single thing to understand before touching it. The artwork is a
1536-wide drawing with the headline, the five promises and the button
drawn into it, so the hero is not a box with text in it: it is that
drawing, scaled. Sized in rem the words kept their size while the
picture shrank, so at 1280 the button fell through the wave at the
bottom; making the box taller to fit them cropped a third off each
side and threw away the woman and the dancers, which is most of the
reason anyone looks at it. Every number in `hero-headline.tsx` and in
the hero block of `home-hero.tsx` is the artwork's own measurement
divided by 1536, with a clamp so it stops growing on a wide monitor.

The picture box takes the ARTWORK's aspect ratio,
`sm:aspect-[1536/548]`, not a height. Then object-cover has no sides
to crop and the whole drawing is on screen at every width.

IT ALSO CARRIES `w-full`, AND THAT IS LOAD-BEARING. With an
`aspect-ratio` and a `min-height` but no stated width, Chrome resolves
the width FROM the height: ratio 1.6, floor 240px, so the box came out
384px wide whatever the screen was. On any phone narrower than that,
which is most of them, the hero stuck 24px past the right edge and the
WHOLE PAGE could be dragged sideways. It was invisible at 390px and
obvious at 360, which is why it survived so long.

A stated width settles it the other way round: 100% of the parent,
then the ratio gives the height, then min-height raises it on a very
narrow screen, and object-cover crops a sliver of sky rather than the
page growing.

THE FLOOR IS 11rem, not the 15rem it was. At 15rem it engaged on
every phone under 384px and made the box TALLER than the drawing's
own ratio, so object-cover went back to cropping the sides: twelve
pixels off each edge of a composition measured to the pixel. At 11rem
nothing under 282px reaches it, so the box ratio is exactly 1.600 at
320, 360 and 390, the whole phone drawing is on screen uncropped, and
the hero is fifteen pixels shorter, which the reel below needed. Re-measured at 360 afterwards, because the crop moves
the glyphs over the artwork: EXPLORE 10.64, UNEXPLORED & 10.45, Exotic
Places 4.97, and the two photograph slides 12.40/10.07/4.81 and
11.61/7.16/4.47.

To find this class of bug again, compare
`document.documentElement.scrollWidth` with its `clientWidth` at 320,
360 and 375. They must be equal. An element that sticks out but has an
`overflow-hidden` ancestor is NOT the culprit, however alarming its
`getBoundingClientRect` looks: the story reel is 5,492px wide and the
two dancers hang off both edges on purpose, and neither adds a pixel
to the document.
`sm:max-h-[40rem]` is the other end of it: past about 1850px the ratio
would make the hero taller than a laptop screen, and once the box is
wider in ratio than the artwork, cover crops top and bottom instead,
which costs nothing but sky.

The type column sits RIGHT OF CENTRE: `sm:pl-[9.6vw]` on the content
and `at 55%` on both washes. Measured off the drawing, the headline
spans x557 to x1125 of 1536, so its centre is 841, not the 768 you get
by centring. The woman fills the left third, and type centred in the
box reads as crowding her.

Two washes, not one, both measured rather than guessed:

- a wide, high one for the headline
- a narrow, low one for the five promises, which sit on tea bushes,
  the most saturated green in the picture

One ellipse stretched to do both jobs bleached the woman and the
dancers at the edges. Radial percentages are HALF-extents, so 40%
spans 80% of the box; getting that backwards is how this ended up as a
blank white rectangle twice.

They are TWO ELEMENTS rather than two layers of one `backgroundImage`,
so each can carry its own breakpoint. BOTH ARE `hidden lg:block` NOW:
neither belongs on a phone, and each was taken off separately, months
apart, for the same reason.

The LOW one went first. On a phone the promises and the button are on
white BELOW the picture, so it had nothing over it and showed as a
bare white oval bleaching the tea hills. The headline sits at 13-50%
of the box and that ellipse spans 47-85%, so it never reached the
lettering either.

The HIGH one went second, when the client reported a white oval with
the drawing not fully clear through it. Measured at 360, every slide,
with it and without it:

                  with                without
    artwork       10.70/10.73/4.83    9.29/10.53/4.52
    Theyyam       11.40/ 8.99/4.36   10.40/ 8.80/4.08
    tea hills     12.86/10.59/4.81   12.86/10.50/4.59
    Vagamon       12.77/10.46/5.04   12.22/10.37/4.86
    Konni         11.81/ 8.72/4.44   10.91/ 8.72/4.19

against the 4.5 / 3 / 3 those three lines need. It cost between
nothing and a quarter of a point and never came near a floor, because
on a phone the type sits over the artwork's OWN painted mist and
every other slide has the photograph scrim, which is far stronger.
On the wide layout both still do real work, so there they stay.

THE PATTERN IS WORTH NOTICING. Twice now a wash that was measured and
justified on the desktop turned out to be dead weight on the phone,
and both times it was the client who saw it before the numbers were
asked. Measure a wash on the breakpoint it is actually painting on.

The high one comes FIRST in the DOM so the low one still paints on top
of it. A single `backgroundImage` paints its first-listed layer last,
so splitting them in the order they were listed would have reversed
them.

The promises row is `sm:max-w-[34vw]`, which is the width the artwork
gives it. That is not a styling preference: wider than that and the
outer two leave the mist and land on the saree and on the Theyyam's
red headdress, where they measured 1.83:1 and 1.03:1 against the 4.5:1
small text needs. Narrow enough to match the drawing is the same thing
as narrow enough to read.

Measured over this artwork, worst pixel under the glyph boxes:

    EXPLORE                  10.40   needs 4.5
    UNEXPLORED &              8.07   needs 3
    Exotic Places             3.89   needs 3
    the five promises  10.87-12.10   needs 4.5

RE-MEASURE all of that after changing the artwork or either wash. The
method is the one above: sample the GLYPH boxes through a Range, draw
the image into a canvas with the same object-cover mapping, then paint
the same gradients over it in the same order.

`Exotic Places` is gold-700, not the gold-500 the artwork uses. 500
measured 2.16:1 and 600 measured 3.38:1 over the sunrise behind it.

Every decorative overlay stacked on the slideshow carries
`pointer-events-none`. The white veil is `absolute inset-0`, so
without it it swallowed every click meant for the carousel dots
underneath: they highlighted, they announced themselves to a screen
reader, and pressing one did nothing.

#### The first screen on a phone

The client's own mockup, `design/mockups/home-mobile.jpg`, puts the
hero, the five promises, the button, the story heading AND the first
row of trip photographs on one screen, with the photographs cut off
by the bottom edge. Ours had the reel starting at 712px on a 360
screen, which is below the fold on every phone made. She asked for
it back.

It is 576px now, reached by tightening the phone layout and nothing
else: the order is still the drawing's order. Where the 136px came
from, all of it restored at `sm`:

    hero floor 15rem -> 11rem     15   and it stops cropping, below
    phone block pt-6 -> pt-4       8
    button row mt-8/py-9 -> 4/5   48
    story heading pt-9 -> pt-4    20
    story lines mt-4 -> mt-3       4
    the gold rule, hidden         45
    reel mt-10 -> mt-5            20

The gold rule under the wording is the only thing actually removed.
Its margins cost 45px and a hairline is not worth half the
photographs the client wants seen.

MEASURE THIS AFTER CHANGING ANY OF IT. A phone's usable height is
roughly 640 to 700 once the browser's own chrome is counted, so the
reel's top has to stay under about 600 for any of it to show:

    [...document.querySelectorAll('section')]
      .find(s => /Every Journey/.test(s.textContent))
      .querySelector('ul.story-reel').parentElement
      .getBoundingClientRect().top

The phone is a DIFFERENT LAYOUT, not this one reflowed, because the
drawing is different: the picture holds the headline only, and the
promises and the button sit on white underneath it with a Theyyam and
a Kathakali leaning in from the edges beside the button.

The phone drawing is 1024x640 and is measured the same way, so the
phone sizes are vw too, divided by 1024 instead of 1536. Two numbers
off it are not obvious and are easy to undo by accident:

- The type sits at 64.8% of the width, further right than on the
  desktop, because the woman takes the whole left side of a phone
  screen. That is the `pl-[33vw]` on the content.
- The sizes are matched on the WIDTH each line occupies, not on its
  cap height. The drawing uses a narrower display serif than the font
  this site loads, so matching heights made every line about 25% too
  wide and "UNEXPLORED &" broke onto two lines inside a hero built for
  one. The drawing has the headline across 56.4% of the width and the
  gold line across 48.5%; those are the numbers to hold.

Measured over the phone artwork: EXPLORE 10.77, UNEXPLORED & 10.63,
Exotic Places 4.89. The promises and the button are on white there, so
they are not in question.

The button and the two dancers share one row on a phone, and how far
out the dancers sit is CLEARANCE, not decoration. The button is the
widest thing in that layout: at the original offsets the Theyyam ran
15px underneath it and the result was a dancer with a magenta pill
through his chest. The drawing keeps the button at about half the
width with roughly 8% clear on each side, so the button is narrower
below sm and the figures are pushed further off the edge. Re-measure
the two clearances after changing either. The promises
and the button are therefore written twice in `home-hero.tsx`, once
per branch. Two plain blocks that each read top to bottom beat one
block moved about with negative margins.

### Where the artwork comes from

`design/mockups/` holds the two drawings the client supplied. They are
flat pictures with all the words drawn into them, and they are
deliberately NOT under `public/`: serving one would put a second
headline behind the real one, and none of that text would scale, be
searchable, be readable by a screen reader, or be editable by her.

`scripts/build-hero-art.ts` takes them apart into layers that carry no
text:

    npx tsx scripts/build-hero-art.ts

    hero-art-desktop.jpg   the woman, the gold curve and the dancers,
                           joined by a tea-hill panorama
    hero-art-mobile.jpg    the phone composition
    figure-theyyam.png     keyed off the paper
    figure-kathakali.png   keyed off the paper
    stamp-postmark.png     the airmail stamp in the story band
    palm-shadow.png        a shadow, so an alpha mask, not a cut-out
    logo-wordmark.png      the horizontal logo for the header bar

`public/logo.png` is the SQUARE lockup, the bee stacked above the
words, and it is the only logo the client supplied as a file. The
header needs the horizontal one, so it is cut from the drawing like
everything else. Do not go back to setting "Queen Bees" in web type
beside the bee: the wordmark is hand-lettered script with "Bees" in a
pink that is not in the site palette, and two different letterforms
side by side read as a mistake. The alt text carries the name, since
the name is now a picture and nothing else on the bar says it.

The bougainvillea in the top-left corner exists only on the PHONE
drawing. The desktop drawing has a plain green branch there instead,
so the flowers are lifted off the phone drawing and composited over
the desktop one, in front of that branch. Two layers of foliage in a
corner read as a dense corner, which is what the phone drawing does
anyway.

It is keyed off SKY, not off paper, so it uses its own pair of
thresholds: sky is paler and bluer than the white margin and the
paper numbers left most of the branch behind. Same flood fill, two
arguments. And it is sized by HEIGHT against the phone drawing, where
it fills 27% of the picture: the desktop picture is much wider and a
little shorter, so matching the width instead would put a branch
across a third of the sky.

The middle of the desktop artwork had to be invented, because on the
mockup it is covered by the drawn headline. It comes from the one
clean stretch of landscape either drawing has, which is on the PHONE
mockup below its own type, used twice with the second copy mirrored so
the same hill does not appear twice in a row.

The figures are lifted off the paper by brightness AND low saturation,
never brightness alone: the Kathakali's face has white in it, but the
paper has no colour in it anywhere and every part of the figures does.

### Why the generated artwork carries ?v= in its url

Everything that caches one of these pictures keys on its PATH and not
on its contents: Next's optimiser, the browser, and in production
whatever CDN sits in front of the site. Rebuild a picture under the
same name and they all keep serving the old one. The symptom is
maddening and it cost most of a day: the file on disk is plainly
right, every reload shows the old picture, and nothing in the source
explains it. Restarting the dev server fixes it; clearing
`.next/cache/images` alone does not, because the running server also
holds it in memory.

That is not only a development annoyance. Push new artwork to
production under the same filename and visitors keep the old one for
as long as the cache header says, which for Next's optimiser is up to
a year.

So `scripts/build-hero-art.ts` hashes everything it generates and
writes `lib/art-version.ts`:

    export const ART_VERSION = "7b1ef7a2ef";

Every component that references generated artwork appends
`?v=${ART_VERSION}`, and `next.config.ts` imports the same constant
into `images.localPatterns`, because next/image refuses a query string
on a local file unless it is listed and the match has to be exact.
Change a picture, the hash changes, and every cache misses at once
with nothing to clear or restart.

RESTART THE DEV SERVER after rebuilding the artwork. `next.config.ts`
reads ART_VERSION at STARTUP, so a running dev server keeps the old
hash in `localPatterns` while the components already emit the new one,
and next/image answers every hero image with a 500. The script prints
this as its last line. Production never hits it, because the build and
the config ship together.

That restart is the price of matching `search` exactly, and it is
worth paying. The Next docs are explicit: "Omitting the `search`
property allows all search parameters which could allow malicious
actors to optimize URLs you did not intend." Leaving it off would let
anyone spray `?v=1`, `?v=2`, `?v=3` at the optimiser and have it
generate and cache a fresh image for each one. Requiring the exact
hash is the whole reason Next 16 made this a breaking change.

Two more things to keep right:

- `localPatterns` must keep its `{ pathname: "/**", search: "" }`
  entry. Listing localPatterns at all REPLACES the default, so
  dropping it breaks every other image on the site.
- `versioned()` in `home-hero.tsx` only stamps paths beginning
  `/images/hero-art-`. The client's uploads keep their plain path:
  rebuilding the drawings is no reason to make every visitor download
  her photographs again.

To tell a cache from a real mistake in the script, check the
dimensions the browser reports against what the script printed:

    [...document.querySelectorAll('section img')]
      .map(i => i.naturalWidth + 'x' + i.naturalHeight)

### The hero slideshow

`components/hero-carousel.tsx` crossfades the slides on a seven second
timer with a slow `hero-drift` zoom on the active one. Slide one is
the artwork; the rest are crops from the client's Instagram.

Two SiteSetting rows, paired BY POSITION:

    hero_images         the wide image for each slide
    hero_images_mobile  the phone image for each slide, blank to reuse

`readPairedList` in `lib/site-content.ts` keeps blank entries, unlike
`readList`, because dropping one would shift every image after it onto
the wrong slide. `mobileSrc` is art direction and not a smaller file:
the phone artwork is a different composition, and a phone crop of the
wide one keeps the empty middle and loses the woman.

THE SLIDES DIFFER BY BREAKPOINT, and only the first does so for the
original reason. The artwork is a different composition on a phone,
drawn that way. Slides two and three are a different CHOICE, at the
client's request: she wants a phone visitor to meet Kerala rather
than a holiday snap.

         1         2                  3                   4         5
    wide artwork   boulder, valley    elephants, river    Vagamon   Konni
    phone artwork  Theyyam            tea hills in mist   Vagamon   Konni

The last two are shared, because a photograph is the right picture at
both sizes; a blank entry in `hero_images_mobile` means exactly that.
All of it needed NO CODE: this is what the paired mechanism is for,
and she can change any of it herself in the admin.

The Theyyam used to be excluded outright, because the headline is
maroon and gold on light and a slide that is scarlet and black edge
to edge could not carry it. That was true before
`components/hero-photograph-scrim.tsx` existed, and is not now.

Measured with the scrim and the washes composited, worst pixel under
the glyph boxes, phone 360 then desktop 1440:

                      EXPLORE      UNEXPLORED &   Exotic Places
    artwork           10.70/10.38  10.73/8.01     4.83/3.85
    Theyyam (phone)   11.40        8.99           4.36
    tea hills (phone) 12.86        10.59          4.81
    boulder (wide)    11.52        11.49          5.72
    elephants (wide)  11.56        11.42          5.69
    Vagamon           12.77/12.07  10.46/11.79    5.04/5.74
    Konni             11.81/11.59  8.72/11.62     4.44/5.72

against the 4.5 / 3 / 3 those three lines need, and the five promises
never below 10.82 on the wide layout.

PICK A PHOTOGRAPH WITH A STRONG SUBJECT ON THE LEFT, and this is the
part worth remembering. The scrim is heavy by design, and over an
already pale picture it leaves nothing: the misty Attappadi valley
and the sunset at Pullu were both tried here and both came out as a
white rectangle with a headline on it. Both MEASURED FINE, better
than the ones that shipped. Contrast and legibility are not the same
question as whether the photograph is still there, and only looking
at it answers the second one.

The same problem, one step milder, applies to the PHOTOGRAPH slides,
and `components/hero-photograph-scrim.tsx` is the answer to it.

The headline is maroon and gold on light. That is right for a drawing
and measures beautifully over it; over a photograph it measured this,
by the glyph-box method above, with the hero washes composited:

    qb-hero-2  at 1440   EXPLORE 3.31  UNEXPLORED& 2.94  Exotic 2.76
    qb-hero-4  at  390   EXPLORE 4.45  UNEXPLORED& 1.00  Exotic 1.00

1.00 is not "a bit low". The type and the picture behind it were the
same brightness, so on a phone the headline vanished for seven
seconds at a time on the first screen of the site.

Every slide that is not the generated artwork now carries a scrim of
its own, inside the carousel so it crossfades with its slide: an
ellipse at 55% 36% over a flat white veil.

IT IS LIGHTER ON A PHONE, and in two steps rather than one. The
washes above came off entirely, so the scrim stopped having to cover
for something else that was also there; then the flat veil, which is
the part a visitor actually reads as haze, went from 0.42 to 0.36 and
the ellipse from 0.94/52% to 0.92/51%. The ellipse barely moves
because it is what holds the darkest slides up.

    phone     ellipse 0.92, 51x51, flat 0.36
    desktop   ellipse 0.94, 52x52, flat 0.42

Measured at 360 with no wash above it, which is what a phone gets:

                   EXPLORE   UNEXPLORED &   Exotic Places
    artwork         9.29      10.53          4.52   (no scrim)
    Theyyam         9.81       8.17          3.79
    tea hills      12.86      10.05          4.37
    Vagamon        11.90       9.85          4.64
    Konni          10.34       8.02          3.91

against 4.5 / 3 / 3. The Theyyam at 3.79 is the floor and the reason
the ellipse was not softened further: at 0.82 it fell to 2.78. The
desktop figures are unchanged to two decimals.

Three things about that fix are deliberate:

- IT IS A SCRIM, NOT A SECOND TYPE COLOUR. White lettering on the
  photographs would mean the H1 changing colour in the middle of a
  crossfade, and it would couple the carousel to the headline.
- IT IS PER SLIDE, not a deeper shared wash. Deepening the shared
  wash is what buries the drawing, which is the thing anyone came to
  look at.
- ANYTHING THAT IS NOT `/images/hero-art-` GETS IT, including a pale
  photograph the client uploads later. The cost of scrimming one that
  did not need it is a slightly softer picture; the cost of missing
  one is a headline nobody can read. A very dark photograph can still
  defeat it, so this is not a licence to stop looking.

The Instagram slides are CROPS, and that is the important part. Every
post on that account is a promotional flyer: the trip name in display
type, a date, the logo, the WhatsApp number and the handle are all
baked into the pixels. Dropping one in whole puts a second headline
behind this page's headline, repeats the logo sitting 100px above it,
prints a phone number too small to read, and advertises one specific
past date that the dashboard cannot change.

So `scripts/crop-hero-images.ts` cuts the largest rectangle of each
poster that is photograph and nothing else. The posters live in
`design/instagram-posters/` and are NOT under `public/`. Re-run it
when she posts something better:

    npx tsx scripts/crop-hero-images.ts

A fourth poster is left out on purpose. Its date block sits inside the
only clear strip and the walker in it is cut off at the shoulders
whichever way it is cut.

Two things in there are easy to get wrong a second time:

- The interval id is a LOCAL const in the effect, never a ref. A ref
  holds one id for the whole component, so when the effect re-ran (it
  re-runs on every hover) the second run overwrote it and the first
  run's cleanup cleared the SECOND timer, leaving the first running
  with nothing pointing at it. Pausing stopped working and the hero
  began skipping a photograph per tick.
- Hover pauses on the DOTS only, never on the whole hero. It was the
  whole hero, and the picture fills most of the screen when the page
  opens, so a cursor resting anywhere near the middle froze the
  slideshow and most visitors never saw the second photograph. Nobody
  would report that, because a slideshow that does not move looks
  exactly like a page with one photograph on it.

The drift class is applied by CSS alone and is NOT gated on the
component's reduced-motion state. Gating it caused a visible 6% lurch
at hydration for exactly the people who asked for no movement: the
first paint applied the class, the global reduced-motion rule
collapsed it to 0.01ms with `forwards` so it jumped to its end scale,
then the effect removed the class and it snapped back. The component's
reduced-motion state still stops the TIMER, which no stylesheet can do.

There are FOUR client components on the public site, and each one
earns it: `components/site-header.tsx` for the mobile menu,
`components/site-nav.tsx` for the "Our Trips" dropdown,
`components/hero-carousel.tsx` for the slideshow, and
`components/home-shortcut.tsx` for the floating way back. The header
is solid white and sticky; it no longer floats transparently over the
hero, so the scroll listener that used to drive that is gone.
Everything else is a server component; keep it that way, and make the
next one argue for itself the way these do.

The "Our Trips" caret opens a real menu of the client's own
categories, read once in `app/(public)/layout.tsx` and handed down. A
caret that opens nothing is worse than no caret.

Two buttons sit at the top right, in this order: WhatsApp "Enquire
Now" filled magenta, then Instagram outlined. The order and the weight
are the point. 15,000 people follow that Instagram account and it is
where most of them met the company, but WhatsApp is how a trip
actually gets booked, so only one of them is allowed to be a solid
magenta button. On a phone both collapse to 44px circles and sit
beside the hamburger; the three of them plus the logo fit a 360px row
with 16px to spare.

The Instagram button carries a real `aria-label`, not a visually
hidden span, because unlike the WhatsApp button it has no visible
text to hide at any width.

Every other nav item is an ANCHOR to a section of the home page, and
each one needs an element carrying that id:

    /#about          components/about-section.tsx
    /#how-it-works   components/how-it-works.tsx
    /#reviews        components/reviews-section.tsx
    /#contact        components/site-footer.tsx

"About Us" pointed at `/#story` for a while and nothing on the page
carried that id, so the link did nothing at all: no error, no
navigation, no scroll. A browser asked for a fragment it cannot find
just stays where it is. Check the id exists when adding a nav item.

The offset under the sticky header is handled once in
`app/globals.css`, as `scroll-margin-top` on every `[id]`, so a new
anchored section cannot forget it.

### The floating way back

`components/home-shortcut.tsx`. The client asked for a button to the
home page that is there wherever you have scrolled to.

The sticky header already does that on a DESKTOP: "Home" is in the
nav and the nav never leaves the screen. On a PHONE that row is the
logo, two round buttons and a hamburger, so "Home" is one tap further
in behind a menu, and the logo being a link is something a designer
knows and a customer does not. The home page is also eight thousand
pixels long. That is the gap this fills.

Four decisions in it:

- IT APPEARS AFTER 600px AND NOT BEFORE. A button sitting over the
  hero artwork from the first paint would be a visible regression on
  the page the whole site is built around, and below one screen the
  sticky header is still the obvious thing to reach for. Needing a
  scroll position is the entire reason this is a client component.
- IT DOES TWO THINGS, because they are the same wish. On the home
  page it scrolls to the top and says "Back to top"; anywhere else it
  is a link to `/` and says "Home". A link to `/` from the home page
  would navigate to the page she is already on and look broken, which
  is the same failure as the "About Us" anchor that pointed at an id
  nothing carried.
- IT LEAVES WHEN THE FOOTER ARRIVES, watched with an
  IntersectionObserver on `#contact`. It would otherwise sit on top of
  "Staff sign in", which is last in the colophon and therefore bottom
  right on a desktop, and cover the only link into the admin. By then
  it has nothing to offer anyway: the footer is a full set of links.
- IT IS NOT ON `/trips/*/book` OR `/booking/*`. A floating "Home" over
  a half-filled booking form is an invitation to lose the form, and
  the sticky header is right there for anyone who means to leave.

White with a magenta outline, never solid magenta. "Enquire Now" in
the header is the one solid magenta thing on the page and has to stay
the loudest, because WhatsApp is how a trip actually gets booked; this
one floats over the content, so solid magenta would out-shout it from
anywhere on the page. A circle below sm and a labelled pill from sm
up, which is the pattern the header's own buttons already use.

The smooth scroll is skipped for `prefers-reduced-motion`. That is
honoured here, unlike the traveller in About us and the story reel,
because here there is a lever: sliding a visitor through eight
thousand pixels is exactly the movement that setting asks us not to
make.

### About us

`components/about-section.tsx` is what "About Us" points at. Its
wording is in SiteSetting (`about_heading` and `about_body`), not in
the component, because it is the client's own account of her own
company and she will want to change it without asking anyone.
`about_body` is prose with a blank line between paragraphs, read by
`readParagraphs` in `lib/site-content.ts`.

The seeded default says only what this repository already establishes
elsewhere: ladies only, Trivandrum, since 2019, weekend, all-India and
international trips, pickup and drop, and that nobody needs to bring a
travel partner. If a founder, a team size, an award or a number ever
appears there it came from her, not from a guess.

Warm grey, because the hero and the story band above it are white and
the trust bar below is white: this is the section that restarts the
alternation.

Beside the wording is `components/about-traveller.tsx`: the walking
traveller the client supplied as a GIF. A photograph sat there first
and it was the wrong idea, because the story band directly below is
already five of her photographs.

`scripts/build-about-animation.ts` turns that GIF into the file the
component serves. The source stays in `design/animation/`, not in
`public/`, for the same reason the mockups do.

    about-traveller.webp   nine frames, 140ms, 106KB

Three things happen to it, and the ORDER of the last two matters.

1. WEBP INSTEAD OF GIF: 391KB down to 106KB for the same nine frames.
   These visitors are on Indian mobile data and this is decoration.

2. THE OUTFIT IS PUT INTO BRAND COLOURS, at the client's request: gold
   blouse, black trousers, pink backpack, which is the bee and the
   wordmark. `scripts/recolour-outfit.ts` owns it. The stock drawing
   came with a cream blouse, maroon trousers and a brown bag, and she
   is the first thing in the About us section, so she may as well be
   wearing the company.

   NOTHING IS FLAT FILLED. Each garment keeps its own lightness
   structure, remapped into a new range, so the folds and the line
   work survive. A flat fill turns a drawing into a sticker.

   Two pairs of things collide and each is separated differently,
   which is most of what that file is about:

   - THE BLOUSE AND HER SKIN are the same hue, 22 to 25, and only
     saturation tells them apart: the blouse tops out at 0.67 and
     skin starts at 0.87. That is why the blouse rule has an upper
     saturation bound, which looks pointless until you try it without
     one and get a yellow face.
   - THE TROUSERS AND HER HAIR are the same colour outright, so only
     position separates them, and her hair hangs down her back to
     about the height of her waistband. Hence two numbers rather than
     one: above the hip only the waistband counts and only right of
     x=203, below it both legs do. The first version cut at y=148 and
     left eight rows of maroon above the black, which read exactly
     like a brown belt nobody had asked for.

3. THE BLUE BACKGROUND IS WARMED. The drawing is a cool blue airport
   and it sits in a warm grey section between cream bands, where it
   read as a postcard dropped on the page. Only the hue band 185-268
   moves, which is the sky, the glass and the apron; nothing on the
   woman falls in it.

   IT RUNS AFTER THE RECOLOUR, and that is load-bearing. This pass
   moves the sky to hue 40, which is almost exactly the hue of the new
   gold blouse, so the other way round the garment rules would be
   handed a sky the same colour as the clothes and would repaint half
   the picture.

   The suitcase is deliberately LEFT ALONE by both. It samples at h37
   s97 and `gold-400` is h40 s85, so it is already almost exactly the
   brand gold; every rule excludes it, the blouse's by capping
   saturation at 0.78.

`scripts/hsl.ts` is the colour-space arithmetic both passes need, kept
apart so neither file carries forty lines of it in the middle.

IT ANIMATES FOR EVERYONE, including visitors whose system asks for
reduced motion, and that is a decision the client made rather than
the default this shipped with.

It was a `<picture>` with a `media="(prefers-reduced-motion: reduce)"`
source serving a still frame, which is the correct way to honour that
setting here: an animation inside an `<img>` cannot be paused by CSS,
by a media query or by the visitor, so the only lever is to send a
different file. The client asked for it to move. On her own machine
Windows has "Show animations" switched off, which makes Chrome report
`prefers-reduced-motion: reduce`, so the still was the only thing she
would ever have seen. `about-traveller.tsx` records exactly what to
restore if that is ever revisited.

That same Windows setting has a second effect worth knowing about:
the hero slideshow does not advance on her machine either, because
`hero-carousel.tsx` stops its timer for reduced motion. That one is
still honoured and should stay honoured; a slideshow has a control
to work with and this picture does not.

`next/image` with `unoptimized`. The optimiser re-encodes, and
re-encoding an animated file is how you end up serving one frame of
it. There is nothing to win anyway at 106KB for its display size.

One warning about testing this: drawing an animated WebP into a
canvas in Chrome gives you FRAME ZERO every time, not the frame on
screen. Hashing canvas pixels to prove it is animating reports a
still image even when it is moving. Compare two screenshots instead.

### The story band

"Every Journey Has a Story" carries three marks from the drawing: a
gold peak with two long diagonals opening out under it to frame the
heading, an airmail postmark in the left margin and a palm shadow in
the right. The two margin marks are `lg:` only, because a 375px screen
has no margins and the phone drawing does not have them either.

The peak is positioned absolutely behind the heading rather than
pulled up with a negative margin. The margin version needed a
different number at every breakpoint, and the first one lifted the
whole mark clean out of the section.

Both margin marks carry `pointer-events-none`. They are wide,
absolutely positioned and overlap the photographs below, so without it
they would eat taps meant for a trip.

Under the wording runs THE REEL: all sixteen of the client's own trip
photographs, sliding slowly to the left and looping for ever.

It sits OUTSIDE the `max-w-7xl` container, deliberately. A reel that
starts and stops inside a column reads as a widget; one that runs off
both edges of the screen reads as something going past.

How the loop is seamless: the list is rendered TWICE and the track
slides exactly `-50%`. At -50% the second copy sits precisely where
the first began, so the jump back to 0 cannot be seen. Both copies
take their tilt from the same index, so they are identical and the
seam cannot show either. Change the number of copies without changing
that -50% and the reel will visibly jump once per pass.

Hover pauses it. That is the only pause control a CSS marquee can
offer without JavaScript, and it means somebody who wants to look at
one photograph can stop it. The mask fades both ends so prints are not
sliced off square against the edge of the screen.

It moves even for `prefers-reduced-motion`, the same decision the
client made for the traveller in About us and for the same reason: her
machine has Windows animations switched off, so the global rule would
leave her looking at a still row for ever. The exception is one block
at the bottom of `app/globals.css`; a class beats `*` on specificity,
so it wins even though both carry `!important`. It is the slowest
thing on the site at 90 seconds a pass, it travels sideways rather
than at the reader, and it stops on hover. Deleting that block is all
it takes to put the preference back.

### The photographs in the reel

`scripts/build-story-photos.ts` prepares them:

    npx tsx scripts/build-story-photos.ts

The originals are phone photographs, 6.8MB across sixteen files,
anywhere from 0.56 to 2.22 in aspect. They come out as 440x330 WebP
prints, 572KB for all sixteen, and they live in
`public/images/story/`. The originals stay in `design/story-photos/`
and are NOT under `public/`: nothing should be able to serve a 500KB
phone photograph by accident.

The crop uses sharp's ATTENTION strategy rather than a centre crop,
because these are group photographs and the people are rarely in the
middle. In the waterfall one they are a band along the very bottom
under a wall of falling water, and a centre crop returns a rectangle
of water with nobody in it.

Attention is right for fourteen of the sixteen and wrong for two, both
because the photograph holds something more textured than the people:
the woman beside the Ooty toy train loses to the jacaranda above her,
and four women in a rock cleft lose to the rock. Those two have an
entry in `CROP_OVERRIDES`. If a photograph is ever replaced, LOOK at
the result; a build that silently crops the subject out is the failure
mode here.

These are NOT versioned with `?v=`. They are content rather than brand
furniture and they sit in the `story_images` SiteSetting the client
can edit. If you ever rebuild them in place, change the filenames or
clear the caches by hand.

These are real, identifiable women, and some of the photographs
include children. They are the client's own marketing pictures and
publishing them is her decision as the business owner, but she should
be satisfied she has consent from the people in them, which matters
more for the children than for anyone else.

The heading is sized in vw so it stays on ONE line on a phone. At a
fixed 2.1rem it wrapped to "Every Journey / Has a Story", which breaks
the shape of the whole band.


Home page sections alternate white and warm grey, and that rhythm is
the main thing stopping a long page reading as one undifferentiated
scroll. A new section goes in whichever colour continues the
alternation. The background belongs on the section itself, not on a
wrapper, because a wrapper's colour is simply hidden by the section's
own.

## The admin area

Everything under `/admin` holds women's names, phone numbers and travel
dates, so it is all behind a session.

The layouts are split by route group. `app/layout.tsx` carries only the
html element, the fonts and the metadata. The public header and footer
live in `app/(public)/layout.tsx`, and the admin chrome in
`app/admin/(dashboard)/layout.tsx`. The brackets keep both out of the
url. This exists because a layout applies to everything beneath it, and
without the split every admin screen would render a "Plan your trip on
WhatsApp" button above the bookings table.

The sign-in page sits at `app/admin/login`, deliberately OUTSIDE the
`(dashboard)` group, so it is not behind the guard that would otherwise
redirect it to itself forever.

### Getting to the dashboard, and back out

Both directions exist, and they are a pair:

    public -> admin   "Staff sign in" in the footer colophon
    admin  -> public  "View website" in the admin header, next to
                      Sign out

The way in is a "Staff sign in" link in the footer colophon, beside
the copyright. It is NOT in the header: every visitor on the public
site is a customer looking at trips, and an "Admin" button next to
"Our Trips" makes a travel company's website look half finished.

It points at `/admin`, not `/admin/login`, so one link is right in
both states. Signed out, `requireAdmin()` redirects to the sign-in
page; signed in, it opens the bookings dashboard. Both paths are
checked.

Linking it reveals nothing. Everything under `/admin` is behind the
session, which `npm run check:admin-auth` proves on every screen and
on the CSV export, and `/admin` is the first path any scanner tries
whether a page links to it or not.

"View website" goes to `/` in the SAME tab, not a new one. She
reaches it after saving, so there is no half-typed form to protect,
and a second tab is a worse thing to hand somebody on a phone than on
a desktop. The session survives, so the footer link brings her
straight back to the dashboard without signing in again.

It is icon only below sm. "Queen Bees admin" and "Sign out" already
fill that row on a 360px screen and a third label pushes the group
onto a line of its own. The label is still in the accessibility tree
there, through the same `hidden sm:inline` plus `sr-only sm:hidden`
pair the public header uses for its WhatsApp button: `display: none`
takes the wrong one out of the tree at each size, so the accessible
name is "View website" either way and never both at once.

### The sign-in is rate limited

`lib/login-rate-limit.ts`. Ten FAILED sign-ins from one address in
fifteen minutes and the door closes, with a `retry-after` header and
a message saying how long to wait. This is the door to every
customer's name and phone number, and it used to accept guesses as
fast as they arrived.

Three decisions in it, each of which could have gone the other way:

- IT COUNTS FAILURES, NOT ATTEMPTS, which is the opposite of the
  claim limiter. Every claim is a guess, so that one counts them all.
  A sign-in is not, and counting them all would lock her out on her
  tenth ordinary sign-in of the afternoon. An attacker's attempts are
  all failures anyway, so counting the successes buys nothing.
- SIGNING IN SUCCESSFULLY WIPES THE SLATE for that address. Her
  getting in is the proof that the failures behind her were hers.
  Without it, a morning of fumbled passwords leaves her one mistake
  from a lockout all afternoon, having done nothing wrong in between.
- IT IS KEYED BY ADDRESS ONLY, never by the email somebody typed.
  There is ONE admin account, so a limit keyed by the account would
  let anybody who can reach the login page lock the owner out of her
  own business from anywhere, with no skill required, while she is
  standing at a pickup point with a coach waiting. Keyed by address
  it still stops the realistic attack, which is a scanner working
  through a list from one host. A distributed attack gets past it,
  and the honest answer to that is a password worth guessing at.

It SHARES the `ClaimAttempt` table under a `login:` prefix. The table
is a key and a timestamp and is already swept; a second table of the
same shape would be a schema change against production for no
behaviour. The name is now narrower than the contents.

`npm run check:admin-auth` covers both halves: that the eleventh
guess is blocked and that the correct password is blocked with it,
and that nine fumbles followed by the right password still get her
in, twice over.

Still true, and it matters more than the limiter: `admin` / `admin`
is the first pair any scanner tries. The limiter buys time, not
safety. Change the password at `/admin/account` before this is on a
real domain.

Two different guards, and using the wrong one is a real bug:

- PAGES call `requireAdmin()`, which redirects to the login page.
- ROUTE HANDLERS call `getApiAdmin()` and return 401 themselves.
  `requireAdmin()` redirects by throwing a control-flow error, and a
  route's own try/catch catches that and turns it into a 500. The CSV
  export did exactly this: safe, but it reported the wrong thing.

Every page calls the guard itself AND the layout calls it, so a page
added later that forgets the call is still unreachable.

Two things the admin deliberately cannot do:

- `seatsConfirmed` is never editable. It is maintained by the webhook
  when a payment is confirmed, and a typo there would oversell a coach.
  Reducing a departure's total seats below what is already confirmed is
  refused for the same reason.
- Trips and departures with bookings are never deleted. A trip is
  hidden with its active flag; a full departure is set to cancelled.

Run `npm run check:admin-auth` after touching any of it. It signs out,
confirms every screen and the CSV export are blocked, checks that a
wrong password and an unknown email give the identical message, then
signs in and confirms everything loads.

### The sign-in name is not an email

`AdminUser.email` is the only account identifier this site has, and it
holds whatever she signs in with. A USERNAME IS ALLOWED: the local
admin is literally `admin`. Nothing in this codebase sends mail
anywhere, so an address is a convention here and not a requirement.

Two places have to agree with that and both did refuse it once:

- `app/api/admin/login/route.ts` validates it as `z.string()`, never
  `z.email()`. It is still `.max(160)`, because it goes into a
  database lookup and into a log line.
- the login input is `type="text"`. With `type="email"` the BROWSER
  refuses to submit the form at all and shows its own "include an @"
  bubble, which nothing on the server can get past.

It is trimmed and lowercased on the way in, so `Admin ` and `admin`
are the same account. Anything else that writes that column has to do
the same, which today is `prisma/seed.ts` and
`lib/admin-account-actions.ts`.

### Changing the password, from inside the dashboard

`/admin/account`, reached from the admin's own name at the top right
rather than from the nav row: that row is her work, and this is a
thing she touches once a year.

`lib/admin-account-actions.ts` is the only code in the running site
that writes `AdminUser`. Everything else that does is a script.

What it insists on, and why:

- THE CURRENT PASSWORD, every time, even though `requireAdmin()` has
  already passed. The session lasts half a day and this screen is
  reachable from an unlocked laptop somebody walked away from.
  Nothing else in the admin area can lock the owner out of her own
  dashboard.
- Eight characters minimum. The seeded development password is five
  and does NOT go through here, because the seed writes the row
  directly. Do not lower this to match it.
- The row is read by `adminUserId`, never by the email in the form:
  that one is the NEW name, and the session's copy can be stale.
- `requireAdmin()` is called OUTSIDE the try/catch. It redirects by
  throwing, and a catch around it turns an expired session into "we
  could not save that". Same trap as the CSV export.

Two things that look like details and are not:

- The page reads the current email from the DATABASE, not from
  `requireAdmin()`. The session's copy is what was in the cookie at
  sign-in, and if the row is changed by a reseed or in Prisma Studio
  it goes stale. Every other screen only GREETS her with it; here it
  is the default value of a box that gets SAVED, so a stale one would
  rename the account back on the next save with nobody touching that
  field.
- The form writes the SAVED email back into the box on success. The
  action lowercases, the inputs are uncontrolled, and `router.
  refresh()` does not change an uncontrolled input's value, so the
  box would go on showing `Queen.Bees` after `queen.bees` was
  stored.

The session is deliberately NOT destroyed on a password change. She
changed it herself, on this device, having just typed the old one;
there is no second device to revoke because there is one account.

There is no password reset and the page says so on it. Nothing here
sends mail, and there is no second admin to ask. Forgetting it means
setting a new hash in the database by hand.

## Secrets

Real credentials go in `.env` and `.env.neon`. Both are gitignored.

`.env.example` is COMMITTED. It exists to show the shape of each value
and must only ever contain placeholders. Filling a real key into it is
the easiest mistake to make here, because it sits right next to `.env`
in an editor's file list and the two look almost identical.

Before every commit, and certainly before any push after adding real
keys:

    npm run check:secrets

It scans everything git can see, ignores the vendored Prisma docs, and
never prints a secret it finds, only the file and line. Printing one
into a terminal puts it in your shell history and your scrollback,
which turns one leak into two.

If something did reach a tracked file: move it to `.env`, then rotate
or change it at the source. Removing it from the file is not enough
once it has been committed, because it stays in the git history. For
`UPI_PAYEE_VPA` that means checking nobody changed which account the
money goes to, which is the worst thing that could quietly happen here.

## Booking and payment

There is no payment gateway. Razorpay was removed in full: the package,
`lib/razorpay*.ts`, `lib/hmac.ts`, `app/api/payments/verify` and
`app/api/webhooks/razorpay` are all gone, and so are the four check
scripts that exercised them.

Customers pay by UPI and a HUMAN verifies it. Nothing will ever tell
this server that money arrived. Everything below follows from that one
fact, and it is the opposite of how the gateway version worked, so do
not reason by analogy with anything that mentions a webhook.

The money path, in the order it runs:

1. `POST /api/bookings` validates, locks the departure row, checks
   seats, computes the charge from the Departure row and writes a
   PENDING booking held for `PENDING_HOLD_MINUTES`. It writes NO
   Payment row: nothing has been claimed, and a row would be a record
   of a payment nobody has made. It returns the booking reference, the
   amount, a UPI deep link and a QR, all built server-side.
2. She pays in her own UPI app, comes back and types the 12 digit UTR.
   `POST /api/payments/claim` records that CLAIM: a Payment row with
   status `claimed` and `amountReceived` still null, and the booking
   moves to `payment_claimed` with a hold of `CLAIMED_HOLD_HOURS`. It
   moves NO seats. A claim is her word and nothing else.
3. An admin finds the UTR on the bank statement and verifies it at
   `/admin/payments`. `lib/verify-payment.ts` is the only thing in the
   codebase that increments `seatsConfirmed`.

Where things live:

- `lib/upi.ts` is pure: arguments in, string out, no environment and no
  secrets, so `npm run upi:sample` can print a link to scan with a real
  phone. `lib/upi-payee.ts` is the server-only half that reads
  `UPI_PAYEE_VPA`. Same split the Razorpay signature code used before
  it, for the same reason.
- The query string is built by hand, NOT with URLSearchParams, which
  encodes a space as `+`. Several UPI apps show that `+` to the
  customer or drop the parameter, so a payee name with a space in it
  arrives mangled in the app about to take her money. encodeURIComponent
  gives `%20`, which every app handles.
- `lib/claim-rate-limit.ts` is backed by the `ClaimAttempt` table, not
  a counter in memory. This runs on a host that may start several
  instances and discard them freely, where an in-memory limit resets
  constantly and protects nothing.

### The booking reference

**QB and six digits, no hyphen: `QB482913`.**

It used to be `QB-7F3K2M`: six characters from a 27 letter alphabet
with the confusable ones (0/O, 1/I/L, 5/S, 8/B) left out. That solved
the wrong problem. The client's customers include women in their
sixties and seventies booking on a phone, and the hard part was never
telling O from 0. It was that a mixed code makes you hunt for the
letter keys, switch the keyboard back to numbers, and then read
"G, H, J" aloud to somebody who hears "J, H, A".

Digits after the prefix put the whole thing on one keyboard, leave
nothing ambiguous read aloud in Malayalam or English, and have no case
to get wrong. The two letters stay because they are what make it
recognisable as a Queen Bees reference rather than a stray number in a
WhatsApp thread.

EVERY REFERENCE ARRIVING FROM OUTSIDE GOES THROUGH
`normaliseBookingReference`. It uppercases, strips everything that is
not a letter or a digit, and puts the prefix back on bare digits, so
all of these are the same booking:

    QB482913    qb482913    QB-482913    qb 48 29 13    482913

That is not a nicety, it is the point of the change. The claim route
used to look up whatever she typed character for character, so a lower
case letter or a hyphen she remembered from an older message meant
"we could not find that booking reference". The rate limiter keys off
the normalised form too, so spelling it five different ways does not
buy five times the attempts.

`generateBookingReference` is ASYNC now and checks the database. Six
digits is a million references rather than 387 million, so "pick one
and hope" stopped being good enough: the old comment claimed the
caller handled a collision and the caller did not, which would have
surfaced as a 500 on a customer's booking screen. The unique
constraint on the column is still the real guard; the check only makes
losing that race rare enough not to matter.

Nothing had to be migrated in production, which had no bookings when
this changed. Fourteen local development bookings were rewritten from
`QB-XXXXXX` to `QBXXXXXX` by hand, because the lookup strips the
hyphen before querying and they would otherwise have been
unreachable. The admin search still uses `contains` on the raw column,
so it is the one place that has not been taught to forgive a hyphen.

Things that will break if changed carelessly:

- The charge comes from `lib/booking-pricing.ts`, whose signature has
  no price parameter a request body could reach. That is rule 1
  expressed as a type rather than as a comment. The claim route
  recomputes it from the Departure row too, rather than trusting the
  amount recorded earlier.
- Seats increment on the booking's FIRST verified payment only.
  `verifyPayment` counts the booking's other verified payments to tell
  an advance from a balance. Without that check, a woman paying her
  balance in March would take a second seat on a coach that already had
  hers.
- `verifyPayment` must stay idempotent. An admin double-clicking
  Verify, or two admins with the same queue open, must not seat or
  charge anybody twice.
- Two hold windows, both counted in `lib/availability.ts` through one
  shared `HOLDING_STATUSES` list. If the batch query and the locked
  query ever disagree about what a hold is, the result is an oversell
  nobody can reproduce.
- `verify-payment.ts` is deliberately not `server-only`, so the check
  script can import it. Its guard is that its only caller is a
  `"use server"` action that calls `requireAdmin()` first.

### Money that did not come through the website

The balance before a trip, cash at the pickup point, a transfer somebody
made without using the booking page. `/admin/payments` has a "Record a
payment taken elsewhere" form for these, because the claim route only
accepts a booking that is still `pending` and a balance payment had
nowhere to go at all.

It writes the row as `claimed`, NOT verified, even though an admin is
the one typing it. Seats and money move in exactly one place and it is
`lib/verify-payment.ts`. She records it, then verifies it in the same
queue as everything else, and the first-payment rule means the balance
takes no second seat.

The UTR is optional there, because cash has no reference. When it IS
given it still has to be twelve digits: the uniqueness of that column
is what stops a payment being claimed twice, and filling it with
made-up numbers would quietly ruin the one anti-fraud control this
flow has.

Run `npm run check:upi-flow` after touching any of it. It needs the dev
server, covers booking through verification including the two that
actually break (the first-payment rule and double verification), picks
its departure by shape and restores the seat count afterwards.

### The customer paying her own balance

`/booking/balance`. She types her booking reference and the phone she
booked with, sees what is left to pay, and gets the same UPI link and
UTR box as the deposit screen.

THERE ARE NO CUSTOMER ACCOUNTS and there must not be. No signup, no
password, no session, no cookie, nothing remembered between requests.
The reference and the phone together are the whole key, and they are
sent again with the claim, because there is no session to remember
that she passed the check a minute ago.

A REFERENCE ON ITS OWN IS NOT A KEY. `lib/booking-reference.ts` says
so where they are generated: it is read aloud on WhatsApp and typed
into the admin search. The phone is what turns a public string into
something that identifies one person. That matters more now that a
reference is six digits rather than six characters of a 27 letter
alphabet: the space is a million rather than 387 million, so guessing
one is cheaper. Guessing the phone that goes with it is not, and the
rate limit is five attempts per fifteen minutes.

The pieces:

    lib/balance-lookup.ts              who the booking belongs to, and
                                       what she may do with it
    app/api/bookings/balance           POST, the lookup
    app/api/payments/claim-balance     POST, the UTR
    components/balance-lookup-form.tsx both steps
    app/(public)/booking/balance       the page

`lib/balance-lookup.ts` is shared by both routes rather than written
out twice. If the two ever disagreed about who a booking belongs to,
the disagreement would be the vulnerability.

#### Why this is NOT the existing claim route

The spec for this feature assumed the UTR box could post to
`/api/payments/claim`. It cannot, in three separate ways, and the
third is a real bug rather than a missing feature:

- that route refuses any booking that is not `pending`, and a balance
  is owed on a `partial` one, so every balance claim would 409.
- it refuses an expired hold, and `verify-payment.ts` deliberately
  moves `expiresAt` into the past when it confirms a booking, so a
  `partial` booking is always "expired" by that test.
- worst, it sets the booking to `payment_claimed` and extends the
  hold. `payment_claimed` is in `HOLDING_STATUSES` in
  `lib/availability.ts`, so a booking that already owns a confirmed
  seat through `seatsConfirmed` would start holding a SECOND one.
  That is an oversell, and nobody would be able to reproduce it.

So `claim-balance` is a sibling that shares everything that matters:
the same Payment row shape, the same `claimed` status so it lands in
the same admin queue, the same unique `upiRef`, the same rate limiter
keys. What it does NOT do is touch `booking.status` or
`booking.expiresAt`. The admin side needed no change at all, because
`verify-payment.ts` already tells a balance from an advance.

#### The things that are easy to get wrong here

- ONE SENTENCE for an unknown reference and for a reference whose
  phone does not match, with the same status code and the same bytes.
  `BALANCE_NOT_FOUND_MESSAGE` exists so there is one of them. A
  malformed request gets it too: telling somebody their reference is
  the wrong SHAPE is already telling them the shape of a real one.
- POST, NEVER GET. A GET would put her phone number in the url, and
  from there into browser history, the access log and whatever sits
  in front of the site in production. There is no GET form of either
  route.
- `BalanceBookingView` is five fields and is the enforcement, not a
  convention: reference, trip name, departure date, paid so far,
  balance due. No name, no email, no traveller names, no special
  requests, no phone echoed back, no database ids. It is a separate
  type from anything in `lib/admin-*` on purpose, because a public
  route returning an admin shape with "a few fields omitted" is one
  careless `select` away from the rest.
- ONLY `partial` MAY PAY. The status switch in `findBookingForBalance`
  is exhaustive so that adding a `BookingStatus` later is a compile
  error rather than a booking that falls through to the payment box.
  `paid` says fully paid; `cancelled`, `expired` and `rejected` say
  message us; `pending` and `payment_claimed` say the deposit has not
  been confirmed yet, because `amountPaid` is still 0 there and the
  "balance" would be the WHOLE price.
- "EXACTLY" MEANS THE NUMBER, NOT THE TYPING. Phones are stored as
  she typed them and `lib/booking-request.ts` accepts `+91 99957
  41443`, `919995741443` and `9995741443` as the same number.
  Comparing raw strings would turn a formatting difference into "we
  cannot find your booking". `normalisePhone` reduces both sides to
  ten digits and compares all ten. There is no partial match, no
  last-four and no `contains` anywhere.

#### Its own rate limit budget

`BALANCE_LOOKUP_LIMIT` in `lib/claim-rate-limit.ts`: five attempts per
fifteen minutes, keyed by address AND by reference, so one booking
cannot be hammered from many addresses and one address cannot work
through many bookings.

The keys are prefixed `balance:`, which gives the lookup a budget of
its own. Without the prefix, looking her booking up would eat the five
attempts she needs to type her UTR. The CLAIM, by contrast, uses the
advance claim's own keys on purpose: both are somebody firing twelve
digit numbers at a booking and they should share one budget.

`sweepOldClaimAttempts` keeps six times the LONGEST window of any
caller, so a sweep triggered by the ten-minute claim route cannot
delete rows the fifteen-minute lookup still needs to count.

Run `npm run check:balance-lookup` after touching any of it. It needs
the dev server. It builds its own part-paid, fully-paid, cancelled and
pending bookings, proves the two failure messages are byte for byte
identical, that the sixth attempt is blocked, that the response BODY
carries none of the customer's details, and that a balance claim
changes neither the booking status, nor the hold, nor `seatsConfirmed`.

### What the removal of the gateway cost

Worth knowing before trusting this flow. With Razorpay, a signature
proved money had moved. Now nothing does, and these are the gaps that
replaced it:

- Anyone can type twelve digits and hold a seat until an admin rejects
  it. The unique `upiRef` stops the same number working twice and the
  rate limit slows a spray, but one determined person can still sit on
  the last seat of a popular date. The honest mitigation is an admin
  who clears the queue daily.
- Several UPI apps let the payer edit the amount before paying, which
  is exactly why `amountReceived` is its own column.
- A refund is now a human sending money back by UPI. There is no
  refund API and no `refundedAt` column; the automatic oversell refund
  died with the gateway. If a trip oversells, an admin refunds by hand.

### Children on a booking

THREE FARES, not two:

    0 to FREE_CHILD_AGE_LIMIT (5)   free, girl or boy alike
    6 to MAX_CHILD_AGE (10)         the departure's own child fare
    11 and over                     the adult fare

The top band is enforced and the form says so, because quietly
charging the child price for a fifteen year old is the kind of thing
nobody notices until the coach is at the pickup point.

**FREE IS ABOUT THE FARE AND NOTHING ELSE. A free child still takes a
seat.** She is still inside `travellerCount`, so the capacity maths,
the row lock and the proven oversell protection do not know anything
has changed. Taking her out of the seat count to save the client a
fare is how a coach ends up with more bodies than seats on the
morning of the trip, and that is discovered at the pickup point by
the client, not here. The form says it twice for the same reason, and
`npm run check:child-booking` asserts that a party of three with one
free child moved the seat count by three.

A departure with no child price REFUSES a free child too. The null is
a statement about the trip rather than about money: a four year old
on an adults-only trek is still a four year old on an adults-only
trek, and charging her nothing does not change that.

`computeBookingCharge` takes the AGES, not a count, and that is the
shape of the rule rather than a convenience. A count cannot express
which fare applies any more, and passing a total plus a free total
would be two numbers that have to agree — the exact thing that file
exists to prevent. The ages ARE the split.

Both callers hand it ages: the booking route from the request, and
the claim route from `BookingChild`, which it now includes for that
reason. `travellerCount` and `childCount` alone can no longer say
what a party costs.

`childTravelsFree` in `lib/booking-pricing.ts` is the one copy of the
rule. `lib/booking-fare-preview.ts` wraps it for the form, where an
age is a half-typed string rather than a number: A BLANK AGE COUNTS
AS PAYING, so the figure on screen can only ever come down as she
fills the form in. Showing a low total that climbs as somebody types
reads as a trick.

The age box therefore has THREE states and the middle one earns its
place. Blank says "Under 6 travels free" in grey; an age of five or
under says "Travels free" in green; anything older says nothing. The
grey line exists because without it a blank row quoting the full
child fare looks exactly like the free rule being broken, which is
what the client reported after the rule shipped. She was looking at
a page loaded before the change, but the report was fair: the form
gave her no way to tell the difference.

Nothing had to change in the admin, the CSV export or
`lib/verify-payment.ts`. The stored `totalAmount` is already whatever
the route computed, and the seat count never moved.

**A child takes a seat.** `travellerCount` is every body travelling,
adults and children together, so all the existing capacity maths, the
row lock and the proven oversell protection keep working untouched.
`childCount` records how many of those are children and the adults are
the difference. The split is derived in one place in the booking route,
so the seat count and the price can never be handed two numbers that
disagree.

`Departure.childPricePerPerson` and `childAdvanceAmount` are nullable,
and NULL means this date does not take children. That is not the same
as taking them free. `computeBookingCharge` throws rather than pricing
a child at zero, and the route catches that case first so the customer
gets a 409 that says what to do instead of an opaque 500. Leaving the
admin boxes empty is therefore a real decision, not a default.

Children are rows in `BookingChild`, not a count and a Json blob,
because the client reads them at a pickup point: she needs a name, an
age and girl or boy for each one, in a table, with a total she can
check. They appear in the admin booking row and in the CSV export.

The client asked for a count and ages for girls but a single name and
age for a boy. That shape cannot express a family bringing one of each,
and leaves her without a name for most of the children. It is one row
per child instead, each with name, age and gender, which covers every
combination through one code path. If a real boys policy turns up
later, such as an age limit, it goes on top of this rather than
replacing it.

Run `npm run check:child-booking` after touching any of it. It needs
the dev server, picks its departure by shape, and puts the prices it
changed back afterwards. It covers the paid case, the free case, that
a free child still holds a seat, and that an adults-only departure
still refuses her. `npm run check:booking-pricing` covers the
arithmetic with no network at all, including that six is the first
age that pays and that a party of nothing but free children costs
what the adults cost.

One thing that was true when this shipped and will not be for ever:
in-flight bookings created BEFORE the free rule keep the higher
`totalAmount` they were quoted, while the claim route recomputes the
advance and will now ask for less. Production had no bookings at all
when the rule changed, so nobody was affected, but a future change to
a fare needs that thought again.

### Holds that lapse without payment

A pending booking stops counting against availability the moment
`expiresAt` passes, because `lib/availability.ts` only counts pending
bookings whose `expiresAt` is still in the future. So nothing is ever
oversold by an abandoned checkout and the seats come back by
themselves.

What does NOT happen by itself is the record. Without
`lib/expire-lapsed-bookings.ts` the row stays `pending` for ever and the
admin shows it as "Awaiting payment" beside holds that are genuinely
live. People abandon payment screens constantly, so that list fills with
bookings the client cannot tell apart and she starts chasing customers
who never paid.

`expireLapsedBookings()` runs at the top of the admin bookings page and
the CSV export, BEFORE their reads, not alongside them. The page fires
three queries in parallel, and a sweep running with them would let the
status counts be read before the writes landed: "Awaiting payment 4"
above a list of three expired holds.

It restates `status: "pending"` and the `expiresAt` comparison in the
update rather than reusing the ids it just read. A customer can claim at
14:59 and the sweep run at 15:00, and that repetition is what stops it
taking a seat off somebody who has just claimed one. The webhook only
short-circuits on `confirmed` and `refunded`, so an `expired` booking
still confirms when a late payment arrives. That is tested: mark a hold
expired, fire the webhook, and the seat is still granted.

Run `npm run check:booking-amount` after touching any of it.

## Trip listing filters

Filters live in the query string, never in component state. That is what
makes a filtered listing bookmarkable, shareable on WhatsApp and
reachable by the back button, and it keeps the page a server component.

The filter bar is a plain `<form method="get">`, so it works while
JavaScript is still loading, which on mobile data is a real moment. The
cost is that changing a dropdown does nothing until you press the
button, which is the honest trade for not shipping a client component.

Every value arriving from the url is untrusted and is checked against a
known list in `lib/trip-filters.ts`. Anything unrecognised becomes null
rather than reaching a query. Months are validated against the months
actually on offer, not merely against the YYYY-MM shape: honouring a
well-formed but unselectable month would empty the page while every
dropdown still read "Any month".

Category and trip type narrow which TRIPS match. Month and price narrow
which DEPARTURES match, so a trip with no matching date disappears from
a filtered listing but a trip with no dates at all still belongs on an
unfiltered one.

That rule asks whether a departure filter was ACTUALLY APPLIED, not
whether one was asked for, and the difference is a real bug that was
in here. `getTripsForListing` used to call a `hasDepartureFilter()`
helper after the query, which answered "is filters.month non-null".
An unusable month parses to null, so no date narrowing reaches the
query and every trip still matches, but the field was non-null, so
every trip with no dates yet was hidden: the page quietly lost a trip
because of a filter it had already decided to ignore. The flag is now
set where the narrowing happens, and `hasDepartureFilter` is deleted
rather than left exported, so nobody reaches for it again. Covered by
`npm run check:filter-results`.

A `<footer>` inside a list item binds to the nearest sectioning element,
not to the item. Review cards are therefore `<article>`, so their
attribution footer belongs to that one review instead of giving the
reviews section six footers and making the page footer ambiguous.

No review, rating, review count or follower number is ever written into
a component. They are real claims about real people, they go stale, and
they come from `Review` and `SiteSetting`. A section whose data is
missing renders nothing rather than an empty shell.

## Local development

The database is the PostgreSQL 18 Windows service, `postgresql-x64-18`.
It starts with the machine, so there is nothing to start by hand. The
project has its own database and role on it, `queen_bees`, so it cannot
reach the other databases on that server.

    npx prisma@7 db push
    npx prisma@7 generate
    npx prisma@7 db seed
    npm run dev

NEVER run `npm run build` while `npm run dev` is running. They share
`.next`, and the build overwrites what the dev server is serving: it
then stops recompiling and keeps handing out whatever was last built.
The symptom is a file you have plainly saved having no effect on the
page, with no error anywhere. The cure is to stop the dev server,
delete `.next`, and start it again.

The generated Prisma client lands in `generated/prisma/` and is not
committed.

This replaced `npx prisma@7 dev`, which ran pglite, a Postgres compiled
to WebAssembly and hosted inside Node. It dropped its connections every
few days with "Connection terminated unexpectedly" or "Server has
closed the connection", and the only cure was to delete the instance
and reseed, which threw away everything entered since. pglite keeps its
working set in memory, and this machine runs with very little free, so
it was never going to be stable here. Do not go back to it. If
`npx prisma@7 dev` is ever run again it starts a SECOND, unrelated
database on another port and nothing will be where you left it.

### Opening the dev server from a phone

    http://<this machine's LAN ip>:3000

That needs `allowedDevOrigins` in `next.config.ts`, and without it the
failure is silent and extremely convincing. Next blocks cross-origin
requests to dev-only assets, and the dev server only trusts the hostname
it was started with, which is localhost. A phone on the same wifi is a
different origin: the HTML and the JavaScript chunks still arrive and
the page LOOKS perfect, but the HMR socket is refused and React never
hydrates.

Every client component is then dead, and nothing says so. The hamburger
does not open. Choosing three travellers adds no name fields. The admin
login does nothing. There is no error on screen and no error a phone can
show you, so it reads as a pile of unrelated bugs in the components
themselves rather than one dead runtime.

The config lists wildcards per octet rather than a fixed address,
because the router hands this machine a different one whenever it feels
like it. It is DEVELOPMENT ONLY: Next ignores it in a production build,
where hydration over a real domain was never affected.

To tell this apart from a real component bug: open the same page on
`localhost` on this machine. If it works there and not on the phone, it
is the origin, not the component.

### Mobile form controls

Every text input, select and textarea is at least 16px on a phone
(`text-base sm:text-sm`). Safari on iOS zooms the whole page in when you
focus a control smaller than that, and it does not zoom back out, so the
visitor is left dragging sideways through a form. Checkboxes are exempt:
they open no keyboard, so their size does not trigger it.

Anything tapped is at least 44px tall. For a checkbox that means the
`<label>` carries `min-h-11`, not the 20px box. The phone links in the
admin matter most: the client taps those to ring a customer while she is
standing at a pickup point, and as plain text they were 18px.

### Never lose local content again

    npm run db:backup     writes every row to db-backups/<timestamp>.json
    npm run db:restore    loads the newest one back

A snapshot is a plain JSON file you can open and read. Both commands
refuse any host that is not localhost, because a snapshot of production
would put real customers' names and phone numbers in a file on a
laptop.

`npm run db:reset` empties every table and reseeds, for when you want a
known starting point. It takes a snapshot first, so a reset you did not
mean is undone with `npm run db:restore`.

It empties the tables rather than running `prisma db push --force-reset`
because Prisma 7 refuses that from a script without a consent token, and
putting that token in a committed file would switch the guard off for
every future run.

`db-backups/` is gitignored. A snapshot holds customer-shaped rows and
the dev admin's password hash, so it never belongs in git.

Check scripts pick their test data by SHAPE, never by a hardcoded slug:
a departure with at least three seats free, a departure with none. Seed
content changes, and a check that breaks whenever someone renames a trip
is a check people start ignoring. Run `npm run db:where` to confirm the
database is healthy before trusting a failure.

## Production database

Production is Neon Postgres in `ap-southeast-1`, Singapore. The region
was chosen to sit close to Kerala; a Neon project's region cannot be
changed afterwards, so do not move it casually.

Neon hands out two connection strings for the same database and they
are not interchangeable:

- The POOLED string, whose host contains `-pooler`, goes in
  `DATABASE_URL` in the deployment host only. The running application
  uses it.
- The DIRECT string, whose host does not, goes in
  `DIRECT_DATABASE_URL` in `.env.neon` only. Schema pushes use
  it, because the pooler cannot run their statements.

The file is called `.env.neon` and NOT `.env.production` for a reason.
Next.js automatically loads `.env.<NODE_ENV>`, so a file named
`.env.production` is read by every `next build` and `next start`. From
Phase 3 onwards pages read the database while they are being built, so
a production connection string sitting in that file would mean building
the site on a laptop quietly generated pages against live customer
data. The odd name keeps the credential out of Next's reach entirely.
Do not rename it back.

There are two Prisma config files and the difference matters:

- `prisma7.config.ts` is the default and can only reach the LOCAL
  database. Every ordinary command uses it.
- `prisma-prod.config.ts` reaches production and is used only when
  named on the command line.

So this always goes to the local database:

    npx prisma@7 db push

And this is the only way to reach production:

    npx prisma@7 db push --config prisma-prod.config.ts

The production config refuses a pooled url, refuses localhost, and
prints the host it is about to touch before doing anything.

Never run `prisma db seed` against production. The seed creates a
development admin whose password is published in `prisma/seed.ts`, and
it now refuses any host that is not local unless explicitly overridden.

That password is `admin`, and the sign-in name is `admin` too, at the
owner's request, so there is nothing to look up locally. It is a
genuinely terrible password and the only reason it is tolerable is
that two guards stand in front of it, both enforced rather than
trusted: `refuseToSeedRemoteDatabase()` stops the seed reaching any
host that is not localhost, and `seedAdminUser()` throws if asked to
write this password with `NODE_ENV=production`. Set `SEED_ADMIN_EMAIL`
and `SEED_ADMIN_PASSWORD` for anything that is not a throwaway
database.

THE FIRST THING TO DO ON THE REAL SITE is sign in at `/admin/account`
and change both. Production has no admin row at all until somebody
creates one, so nothing ships with this.

The dev admin used to be `admin@queenbees.local` / `queenbees-dev-only`.
`seedAdminUser()` deletes that row by name if it finds one, because
seeding over a database that still has it would otherwise leave two
admins, the older of which still answers to a password published in
an earlier version of that file.

## Telling local and production apart

Four ways, in order of how often you will use them.

1. Run `npm run db:where`. It prints both databases side by side with
   their hostnames and row counts, plus which commands reach which.
   Read only, safe any time.

2. Read the `[prisma]` line printed when the server starts. It names
   the host and says `LOCAL database` or `REMOTE database, this is real
   customer data` before any query runs.

3. Look at the command. No `--config` flag means local, always. Only
   `--config prisma-prod.config.ts` reaches production, and it prints
   the host it is about to touch first.

4. Look at the hostname anywhere it appears. `localhost:5432` is the
   local database. Anything ending `.aws.neon.tech` is production.

The quick rule: local has the placeholder trip and the dev admin in it.
Production should have no trips and no admin until the client enters
real content. If production ever shows a trip called PLACEHOLDER, the
seed was run against the wrong database.

### The local database is not in Neon

It never will be. The local database is a Postgres service running on
this machine, storing its files on this disk. Neon has no knowledge of
it. The Neon console therefore shows production and nothing else, which
is useful: anything you see in Neon is real.

pgAdmin is installed alongside that service and will show the
`queen_bees` database next to the other projects on the same server.
That view is local, always.

To browse local data the way Neon's Tables view shows production, use
Prisma Studio:

    npm run db:studio

That opens a table browser at http://localhost:5555 against the LOCAL
database. There is deliberately no short script for the production
equivalent. If you genuinely need to inspect live customer data, type
it out:

    npx prisma@7 studio --config prisma-prod.config.ts

Studio can edit and delete rows, so against production that is a
careful, deliberate act, not a convenience.
