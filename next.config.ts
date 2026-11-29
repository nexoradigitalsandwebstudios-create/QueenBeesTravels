import type { NextConfig } from "next";

import { ART_VERSION } from "./lib/art-version";

// 172.16.x.x to 172.31.x.x is the third private range in RFC 1918, and
// it is the one a PHONE HOTSPOT hands out: tether the laptop to the
// phone and the dev server is suddenly on 172.29.something, not on the
// 192.168 the home router gives it.
//
// That cost an afternoon. The booking form simply stopped working on
// the phone and nothing said why, because an un-hydrated page looks
// exactly like a working one until you press something.
//
// allowedDevOrigins matches whole octets, so the sixteen have to be
// listed rather than written as a range.
const PRIVATE_172_RANGE = Array.from(
  { length: 16 },
  (_unused, index) => `172.${16 + index}.*.*`,
);

const nextConfig: NextConfig = {
  // Lets you open the dev server from your phone.
  //
  // Next blocks cross-origin requests to dev-only assets by default, and
  // the dev server only trusts the hostname it was started with, which
  // is localhost. Opening http://192.168.1.13:3000 from a phone on the
  // same wifi is therefore a different origin: the HTML and the chunks
  // still arrive, but the HMR socket is refused and the page never
  // hydrates. Everything looks right and nothing works. The hamburger
  // does not open, the traveller count adds no name fields, and no
  // error appears anywhere a phone can show you.
  //
  // A wildcard per octet rather than the address itself, because the
  // router hands this machine a different one whenever it feels like
  // it, and a fixed address here would break again in a week.
  //
  // DEVELOPMENT ONLY. Next ignores this in a production build, so it
  // widens nothing on the live site.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", ...PRIVATE_172_RANGE],

  images: {
    // The generated artwork is served with ?v=<hash> so that rebuilding
    // it cannot be answered from a cache. next/image refuses a query
    // string on a local file unless it is listed here, and the match
    // has to be exact, so the config reads the same generated constant
    // the components do. Rebuild the artwork and both move together.
    //
    // The first entry is the ordinary no-query case. Listing
    // localPatterns at all replaces the default, so leaving it out
    // would break every other image on the site.
    localPatterns: [
      { pathname: "/**", search: "" },
      { pathname: "/images/**", search: `?v=${ART_VERSION}` },
    ],
  },
};

export default nextConfig;
