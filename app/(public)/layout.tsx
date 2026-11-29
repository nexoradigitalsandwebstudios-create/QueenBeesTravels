import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { HomeShortcut } from "@/components/home-shortcut";
import { getFilterableCategories } from "@/lib/site-content";

// The chrome every public page shares. The admin area has its own
// layout and deliberately none of this.
//
// The categories are read here, once, and handed to the header for the
// "Our Trips" dropdown. They are the client's own rows, so the menu
// changes when she adds a category and nothing is hardcoded.
export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const categories = await getFilterableCategories();

  return (
    <>
      <SiteHeader categories={categories} />
      {/* The skip link in the header targets this id. */}
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      {/* After the footer in the DOM, so a keyboard reaches it last
          rather than having it interrupt the page, and because it
          watches the footer to know when to get out of the way. */}
      <HomeShortcut />
    </>
  );
}
