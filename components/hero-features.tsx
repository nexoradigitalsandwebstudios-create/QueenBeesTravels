// The five promises under the hero headline.
//
// Brand copy, not trip content, so it lives here rather than in the
// database: rule 9 is about never hardcoding a trip, a price, an image
// or a category, and none of these are. If the client ever wants to
// edit them herself they move to SiteSetting, but five fixed promises
// do not earn a table.
//
// Thin vertical rules between them on a desktop, dropped on a phone
// where the row wraps and the rules would land in the wrong places.

type Feature = { label: string; icon: "shield" | "peaks" | "sisters" | "pin" | "gift" };

const FEATURES: Feature[] = [
  { label: "Safe &\nSecure Travel", icon: "shield" },
  { label: "Curated\nExperiences", icon: "peaks" },
  { label: "Sisterhood\n& Friendship", icon: "sisters" },
  { label: "Hidden\nGems", icon: "pin" },
  { label: "Rewards\n& Benefits", icon: "gift" },
];

// Line art, not filled shapes: the hero behind this is busy and a solid
// icon competes with it.
function FeatureIcon({ icon }: { icon: Feature["icon"] }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  if (icon === "shield") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[4.8vw] w-[4.8vw] lg:h-auto lg:w-full">
        <path {...common} d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
        <path {...common} d="M9 12l2 2 4-4" />
      </svg>
    );
  }

  if (icon === "peaks") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[4.8vw] w-[4.8vw] lg:h-auto lg:w-full">
        <path {...common} d="M2 18l6-9 4 5.5L15 10l7 8z" />
      </svg>
    );
  }

  if (icon === "sisters") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[4.8vw] w-[4.8vw] lg:h-auto lg:w-full">
        <circle {...common} cx="8" cy="8" r="3" />
        <circle {...common} cx="16.5" cy="9" r="2.5" />
        <path {...common} d="M3 19c0-2.8 2.2-5 5-5s5 2.2 5 5" />
        <path {...common} d="M14.5 19c0-2.2 1.3-4 3.5-4s3 1.6 3 3.5" />
      </svg>
    );
  }

  if (icon === "pin") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[4.8vw] w-[4.8vw] lg:h-auto lg:w-full">
        <path {...common} d="M12 21s7-5.6 7-11a7 7 0 10-14 0c0 5.4 7 11 7 11z" />
        <circle {...common} cx="12" cy="10" r="2.5" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[4.8vw] w-[4.8vw] lg:h-auto lg:w-full">
      <path {...common} d="M3 11h18v9H3z" />
      <path {...common} d="M3 7h18v4H3zM12 7v13" />
      <path {...common} d="M12 7S10 3 7.5 3.5 7 7 12 7zM12 7s2-4 4.5-3.5S17 7 12 7z" />
    </svg>
  );
}

export function HeroFeatures() {
  return (
    // One row of five at every width, with a gold hairline between
    // them, which is what both artworks show. They used to wrap to
    // three and two on a phone and it read as a broken grid rather
    // than a row of promises.
    //
    // flex-1 and min-w-0 so the five always divide the row exactly:
    // the labels are two short words and they are allowed to be small
    // here, because they are captions under an icon rather than
    // anything anyone has to read in a paragraph.
    <ul className="mx-auto flex max-w-4xl items-stretch justify-center">
      {FEATURES.map((feature, index) => (
        <li
          key={feature.label}
          className={`flex min-w-0 flex-1 flex-col items-center gap-1.5 px-0.5 text-center lg:gap-[0.5vw] lg:px-[0.45vw] ${
            // The rule belongs BETWEEN items, so never before the first.
            index === 0 ? "" : "border-l border-gold-300/60"
          }`}
        >
          {/* vw from sm up, like everything else on the hero: these
              sit inside a picture that scales, so a fixed 14px label
              grows relative to the drawing as the window narrows and
              the row stops matching the artwork. */}
          <span className="block text-magenta-900 lg:w-[2.1vw] lg:max-w-7">
            <FeatureIcon icon={feature.icon} />
          </span>
          <span className="whitespace-pre-line text-[2.5vw] font-medium leading-tight text-magenta-900 lg:text-[clamp(0.6rem,0.98vw,0.95rem)]">
            {feature.label}
          </span>
        </li>
      ))}
    </ul>
  );
}
