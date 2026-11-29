// Who gets paid.
//
// Server-only, and the single place the payee is read. RULE 2: the
// payee comes from the environment and nowhere else. Never from a
// request, never hardcoded, never assembled in the browser.
//
// Kept apart from lib/upi.ts so that the string building stays pure and
// runnable from a script, while this half can never reach a client
// bundle.

import "server-only";

import { buildUpiLink, buildUpiQrDataUrl } from "@/lib/upi";

function readPayee() {
  const payeeVpa = process.env.UPI_PAYEE_VPA ?? "";
  const payeeName = process.env.UPI_PAYEE_NAME ?? "";

  if (!payeeVpa || payeeVpa.includes("REPLACE_ME")) {
    throw new Error(
      "UPI_PAYEE_VPA is not set, or is still the placeholder. Put the client's real UPI id in .env: every customer's money goes to whatever this says.",
    );
  }

  return { payeeVpa, payeeName };
}

// Both halves of the payment screen, built together because they are
// always wanted together and the QR is just the link in another shape.
export async function buildPaymentRequest(params: {
  amountRupees: number;
  bookingRef: string;
}): Promise<{ upiLink: string; upiQrDataUrl: string }> {
  const { payeeVpa, payeeName } = readPayee();

  const upiLink = buildUpiLink({
    payeeVpa,
    payeeName,
    amountRupees: params.amountRupees,
    bookingRef: params.bookingRef,
  });

  return { upiLink, upiQrDataUrl: await buildUpiQrDataUrl(upiLink) };
}
