// Building a UPI deep link, and a QR code of the same string.
//
// Pure on purpose: everything here is arguments in, string out. No
// environment, no secrets, no database. That is what lets a plain
// script print a link for somebody to scan with a real phone, which is
// the only way to find out whether GPay actually likes it.
//
// Looking up WHO gets paid is a separate, server-only job. See
// lib/upi-payee.ts. Same split the Razorpay signature code used before
// it: the maths somewhere testable, the secret lookup somewhere safe.

import QRCode from "qrcode";

export type UpiLinkParts = {
  // The payee. Read from the environment by the caller, NEVER from a
  // request: a payee a visitor can influence is a payee an attacker
  // can choose, and the money is real.
  payeeVpa: string;
  payeeName: string;
  // Whole rupees, as everything in this codebase is.
  amountRupees: number;
  bookingRef: string;
};

// UPI wants the amount with two decimal places. This is the ONLY place
// in the project where money stops being an integer, and it stops being
// one for the length of one string.
function formatAmount(amountRupees: number): string {
  if (!Number.isInteger(amountRupees) || amountRupees < 1) {
    throw new Error(
      `Refusing to build a UPI link for ${amountRupees}. Money is whole rupees here, and an amount below one rupee means a price was computed wrongly.`,
    );
  }
  return amountRupees.toFixed(2);
}

// NOT URLSearchParams. It encodes a space as "+", which is correct for
// a form body and wrong here: several UPI apps show the "+" to the
// customer or drop the parameter, so a payee name with a space in it
// comes out mangled in the app that is about to take her money.
// encodeURIComponent gives %20, which every app handles.
function query(pairs: [string, string][]): string {
  return pairs
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&");
}

export function buildUpiLink(parts: UpiLinkParts): string {
  const { payeeVpa, payeeName, amountRupees, bookingRef } = parts;

  if (!payeeVpa || !payeeVpa.includes("@")) {
    throw new Error(
      `UPI_PAYEE_VPA is "${payeeVpa}", which is not a UPI id. Set it in .env; the money goes wherever this points.`,
    );
  }
  if (!payeeName.trim()) {
    throw new Error("UPI_PAYEE_NAME is empty. Set it in .env.");
  }

  // tn is the note the customer sees, tr is the reference the bank
  // carries. Both get the booking reference, because the two are
  // handled inconsistently across apps and an admin matching a bank
  // statement to a booking needs it to survive in at least one of them.
  return `upi://pay?${query([
    ["pa", payeeVpa],
    ["pn", payeeName],
    ["am", formatAmount(amountRupees)],
    ["cu", "INR"],
    ["tn", `Queen Bees ${bookingRef}`],
    ["tr", bookingRef],
  ])}`;
}

// The same string as a scannable PNG, inline, so the payment page needs
// no image route and no file on disk.
export async function buildUpiQrDataUrl(upiLink: string): Promise<string> {
  return QRCode.toDataURL(upiLink, {
    // M survives a phone camera at an angle on a slightly dim screen,
    // which is the realistic case, without making the code dense.
    errorCorrectionLevel: "M",
    margin: 2,
    width: 320,
  });
}
