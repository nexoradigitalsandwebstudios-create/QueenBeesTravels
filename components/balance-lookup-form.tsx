"use client";

import { useState } from "react";

import { BalancePaymentStep } from "@/components/balance-payment-step";
import { formatRupees } from "@/lib/money";
import { BUSINESS_WHATSAPP_URL } from "@/lib/constants";
// `import type` deliberately: see the note in balance-payment-step.
import type { BalanceBookingView } from "@/lib/balance-lookup";

// Step one of paying a balance: proving which booking is hers.
//
// NOTHING IS REMEMBERED BETWEEN REQUESTS. There is no account and no
// session, so the reference and phone live in this component's state
// and are handed to the payment step to send again with the claim.
// Closing the tab ends it, which is the right behaviour for a page
// that shows what somebody owes.

// Exactly the shapes the route returns. Anything the server does not
// send cannot appear here, which is the point of both.
type LookupResult =
  | {
      state: "balance_due";
      booking: BalanceBookingView;
      upiLink: string;
      upiQrDataUrl: string;
    }
  | { state: "fully_paid"; booking: BalanceBookingView }
  | { state: "awaiting_first_payment" }
  | { state: "closed" };

function ContactNotice({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-gold-300 bg-gold-50 p-6">
      <p className="text-sm text-text-strong">{children}</p>
      <a
        href={BUSINESS_WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex min-h-12 items-center rounded-full bg-magenta-600 px-6 font-semibold text-white no-underline transition-colors hover:bg-magenta-700"
      >
        Message us on WhatsApp
      </a>
    </div>
  );
}

export function BalanceLookupForm() {
  const [bookingRef, setBookingRef] = useState("");
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState<LookupResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleLookup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setResult(null);
    setBusy(true);

    try {
      const response = await fetch("/api/bookings/balance", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          bookingRef: bookingRef.trim(),
          phone: phone.trim(),
        }),
      });
      const body = await response.json();

      if (!response.ok) {
        setError(body.error ?? "We could not look that up. Please try again.");
        setBusy(false);
        return;
      }

      setResult(body as LookupResult);
      setBusy(false);
    } catch {
      setError("We could not reach us just then. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* autoComplete is off on both fields. This is a lookup over
          other people's bookings as much as her own, and a browser
          offering a list of references somebody typed earlier is a
          form of the enumeration this page exists to prevent. */}
      <form
        onSubmit={handleLookup}
        className="space-y-5 rounded-2xl border border-border bg-surface p-6"
      >
        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-clay-500 bg-clay-50 px-4 py-3 text-sm text-clay-700"
          >
            {error}
          </p>
        ) : null}

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-text-strong">
            Booking reference
          </span>
          <input
            value={bookingRef}
            onChange={(event) => setBookingRef(event.target.value)}
            required
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            // NOT inputMode="numeric", tempting as it is when six of
            // the eight characters are digits: on a phone that opens a
            // keypad with no letters on it at all, and she could not
            // type the QB. The server accepts the six digits on their
            // own, so somebody who only wrote those down still gets in.
            placeholder="QB482913"
            className="min-h-12 rounded-xl border border-ink-300 bg-surface px-4 font-mono text-base uppercase"
          />
          <span className="text-xs text-text-muted">
            On the screen you saw when you booked, and in any message we
            have sent you about this trip.
          </span>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-text-strong">
            Phone number
          </span>
          <input
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            required
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="10 digit mobile number"
            className="min-h-12 rounded-xl border border-ink-300 bg-surface px-4 text-base"
          />
          <span className="text-xs text-text-muted">
            The number you booked with. Both have to match.
          </span>
        </label>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-13 w-full items-center justify-center rounded-full bg-magenta-600 px-7 font-semibold text-white shadow-brand transition-colors hover:bg-magenta-700 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {busy ? "Looking..." : "Find my booking"}
        </button>
      </form>

      {result?.state === "awaiting_first_payment" ? (
        <ContactNotice>
          We have not confirmed a payment on this booking yet, so there
          is no balance to pay here. If you have just paid your deposit,
          give us a little time to check it.
        </ContactNotice>
      ) : null}

      {result?.state === "closed" ? (
        <ContactNotice>
          This booking is not active, so it cannot take a payment.
          Please message Queen Bees and we will tell you where it stands.
        </ContactNotice>
      ) : null}

      {result?.state === "fully_paid" ? (
        <div className="rounded-2xl border border-leaf-300 bg-leaf-50 p-6">
          <h2 className="font-display text-2xl font-semibold text-ink-900">
            This booking is fully paid
          </h2>
          <p className="mt-2 text-sm text-text-strong">
            {result.booking.tripName}, {result.booking.departureDate}. You
            have paid {formatRupees(result.booking.amountPaidRupees)} and
            there is nothing left to pay.
          </p>
        </div>
      ) : null}

      {result?.state === "balance_due" ? (
        <BalancePaymentStep
          booking={result.booking}
          phone={phone.trim()}
          upiLink={result.upiLink}
          upiQrDataUrl={result.upiQrDataUrl}
        />
      ) : null}
    </div>
  );
}
