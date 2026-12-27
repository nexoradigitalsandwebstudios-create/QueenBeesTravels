import type { MetadataRoute } from "next";

// What search engines are allowed to do with this site.
//
// IT BLOCKS EVERYTHING BY DEFAULT, and that is the important part.
// The site is deployed to a .netlify.app address before the client's
// domain points at it, and on Netlify's free plan that address is
// publicly reachable: password protection is a paid feature. An empty
// or half-finished Queen Bees indexed under a throwaway hostname is
// slow and annoying to undo, so the default is the safe one and
// allowing crawlers is the deliberate act.
//
// TO GO LIVE: set ALLOW_SEARCH_INDEXING="true" in the Netlify
// environment and redeploy. Not a code change, so it cannot be done
// by accident and does not need a commit.
//
// An env var rather than a check on the hostname, because this file is
// generated at build time and has no request to read a host from.
//
// /admin is listed separately so it stays disallowed even once the
// site is public. That is tidiness, not security: everything under
// /admin is behind a session and npm run check:admin-auth proves it on
// every screen. A robots rule is a request, and the scanners that
// matter ignore it.
export default function robots(): MetadataRoute.Robots {
  const allowIndexing = process.env.ALLOW_SEARCH_INDEXING === "true";

  if (!allowIndexing) {
    return {
      rules: { userAgent: "*", disallow: "/" },
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/admin/", "/api/", "/booking/balance"],
    },
  };
}
