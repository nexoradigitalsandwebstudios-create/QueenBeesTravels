"use client";

import { useState } from "react";

import { formatRupees } from "@/lib/money";
import {
  recordAdminPaymentAction,
  type ActionResult,
} from "@/lib/admin-payment-actions";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/constants";
import type { AdminBooking } from "@/lib/admin-bookings";

// Everything about money on one booking: what has been paid so far, and
// a way to record what arrives next.
//
// Its own file because admin-booking-row.tsx was already doing enough,
// and because this is the part the client opens when a customer rings
// up disputing what she paid. It needs to read as a statement.

const FIELD_CLASS =
  "min-h-11 w-full rounded-lg border border-ink-300 bg-surface px-3 text-base sm:text-sm";

function formatWhen(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function AdminBookingPayments({ booking }: { booking: AdminBooking }) {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const balanceDue = booking.totalAmount - booking.amountPaid;
  const canTakeMoney =
    balanceDue > 0 &&
    booking.status !== "cancelled" &&
    booking.status !== "expired";

  async function handleSubmit(formData: FormData) {
    setBusy(true);
    const outcome = await recordAdminPaymentAction(formData);
    setResult(outcome);
    setBusy(false);
    if (outcome.ok) {
      setOpen(false);
    }
  }

  // Oldest first, so it reads down the page like a statement rather
  // than newest-first like a feed.
  const history = [...booking.payments].sort(
    (left, right) => left.claimedAt.getTime() - right.claimedAt.getTime(),
  );

  return (
    <div>
      <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">
        Payment
      </h3>
      <p className="mt-2">
        {formatRupees(booking.amountPaid)} of{" "}
        {formatRupees(booking.totalAmount)}
        {balanceDue > 0 ? (
          <span className="text-text-muted">
            {" "}
            &middot; {formatRupees(balanceDue)} due
          </span>
        ) : null}
      </p>

      {history.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {history.map((payment) => (
            <li
              key={payment.id}
              className="rounded-lg bg-ink-50 px-3 py-2 text-sm"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-semibold text-ink-900">
                  {formatRupees(payment.amountReceived ?? payment.amount)}
                  <span className="ml-2 font-normal text-text-muted">
                    {PAYMENT_METHOD_LABELS[payment.method]}
                  </span>
                </span>
                <span
                  className={
                    payment.status === "verified"
                      ? "text-xs font-semibold text-leaf-700"
                      : payment.status === "rejected"
                        ? "text-xs font-semibold text-clay-700"
                        : "text-xs font-semibold text-text-muted"
                  }
                >
                  {PAYMENT_STATUS_LABELS[payment.status]}
                </span>
              </div>
              <p className="text-xs text-text-muted">
                {formatWhen(payment.claimedAt)}
                {payment.upiRef ? ` · ${payment.upiRef}` : ""}
              </p>
              {/* Who said yes to this money, which is the first thing
                  anybody asks when a payment is disputed. */}
              {payment.verifiedBy ? (
                <p className="text-xs text-text-muted">
                  verified by {payment.verifiedBy}
                </p>
              ) : null}
              {payment.note ? (
                <p className="text-xs text-text-muted">{payment.note}</p>
              ) : null}
              {payment.rejectedReason ? (
                <p className="text-xs text-clay-700">
                  {payment.rejectedReason}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-text-muted">No payments yet</p>
      )}

      {result ? (
        <p
          role="status"
          className={`mt-3 rounded-xl px-3 py-2 text-sm ${
            result.ok
              ? "border border-leaf-300 bg-leaf-50 text-leaf-700"
              : "border border-clay-500 bg-clay-50 text-clay-700"
          }`}
        >
          {result.ok ? result.message : result.error}
        </p>
      ) : null}

      {canTakeMoney ? (
        open ? (
          <form action={handleSubmit} className="mt-3 grid gap-2">
            <input type="hidden" name="bookingRef" value={booking.bookingRef} />

            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-muted">
                Amount received (up to {formatRupees(balanceDue)})
              </span>
              <input
                type="number"
                name="amountReceived"
                min={1}
                max={balanceDue}
                defaultValue={balanceDue}
                required
                className={FIELD_CLASS}
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-muted">How</span>
              <select name="method" defaultValue="cash" className={FIELD_CLASS}>
                {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-muted">
                Reference (optional)
              </span>
              <input name="reference" className={`${FIELD_CLASS} font-mono`} />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-muted">
                Note (optional)
              </span>
              <input
                name="note"
                placeholder="Collected at pickup point"
                className={FIELD_CLASS}
              />
            </label>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-11 items-center rounded-full bg-leaf-700 px-5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {busy ? "Recording" : "Record it"}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex min-h-11 items-center text-sm font-semibold text-text-muted underline"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-3 inline-flex min-h-11 items-center rounded-full border border-ink-300 px-4 text-sm font-semibold text-text-strong"
          >
            Record payment
          </button>
        )
      ) : null}
    </div>
  );
}
