import type { Metadata } from "next";

import { BalanceLookupForm } from "@/components/balance-lookup-form";
import { BUSINESS_WHATSAPP_URL } from "@/lib/constants";

// Paying the balance on a booking you already made.
//
// There is NO customer account behind this and there must not be: no
// signup, no password, no session, no cookie. See lib/balance-lookup
// for why the reference and the phone together are the key, and why
// the reference alone can never be.
//
// force-dynamic so a production build never renders it, which is the
// same reason every other page here carries it: the build must not
// touch the database, and nothing on this route should ever be sitting
// in a cache in front of the site.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pay your balance",
  // A step in a private transaction. It should not turn up in a search
  // result, and a crawler that found it could do nothing with it
  // anyway: there is no GET form of the lookup.
  robots: { index: false, follow: false },
};

export default function BalancePaymentPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="text-3xl sm:text-4xl">Pay your balance</h1>
      <p className="mt-3 text-text-muted">
        If you have already paid a deposit on a trip, you can pay what is
        left here. Enter your booking reference and the phone number you
        booked with.
      </p>

      <div className="mt-8">
        <BalanceLookupForm />
      </div>

      <p className="mt-10 text-sm text-text-muted">
        Cannot find your reference?{" "}
        <a
          href={BUSINESS_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-magenta-700"
        >
          Message us on WhatsApp
        </a>{" "}
        and we will look it up for you.
      </p>
    </div>
  );
}
