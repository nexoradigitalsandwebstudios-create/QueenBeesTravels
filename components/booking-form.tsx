"use client";

import { useState } from "react";

import { formatRupees } from "@/lib/money";
import { countPayingChildren } from "@/lib/booking-fare-preview";
import { PENDING_HOLD_MINUTES } from "@/lib/constants";
import { BookingHeldNotice } from "@/components/booking-held-notice";
import { BookingPaymentStep } from "@/components/booking-payment-step";
import {
  BookingChildrenFields,
  emptyChild,
  type BookingChild,
} from "@/components/booking-children-fields";

type BookingFormProps = {
  departureId: string;
  tripTitle: string;
  availableSeats: number;
  pricePerPerson: number;
  advancePerPerson: number;
  // Null means this departure does not take children. The whole
  // children section is then hidden rather than shown and refused.
  childPricePerPerson: number | null;
  childAdvancePerPerson: number | null;
};

// form -> working -> pay -> claimed. "pay" is the new middle: the
// booking exists and holds seats, and she has somewhere to pay but has
// not told us she has.
type Stage = "form" | "working" | "pay" | "claimed";

type PaymentRequest = {
  bookingRef: string;
  amountRupees: number;
  upiLink: string;
  upiQrDataUrl: string;
};

export function BookingForm(props: BookingFormProps) {
  const [stage, setStage] = useState<Stage>("form");
  const [error, setError] = useState<string | null>(null);
  const [bookingRef, setBookingRef] = useState<string | null>(null);
  const [paymentRequest, setPaymentRequest] = useState<PaymentRequest | null>(null);

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [travellerCount, setTravellerCount] = useState(1);
  const [travellerNames, setTravellerNames] = useState<string[]>([]);
  const [childRows, setChildRows] = useState<BookingChild[]>([]);
  const [specialRequests, setSpecialRequests] = useState("");

  const maxSeats = Math.min(props.availableSeats, 10);

  // Children are counted inside travellerCount, so the adults are what
  // is left. The same split the server does, for the same reason: the
  // price shown here has to match the price charged there.
  const childCount = childRows.length;
  const adultCount = travellerCount - childCount;

  const takesChildren =
    props.childPricePerPerson !== null && props.childAdvancePerPerson !== null;

  // Only the children who will actually be charged. Five and under
  // travels free, so the party size and the number of fares are no
  // longer the same number. countPayingChildren uses the same rule
  // the server will, which is the point of it living in lib.
  const payingChildCount = countPayingChildren(childRows);

  const advanceDue =
    props.advancePerPerson * adultCount +
    (props.childAdvancePerPerson ?? 0) * payingChildCount;
  const total =
    props.pricePerPerson * adultCount +
    (props.childPricePerPerson ?? 0) * payingChildCount;

  // Dropping the party size has to drop any children that no longer
  // fit, or the form would claim more children than travellers and the
  // server would refuse the booking with nothing on screen to explain
  // it. One adult always stays.
  function changeTravellerCount(nextCount: number) {
    setTravellerCount(nextCount);
    setChildRows((previous) => previous.slice(0, Math.max(nextCount - 1, 0)));
  }

  function changeChildCount(nextCount: number) {
    setChildRows((previous) => {
      const next = previous.slice(0, nextCount);
      while (next.length < nextCount) {
        next.push(emptyChild());
      }
      return next;
    });

    // A child is a traveller too. Asking for more children than the
    // party can hold beside one adult grows the party, rather than
    // leaving a form that looks filled in and is refused on submit.
    setTravellerCount((current) => Math.max(current, nextCount + 1));
  }

  function changeChild(index: number, child: BookingChild) {
    setChildRows((previous) => {
      const next = [...previous];
      next[index] = child;
      return next;
    });
  }

  function updateTravellerName(index: number, value: string) {
    setTravellerNames((previous) => {
      const next = [...previous];
      next[index] = value;
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setStage("working");

    try {
      // The body carries no money at all. The server reads the price
      // from the departure row; see app/api/bookings/route.ts.
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          departureId: props.departureId,
          customerName,
          phone,
          email,
          travellerCount,
          travellerNames: travellerNames
            .slice(0, Math.max(adultCount - 1, 0))
            .filter((name) => name.trim().length > 0),
          children: childRows.map((child) => ({
            name: child.name.trim(),
            age: child.age,
            gender: child.gender,
          })),
          specialRequests,
        }),
      });

      const created = await response.json();

      if (!response.ok) {
        setError(created.error ?? "Something went wrong. Please try again.");
        setStage("form");
        return;
      }

      setBookingRef(created.bookingRef);
      setPaymentRequest({
        bookingRef: created.bookingRef,
        amountRupees: created.amountDueRupees,
        upiLink: created.upiLink,
        upiQrDataUrl: created.upiQrDataUrl,
      });
      setStage("pay");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Something went wrong. Please try again.",
      );
      setStage("form");
    }
  }

  if (stage === "pay" && paymentRequest) {
    return (
      <BookingPaymentStep
        bookingRef={paymentRequest.bookingRef}
        amountRupees={paymentRequest.amountRupees}
        upiLink={paymentRequest.upiLink}
        upiQrDataUrl={paymentRequest.upiQrDataUrl}
        onClaimed={() => setStage("claimed")}
      />
    );
  }

  if (stage === "claimed" && bookingRef) {
    return <BookingHeldNotice bookingRef={bookingRef} />;
  }

  const busy = stage === "working";

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-clay-500 bg-clay-50 px-4 py-3 text-sm text-clay-700"
        >
          {error}
        </p>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-text-strong">Your name</span>
          <input
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            className="min-h-12 rounded-xl border border-ink-300 bg-surface px-4"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-text-strong">
            Mobile number
          </span>
          <input
            required
            inputMode="numeric"
            placeholder="10 digit number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="min-h-12 rounded-xl border border-ink-300 bg-surface px-4"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-text-strong">
            Email <span className="font-normal text-text-muted">(optional)</span>
          </span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-12 rounded-xl border border-ink-300 bg-surface px-4"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-text-strong">
            How many of you{" "}
            <span className="font-normal text-text-muted">
              (children included)
            </span>
          </span>
          <select
            value={travellerCount}
            onChange={(e) => changeTravellerCount(Number(e.target.value))}
            className="min-h-12 rounded-xl border border-ink-300 bg-surface px-4"
          >
            {Array.from({ length: maxSeats }, (_, index) => index + 1).map(
              (count) => (
                <option key={count} value={count}>
                  {count === 1 ? "Just me" : `${count} travellers`}
                </option>
              ),
            )}
          </select>
        </label>
      </div>

      {/* Shown as soon as the date takes children and there is room for
          an adult and a child, NOT once the party is already bigger
          than one. A mother booking herself and her daughter picks
          "Just me", thinking of herself, and would never have found
          this otherwise. Choosing children grows the party instead. */}
      {takesChildren && maxSeats > 1 ? (
        <BookingChildrenFields
          childRows={childRows}
          maxChildren={maxSeats - 1}
          onCountChange={changeChildCount}
          onChildChange={changeChild}
        />
      ) : null}

      {adultCount > 1 ? (
        <fieldset className="rounded-xl border border-border p-4">
          <legend className="px-2 text-sm font-semibold text-text-strong">
            Who is travelling with you
          </legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {Array.from({ length: adultCount - 1 }, (_, index) => (
              <input
                key={index}
                placeholder={`Traveller ${index + 2}`}
                value={travellerNames[index] ?? ""}
                onChange={(e) => updateTravellerName(index, e.target.value)}
                className="min-h-12 rounded-xl border border-ink-300 bg-surface px-4"
              />
            ))}
          </div>
        </fieldset>
      ) : null}

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-text-strong">
          Anything we should know{" "}
          <span className="font-normal text-text-muted">(optional)</span>
        </span>
        <textarea
          rows={3}
          value={specialRequests}
          onChange={(e) => setSpecialRequests(e.target.value)}
          className="rounded-xl border border-ink-300 bg-surface px-4 py-3"
        />
      </label>

      <div className="rounded-xl bg-ink-100 p-5">
        <p className="flex items-baseline justify-between">
          <span className="text-text-muted">Trip total</span>
          <span className="font-display text-lg font-semibold">
            {formatRupees(total)}
          </span>
        </p>
        <p className="mt-2 flex items-baseline justify-between border-t border-border pt-2">
          <span className="font-semibold text-text-strong">Pay now to hold</span>
          <span className="font-display text-2xl font-semibold text-magenta-700">
            {formatRupees(advanceDue)}
          </span>
        </p>
        <p className="mt-2 text-xs text-text-muted">
          The rest is payable to us before the trip. Your seats are held for{" "}
          {PENDING_HOLD_MINUTES} minutes while you pay.
        </p>
      </div>

      <button
        type="submit"
        disabled={busy}
        className="inline-flex min-h-13 w-full items-center justify-center rounded-full bg-magenta-600 px-7 font-semibold text-white shadow-brand transition-colors hover:bg-magenta-700 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {busy ? "Opening payment..." : `Pay ${formatRupees(advanceDue)} and hold my seat`}
      </button>
    </form>
  );
}
