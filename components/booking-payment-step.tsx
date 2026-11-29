"use client";

import Image from "next/image";
import { useState } from "react";

import { formatRupees } from "@/lib/money";
import { CLAIMED_HOLD_HOURS } from "@/lib/constants";

// Step two of booking: pay, then tell us you paid.
//
// Its own file because it is a different job from collecting details,
// and because booking-form.tsx was already past two hundred lines.
//
// Nothing on this screen says confirmed, paid or booked. Nothing can:
// no money has been checked by anybody at this point, and a woman who
// reads this as a confirmation will arrive on departure day without a
// seat. That is the single most important thing about the wording here.

export function BookingPaymentStep({
  bookingRef,
  amountRupees,
  upiLink,
  upiQrDataUrl,
  onClaimed,
}: {
  bookingRef: string;
  amountRupees: number;
  upiLink: string;
  upiQrDataUrl: string;
  onClaimed: () => void;
}) {
  const [upiRef, setUpiRef] = useState("");
  const [payerName, setPayerName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleClaim(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const response = await fetch("/api/payments/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          bookingRef,
          upiRef: upiRef.trim(),
          payerName: payerName.trim() || undefined,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error ?? "We could not record that. Please try again.");
        setBusy(false);
        return;
      }

      onClaimed();
    } catch {
      setError("We could not reach us just then. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-magenta-200 bg-magenta-50 p-6 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-magenta-700">
          Pay to hold your seat
        </p>
        <p className="mt-2 font-display text-4xl font-semibold text-ink-900">
          {formatRupees(amountRupees)}
        </p>
        <p className="mt-3 text-sm text-text-muted">
          Your reference is{" "}
          <strong className="font-mono text-base text-ink-900">{bookingRef}</strong>.
          Please save it, you will need it if you message us.
        </p>
      </div>

      {/* A phone can open the UPI app directly; a desktop cannot, so it
          gets the same string as a QR to scan. Both are rendered and CSS
          picks, rather than sniffing the user agent. */}
      <div className="sm:hidden">
        <a
          href={upiLink}
          className="inline-flex min-h-13 w-full items-center justify-center rounded-full bg-magenta-600 px-7 font-semibold text-white no-underline shadow-brand"
        >
          Pay {formatRupees(amountRupees)} by UPI
        </a>
        <p className="mt-2 text-center text-sm text-text-muted">
          Opens GPay, PhonePe or Paytm
        </p>
      </div>

      <div className="hidden flex-col items-center sm:flex">
        <Image
          src={upiQrDataUrl}
          alt={`UPI QR code to pay ${formatRupees(amountRupees)}`}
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
            className="min-h-12 rounded-xl border border-ink-300 bg-surface px-4 text-base font-mono"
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
            className="min-h-12 rounded-xl border border-ink-300 bg-surface px-4 text-base"
          />
        </label>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-13 w-full items-center justify-center rounded-full bg-magenta-600 px-7 font-semibold text-white shadow-brand transition-colors hover:bg-magenta-700 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {busy ? "Sending..." : "I have paid"}
        </button>

        <p className="text-xs text-text-muted">
          Your seats are held while we check the payment, for up to{" "}
          {CLAIMED_HOLD_HOURS} hours.
        </p>
      </form>
    </div>
  );
}
