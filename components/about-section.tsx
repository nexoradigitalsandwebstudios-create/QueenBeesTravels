import { AboutTraveller } from "@/components/about-traveller";
import type { SiteSettings } from "@/lib/site-content";

// "About us", and the thing the About Us link in the header points at.
//
// Its wording lives in SiteSetting, not here, because it is the
// client's own account of her own company and she will want to change
// it without asking anyone. The seeded default IS her copy now, sent
// 2026-11-29 and used verbatim; it replaced a placeholder that only
// restated facts already in this repository. Do not edit it here for
// tone or length. If a founder, a team size or an award ever appears
// in it, it came from her, not from a guess.
//
// Seven paragraphs now rather than three, two of them one line long.
// The column is the taller half of this grid at desktop because of
// it, which is why the traveller beside it is centred rather than
// top-aligned.
//
// It renders NOTHING when she has cleared both fields, like every
// other section on this page. The one cost is that the About Us link
// in the header would then scroll nowhere, which is a fair trade for
// never showing an empty heading over empty space.
//
// Warm grey: the hero and the story band above it are white and the
// trust bar below is white, so this is the section that restarts the
// alternation.
export function AboutSection({ settings }: { settings: SiteSettings }) {
  const hasWording = settings.aboutHeading !== null || settings.aboutBody.length > 0;
  if (!hasWording) {
    return null;
  }


  return (
    <section id="about" className="bg-ink-100 py-16 sm:py-24">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-magenta-600">
            About us
          </p>

          {settings.aboutHeading ? (
            <h2 className="mt-5 text-3xl leading-[1.1] sm:text-4xl lg:text-5xl">
              {settings.aboutHeading}
            </h2>
          ) : null}

          <div className="mt-6 space-y-4">
            {settings.aboutBody.map((paragraph) => (
              <p key={paragraph} className="text-base text-text-muted sm:text-lg">
                {paragraph}
              </p>
            ))}
          </div>
        </div>

        {/* A drawing, not one of her photographs. The story band
            directly above this is already five of her photographs,
            and a sixth one here was the same idea a second time. */}
        <AboutTraveller />
      </div>
    </section>
  );
}
