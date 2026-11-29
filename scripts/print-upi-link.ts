// Prints a UPI link and writes its QR to a PNG, so a real phone can
// test it before anything is built on top.
//
//     npm run upi:sample
//     npm run upi:sample -- 2500 QB482913
//
// Scan the PNG, or tap the link on the phone itself, and check that the
// app opens with the right payee and the right amount. Nothing else in
// this project can tell you whether GPay likes the string.

import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

import { buildUpiLink, buildUpiQrDataUrl } from "../lib/upi";

async function main() {
  const amountRupees = Number(process.argv[2] ?? 1500);
  const bookingRef = process.argv[3] ?? "QB482913";

  const payeeVpa = process.env.UPI_PAYEE_VPA ?? "";
  const payeeName = process.env.UPI_PAYEE_NAME ?? "Queen Bees Travels";

  if (!payeeVpa || payeeVpa.includes("REPLACE_ME")) {
    console.log(
      "UPI_PAYEE_VPA is still the placeholder, so this link cannot be paid.\nPut the client's real UPI id in .env and run this again.\nThe shape below is still exactly what the site will produce.\n",
    );
  }

  const link = buildUpiLink({
    payeeVpa: payeeVpa || "REPLACE_ME@okicici",
    payeeName,
    amountRupees,
    bookingRef,
  });

  console.log(`payee    ${payeeVpa || "(unset)"}  "${payeeName}"`);
  console.log(`amount   ${amountRupees} rupees -> am=${amountRupees.toFixed(2)}`);
  console.log(`ref      ${bookingRef}\n`);
  console.log(link);

  const dataUrl = await buildUpiQrDataUrl(link);
  const png = Buffer.from(dataUrl.split(",")[1], "base64");
  const file = path.join(os.tmpdir(), `upi-${bookingRef}.png`);
  fs.writeFileSync(file, png);
  console.log(`\nQR written to ${file}`);
}

main().catch((error) => {
  console.error("failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
