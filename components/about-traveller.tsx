import Image from "next/image";

import { ART_VERSION } from "@/lib/art-version";

// The walking traveller beside the About us wording, supplied by the
// client as a GIF and served here as a WebP built by
// scripts/build-about-animation.ts.
//
// IT ANIMATES FOR EVERYONE, including visitors whose system asks for
// reduced motion. That is a deliberate decision by the client and it
// is not the default this file shipped with.
//
// It was a <picture> with a reduced-motion source serving a still
// frame, which is the correct way to honour that setting for an
// animation inside an <img>: one cannot be paused by CSS, by a media
// query or by the visitor, so the only lever is to send a different
// file. The client asked for it to move, and on her own machine
// Windows has "Show animations" switched off, so the still was all
// she would ever have seen.
//
// To put it back: regenerate about-traveller-still.webp in
// build-about-animation.ts and wrap this img in
//
//   <picture>
//     <source media="(prefers-reduced-motion: reduce)"
//             srcSet={`/images/about-traveller-still.webp?v=${ART_VERSION}`}
//             type="image/webp" />
//     ...
//   </picture>
//
// The case for leaving it as it is: this is a slow walk cycle with no
// flashing, no parallax and nothing that moves across the viewport,
// which is the mildest category of the thing that setting guards
// against.
//
// next/image with UNOPTIMIZED, which is not the usual compromise it
// sounds like. The optimiser re-encodes, and re-encoding an animated
// file is how you end up serving one frame of it; unoptimized hands
// the WebP over exactly as built. There is nothing left to win
// anyway: it is 106KB for nine frames at its display size.
//
// alt="" because it is decoration and the paragraphs beside it carry
// the meaning. width and height are the file's real pixels, so the
// section does not jump while it loads.
export function AboutTraveller() {
  return (
    <Image
      src={`/images/about-traveller.webp?v=${ART_VERSION}`}
      alt=""
      width={426}
      height={400}
      unoptimized
      className="mx-auto h-auto w-full max-w-[26.5rem] rounded-3xl border-4 border-white shadow-card"
    />
  );
}
