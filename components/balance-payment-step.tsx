"use client";

import Image from "next/image";
import { useState } from "react";

import { formatRupees } from "@/lib/money";
// `import type`, and the keyword is load-bearing. lib/balance-lookup
// is marked `server-only`, so a value import of it from this "use
// client" file would be a build error. A type import is erased before
// the bundler sees it. Do not drop the word to tidy the line up.
import type { BalanceBookingView } from "@/lib/balance-lookup";

// Step two of paying a balance: what is owed, how to pay it, and the
// UTR box.
//
// Its own file for the same reason booking-payment-step.tsx is split
// out of booking-form.tsx, and it is the same split: one file collects
// what identifies her, this one takes the money. balance-lookup-form
// was past three hundred and fifty lines with both in it.
//
// Nothing here says paid, confirmed or settled. Nothing can: no human
// has looked at a bank statement at this point, and a woman who reads
// it as settled will think her balance is cleared when it is not.

export function BalancePaymentStep({
  booking,
  phone,
  upiLink,
  upiQrDataUrl,
}: {
  booking: BalanceBookingView;
  // Sent AGAIN with the claim. There is no session, so this request
  // has to prove who it is on its own; the server trusts nothing from
  // the lookup that produced this screen.
  phone: string;
  upiLink: string;
  upiQrDataUrl: string;
}) {
  const [upiRef, setUpiRef] = useState("");
  const [payerName, setPayerName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [claimed, setClaimed] = useState(false);

  async function handleClaim(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const response = await fetch("/api/payments/claim-balance", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          bookingRef: booking.bookingRef,
          phone,
          upiRef: upiRef.trim(),
          payerName: payerName.trim() || undefined,
        }),
      });
      const body = await response.json();

      if (!response.ok) {
        setError(body.error ?? "We could not record that. Please try again.");
        setBusy(false);
        return;
      }

      setClaimed(true);
    } catch {
      setError("We could not reach us just then. Please try again.");
      setBusy(false);
    }
  }

  if (claimed) {
    return (
      <div className="rounded-2xl border border-leaf-300 bg-leaf-50 p-6">
        <h2 className="font-display text-2xl font-semibold text-ink-900">
          Thank you, we have your reference
        </h2>
        <p className="mt-2 text-sm text-text-strong">
          We will check it against our bank statement and update your
          booking. If anything does not match we will message you on the
          number you booked with.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-magenta-200 bg-magenta-50 p-6 text-center">
        <p className="font-display text-xl font-semibold text-ink-900">
          {booking.tripName}
        </p>
        <p className="mt-1 text-sm text-text-muted">
          Departing {booking.departureDate}
        </p>

        <dl className="mt-5 grid grid-cols-2 gap-4 text-left">
          <div>
            <dt className="text-xs uppercase tracking-[0.12em] text-text-muted">
              Paid so far
            </dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-ink-900">
              {formatRupees(booking.amountPaidRupees)}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-[0.12em] text-magenta-700">
              Balance due
            </dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-magenta-700">
              {formatRupees(booking.balanceDueRupees)}
            </dd>
          </div>
        </dl>

        <p className="mt-5 text-sm text-text-muted">
          Your reference is{" "}
          <strong className="font-mono text-base text-ink-900">
            {booking.bookingRef}
          </strong>
        </p>
      </div>

      {/* A phone can open the UPI app; a desktop cannot, so it gets the
          same string as a QR. Both are rendered and CSS picks, rather
          than sniffing the user agent. */}
      <div className="sm:hidden">
        <a
          href={upiLink}
          className="inline-flex min-h-13 w-full items-center justify-center rounded-full bg-magenta-600 px-7 font-semibold text-white no-underline shadow-brand"
        >
          Pay {formatRupees(booking.balanceDueRupees)} by UPI
        </a>
        <p className="mt-2 text-center text-sm text-text-muted">
          Opens GPay, PhonePe or Paytm
        </p>
      </div>

      <div className="hidden flex-col items-center sm:flex">
        <Image
          src={upiQrDataUrl}
          alt={`UPI QR code to pay ${formatRupees(booking.balanceDueRupees)}`}
          width={220}
          height={220}
          unoptimized
          className="rounded-xl border border-border bg-white p-2"
        />
        <p className="mt-2 text-sm text-text-muted">
          Scan with GPay, PhonePe or Paytm
        </p>
      </div>

      <form onSubmit={handleClaim} className="space-y-4 rounded-2xl border border-border p-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink-900">
            Once you have paid
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Enter the 12 digit UPI reference number from your payment. In
            GPay, open the payment and tap it to see the transaction
            details; it is the long number next to &ldquo;UPI transaction
            ID&rdquo;.
          </p>
        </div>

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
            UPI reference number
          </span>
          <input
            value={upiRef}
            onChange={(event) => setUpiRef(event.target.value)}
            inputMode="numeric"
            placeholder="12 digits"
            required
            autoComplete="off"
            className="min-h-12 rounded-xl border border-ink-300 bg-surface px-4 font-mono text-base"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-text-strong">
            Name on the payment{" "}
            <span className="font-normal text-text-muted">
              (optional, if someone else paid)
            </span>
          </span>
          <input
            value={payerName}
            onChange={(event) => setPayerName(event.target.value)}
            autoComplete="off"
            className="min-h-12 rounded-xl border border-ink-300 bg-surface px-4 text-base"
          />
        </label>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-13 w-full items-center justify-center rounded-full bg-magenta-600 px-7 font-semibold text-white shadow-brand transition-colors hover:bg-magenta-700 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {busy ? "Sending..." : "I have paid the balance"}
        </button>
      </form>
    </div>
  );
}
