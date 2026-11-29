"use client";

import { useState } from "react";

import {
  recordAdminPaymentAction,
  type ActionResult,
} from "@/lib/admin-payment-actions";
import { PAYMENT_METHOD_LABELS } from "@/lib/constants";

// Recording money that did not come through the website.
//
// The balance before a trip, cash at the pickup point, a bank transfer
// somebody made without using the booking page. The claim route only
// accepts a booking that is still `pending`, so without this there was
// no way to take a second payment at all.
//
// Collapsed by default. The queue below is the job; this is the
// occasional exception, and a form sitting open above the work would
// push the queue off the screen every day to serve the rare case.

const FIELD_CLASS =
  "min-h-11 w-full rounded-lg border border-ink-300 bg-surface px-3 text-base sm:text-sm";

export function AdminRecordPayment() {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(formData: FormData) {
    setBusy(true);
    const outcome = await recordAdminPaymentAction(formData);
    setResult(outcome);
    setBusy(false);
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-6 inline-flex min-h-11 items-center rounded-full border border-ink-300 px-5 text-sm font-semibold text-text-strong transition-colors hover:border-magenta-300"
      >
        Record a payment taken elsewhere
      </button>
    );
  }

  return (
    <section
      aria-label="Record a payment"
      className="mt-6 rounded-2xl border border-border bg-surface p-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink-900">
            Record a payment
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            For a balance, cash at the pickup point, or a transfer made
            without using the booking page. It goes into the queue below
            to verify, like any other payment.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-text-muted underline"
        >
          Close
        </button>
      </div>

      {result ? (
        <p
          role="status"
          className={`mt-4 rounded-xl px-4 py-2 text-sm ${
            result.ok
              ? "border border-leaf-300 bg-leaf-50 text-leaf-700"
              : "border border-clay-500 bg-clay-50 text-clay-700"
          }`}
        >
          {result.ok ? result.message : result.error}
        </p>
      ) : null}

      <form action={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-5">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-muted">
            Booking reference
          </span>
          <input
            name="bookingRef"
            required
            placeholder="QB482913"
            className={`${FIELD_CLASS} font-mono`}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-muted">
            Amount received
          </span>
          <input
            type="number"
            name="amountReceived"
            min={1}
            required
            className={FIELD_CLASS}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-muted">How</span>
          <select name="method" defaultValue="upi" className={FIELD_CLASS}>
            {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-muted">
            Reference (if any)
          </span>
          {/* Optional because cash has no reference. When it is given it
              still has to be a real one: the uniqueness of this column
              is what stops a payment being claimed twice, and filling
              it with made-up numbers would quietly ruin that. */}
          <input
            name="reference"
            inputMode="numeric"
            placeholder="12 digits"
            className={`${FIELD_CLASS} font-mono`}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-muted">
            Note
          </span>
          <input
            name="note"
            placeholder="Collected at pickup"
            className={FIELD_CLASS}
          />
        </label>

        <div className="sm:col-span-5">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 items-center rounded-full bg-magenta-600 px-5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Recording" : "Record it"}
          </button>
        </div>
      </form>
    </section>
  );
}
