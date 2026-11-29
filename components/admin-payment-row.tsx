"use client";

import { useState } from "react";

import { formatRupees } from "@/lib/money";
import {
  rejectPaymentAction,
  verifyPaymentAction,
  type ActionResult,
} from "@/lib/admin-payment-actions";
import type { AdminPayment } from "@/lib/admin-payments";

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

// "3 hours ago" beats a timestamp here: the queue is sorted by how long
// somebody has been waiting, and that is the number the client acts on.
function waitingFor(since: Date): string {
  const minutes = Math.round((Date.now() - since.getTime()) / 60000);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  return `${Math.round(hours / 24)} days ago`;
}

export function AdminPaymentRow({ payment }: { payment: AdminPayment }) {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);

  async function run(action: (data: FormData) => Promise<ActionResult>, data: FormData) {
    setBusy(true);
    setResult(await action(data));
    setBusy(false);
  }

  const booking = payment.booking;

  return (
    <li className="border-b border-border p-4 last:border-0">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-sm font-semibold text-ink-900">
            {booking.bookingRef}
          </p>
          <p className="mt-1 font-semibold text-ink-900">{booking.customerName}</p>
          <a
            href={`tel:${booking.phone}`}
            className="inline-flex min-h-11 items-center font-semibold text-magenta-700 no-underline hover:underline"
          >
            {booking.phone}
          </a>
          <p className="text-sm text-text-muted">
            {booking.departure.trip.title} &middot;{" "}
            {formatDate(booking.departure.startDate)} &middot;{" "}
            {booking.travellerCount} seat(s)
          </p>
        </div>

        <div className="text-sm">
          <p className="font-display text-lg font-semibold text-ink-900">
            {formatRupees(payment.amount)}
          </p>
          <p className="text-text-muted">expected</p>
          {/* The UTR is the thing she matches against the statement, so
              it is monospaced and never truncated. */}
          <p className="mt-2 break-all font-mono text-xs text-ink-900">
            {payment.upiRef ?? "no UTR"}
          </p>
          {payment.payerName ? (
            <p className="text-xs text-text-muted">paid by {payment.payerName}</p>
          ) : null}
          <p className="mt-1 text-xs text-text-muted">
            claimed {waitingFor(payment.claimedAt)}
          </p>
        </div>
      </div>

      {result ? (
        <p
          role="status"
          className={`mt-3 rounded-xl px-4 py-2 text-sm ${
            result.ok
              ? "border border-leaf-300 bg-leaf-50 text-leaf-700"
              : "border border-clay-500 bg-clay-50 text-clay-700"
          }`}
        >
          {result.ok ? result.message : result.error}
        </p>
      ) : null}

      {payment.status === "claimed" ? (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <form
            action={(data) => run(verifyPaymentAction, data)}
            className="flex flex-wrap items-end gap-2"
          >
            <input type="hidden" name="paymentId" value={payment.id} />
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-muted">
                Amount actually received
              </span>
              {/* Pre-filled with what we asked for, but editable and
                  deliberately not read-only: several UPI apps let the
                  payer change the figure, so the statement is the only
                  authority. */}
              <input
                type="number"
                name="amountReceived"
                min={0}
                defaultValue={payment.amount}
                required
                className="min-h-11 w-40 rounded-lg border border-ink-300 bg-surface px-3 text-base sm:text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-11 items-center rounded-full bg-leaf-700 px-5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy ? "Working" : "Verify"}
            </button>
          </form>

          {rejecting ? (
            <form
              action={(data) => run(rejectPaymentAction, data)}
              className="flex flex-wrap items-end gap-2"
            >
              <input type="hidden" name="paymentId" value={payment.id} />
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-text-muted">
                  Why
                </span>
                <input
                  name="rejectedReason"
                  required
                  placeholder="No such payment on the statement"
                  className="min-h-11 w-64 rounded-lg border border-ink-300 bg-surface px-3 text-base sm:text-sm"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-11 items-center rounded-full bg-clay-600 px-5 text-sm font-semibold text-white disabled:opacity-60"
              >
                Confirm reject
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setRejecting(true)}
              className="inline-flex min-h-11 items-center text-sm font-semibold text-text-muted underline hover:text-clay-700"
            >
              Reject
            </button>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-text-muted">
          {payment.status === "verified"
            ? `Verified${payment.verifiedBy ? ` by ${payment.verifiedBy}` : ""}${
                payment.amountReceived !== null
                  ? `, ${formatRupees(payment.amountReceived)} received`
                  : ""
              }`
            : `Rejected: ${payment.rejectedReason ?? "no reason given"}`}
        </p>
      )}
    </li>
  );
}
