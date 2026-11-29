// The screen a woman sees after she has told us she paid.
//
// Its own file because the WORDING is the feature. Everything here is
// chosen so that she does not read it as a confirmation: she has paid,
// but nobody has checked the bank yet, and a woman who stops paying
// attention at this point can arrive on departure day without a seat.
//
// If you are editing this, the words "confirmed", "booked" and "paid"
// are not available to you.

export function BookingHeldNotice({ bookingRef }: { bookingRef: string }) {
  return (
    <div className="rounded-2xl border border-gold-200 bg-gold-50 p-6">
      <h2 className="text-2xl text-ink-900">Thank you, your seat is held</h2>
      <p className="mt-3 text-text">
        Your booking reference is{" "}
        <strong className="font-display text-xl">{bookingRef}</strong>. Keep
        it somewhere safe, and quote it if you message us.
      </p>
      <p className="mt-3 text-text">
        Queen Bees will check your payment against the bank and confirm
        your seat. We will message you on WhatsApp once that is done.
      </p>
      <p className="mt-3 text-sm text-text-muted">
        Your seat is <strong>not confirmed yet</strong>. Please wait for
        our message before making travel plans. If you have not heard
        from us within a day, message us with that reference.
      </p>
    </div>
  );
}
