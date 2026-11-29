// Reading the payment verification queue.
//
// This is the screen the client lives in now. Every row is a customer
// saying she has paid and nobody having checked yet, so a backlog here
// is women sitting on unconfirmed seats.
//
// Everything returned is customer data. Admin screens only.

import "server-only";

import { prisma } from "@/lib/prisma";
import type { PaymentStatus } from "@/generated/prisma/client";

export const PAYMENT_STATUS_FILTERS = [
  "claimed",
  "verified",
  "rejected",
] as const;

export type AdminPaymentFilters = {
  // Matches a booking reference, a phone number or a UTR.
  search: string | null;
  status: string | null;
};

export const EMPTY_PAYMENT_FILTERS: AdminPaymentFilters = {
  search: null,
  status: null,
};

export async function getAdminPayments(
  filters: AdminPaymentFilters = EMPTY_PAYMENT_FILTERS,
) {
  const search = filters.search?.trim();

  // Default to the queue: what nobody has checked yet.
  const status = PAYMENT_STATUS_FILTERS.includes(
    filters.status as (typeof PAYMENT_STATUS_FILTERS)[number],
  )
    ? (filters.status as PaymentStatus)
    : "claimed";

  return prisma.payment.findMany({
    where: {
      status,
      ...(search
        ? {
            OR: [
              { upiRef: { contains: search, mode: "insensitive" as const } },
              { payerName: { contains: search, mode: "insensitive" as const } },
              {
                booking: {
                  OR: [
                    { bookingRef: { contains: search, mode: "insensitive" as const } },
                    { phone: { contains: search } },
                    { customerName: { contains: search, mode: "insensitive" as const } },
                  ],
                },
              },
            ],
          }
        : {}),
    },
    // Oldest first: the longest somebody has been waiting is the thing
    // most worth doing next.
    orderBy: { claimedAt: "asc" },
    select: {
      id: true,
      amount: true,
      amountReceived: true,
      status: true,
      method: true,
      upiRef: true,
      payerName: true,
      claimedAt: true,
      verifiedBy: true,
      verifiedAt: true,
      rejectedReason: true,
      booking: {
        select: {
          bookingRef: true,
          customerName: true,
          phone: true,
          travellerCount: true,
          totalAmount: true,
          amountPaid: true,
          status: true,
          departure: {
            select: {
              startDate: true,
              trip: { select: { title: true } },
            },
          },
        },
      },
    },
  });
}

export type AdminPayment = Awaited<ReturnType<typeof getAdminPayments>>[number];

export async function getPaymentStatusCounts() {
  const grouped = await prisma.payment.groupBy({
    by: ["status"],
    _count: true,
  });

  const counts: Record<string, number> = {};
  for (const row of grouped) {
    counts[row.status] = row._count;
  }
  return counts;
}
