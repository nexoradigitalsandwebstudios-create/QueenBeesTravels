import { formatRupees } from "@/lib/money";
import { AdminBookingPayments } from "@/components/admin-booking-payments";
import { BOOKING_STATUS_LABELS } from "@/lib/constants";
import type { AdminBooking } from "@/lib/admin-bookings";

// Colour carries meaning here, so it is paired with the word itself
// rather than used alone: a status nobody can read is not a status.
const STATUS_STYLES: Record<string, string> = {
  pending: "bg-gold-100 text-gold-700",
  confirmed: "bg-leaf-100 text-leaf-700",
  cancelled: "bg-ink-200 text-ink-700",
  expired: "bg-ink-200 text-ink-700",
  refunded: "bg-clay-100 text-clay-700",
};

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function AdminBookingRow({ booking }: { booking: AdminBooking }) {
  const balance = booking.totalAmount - booking.amountPaid;

  return (
    <details className="group border-b border-border last:border-0">
      <summary className="grid cursor-pointer list-none grid-cols-2 items-center gap-x-4 gap-y-1 px-4 py-4 marker:hidden hover:bg-ink-50 sm:grid-cols-[9rem_1fr_11rem_7rem_6rem]">
        <span className="font-mono text-sm font-semibold text-ink-900">
          {booking.bookingRef}
        </span>

        <span className="col-span-2 sm:col-span-1">
          <span className="block font-semibold text-ink-900">
            {booking.customerName}
          </span>
          <span className="block text-sm text-text-muted">
            {booking.departure.trip.title}
          </span>
        </span>

        {/* Both dates, labelled. The list is ordered by when the
            booking came in, and until this showed that date the only
            one on screen was the departure, so a correctly sorted list
            read as though it were in no order at all. "What came in
            today?" is the question this screen is opened for. */}
        <span className="text-sm">
          <span className="block text-text-muted">
            Departs {formatDate(booking.departure.startDate)}
          </span>
          <span className="block text-xs text-text-muted">
            Booked {formatDate(booking.createdAt)}
          </span>
        </span>

        <span className="text-sm">
          <span className="block font-semibold text-ink-900">
            {formatRupees(booking.amountPaid)}
          </span>
          {balance > 0 ? (
            <span className="block text-xs text-text-muted">
              {formatRupees(balance)} due
            </span>
          ) : null}
        </span>

        <span
          className={`justify-self-start rounded-full px-3 py-1 text-xs font-semibold ${
            STATUS_STYLES[booking.status] ?? "bg-ink-200 text-ink-700"
          }`}
        >
          {BOOKING_STATUS_LABELS[booking.status] ?? booking.status}
        </span>
      </summary>

      <div className="grid gap-5 bg-ink-50 px-4 py-5 text-sm sm:grid-cols-3">
        <div>
          <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">
            Contact
          </h3>
          <p className="mt-2">
            {/* inline-flex and a minimum height, because this is a
                phone link the client taps to ring a customer while she
                is standing at a pickup point. As plain text it was 18px
                tall, which is a miss more often than a hit. */}
            <a
              href={`tel:${booking.phone}`}
              className="inline-flex min-h-11 items-center font-semibold text-magenta-700 no-underline hover:underline"
            >
              {booking.phone}
            </a>
          </p>
          {booking.email ? (
            <p className="text-text-muted">{booking.email}</p>
          ) : null}
          <p className="mt-2 text-text-muted">
            Booked {formatDate(booking.createdAt)}
          </p>
        </div>

        <div>
          <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">
            Travellers ({booking.travellerCount})
          </h3>
          {booking.travellerNames.length > 0 ? (
            <ul className="mt-2 space-y-0.5">
              {booking.travellerNames.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-text-muted">No names given</p>
          )}
          {/* Named individually, with ages, because the client checks
              these off at the pickup point and a bare count of three
              children tells her nothing useful there. */}
          {booking.children.length > 0 ? (
            <div className="mt-3">
              <h4 className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">
                Children ({booking.childCount})
              </h4>
              <ul className="mt-2 space-y-0.5">
                {booking.children.map((child) => (
                  <li key={child.id}>
                    {child.name}{" "}
                    <span className="text-text-muted">
                      &middot; {child.age}{" "}
                      {child.age === 1 ? "year" : "years"} &middot;{" "}
                      {child.gender === "girl" ? "Girl" : "Boy"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {booking.specialRequests ? (
            <p className="mt-2 text-text-muted">
              Note: {booking.specialRequests}
            </p>
          ) : null}
        </div>

        <div>
          <AdminBookingPayments booking={booking} />
          {booking.adminNotes ? (
            <p className="mt-2 text-text-muted">{booking.adminNotes}</p>
          ) : null}
        </div>
      </div>
    </details>
  );
}
