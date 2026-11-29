// What a booking request is allowed to contain, and what it means.
//
// THE AMOUNT IS NEVER READ FROM THE REQUEST. The schema below has no
// field for one, so an amount in the body is silently dropped rather
// than trusted. That is rule 1 expressed as a shape: the browser says
// which departure and how many people, and the server looks up what
// that costs.
//
// Split out of app/api/bookings/route.ts so the route is about the
// transaction and this is about the request. Both were past two
// hundred lines together.

import { z } from "zod";

import { MAX_CHILD_AGE } from "@/lib/constants";

export const MAX_TRAVELLERS_PER_BOOKING = 10;

const bookingRequestSchema = z.object({
  departureId: z.string().min(1, "departureId is required"),
  customerName: z.string().trim().min(2, "Please enter your name").max(120),
  // Indian mobile numbers, with or without +91. Kept deliberately loose:
  // rejecting a real customer's number is more expensive than accepting
  // an odd one the client can ring and check.
  phone: z
    .string()
    .trim()
    .regex(/^(\+?91[\s-]?)?[6-9]\d{9}$/, "Enter a 10 digit mobile number"),
  email: z.union([z.string().trim().email(), z.literal("")]).optional(),
  travellerCount: z.coerce
    .number()
    .int()
    .min(1, "At least one traveller")
    .max(MAX_TRAVELLERS_PER_BOOKING),
  travellerNames: z.array(z.string().trim().min(1)).max(
    MAX_TRAVELLERS_PER_BOOKING,
  ),
  // One entry per child. travellerCount above is EVERY body on the
  // coach, adults and children together, so the number of children is
  // this array's length and never a separate number the request could
  // disagree with itself about.
  children: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Please enter the child's name").max(120),
        age: z.coerce
          .number()
          .int()
          .min(0)
          .max(MAX_CHILD_AGE, `A child is ${MAX_CHILD_AGE} or under`),
        gender: z.enum(["girl", "boy"]),
      }),
    )
    .max(MAX_TRAVELLERS_PER_BOOKING)
    .default([]),
  specialRequests: z.string().trim().max(1000).optional(),
});

export type BookingRequest = z.infer<typeof bookingRequestSchema>;

export type ParsedBookingRequest =
  | {
      ok: true;
      input: BookingRequest;
      // Derived once, here, so the seat maths and the pricing can never
      // be handed two numbers that disagree with each other.
      adultCount: number;
      childCount: number;
    }
  | { ok: false; error: string; issues?: unknown };

function isDevelopment() {
  return process.env.NODE_ENV !== "production";
}

export function parseBookingRequest(body: unknown): ParsedBookingRequest {
  const parsed = bookingRequestSchema.safeParse(body);

  if (!parsed.success) {
    console.warn("[booking] validation failed:", parsed.error.issues);
    return {
      ok: false,
      error: "Please check the details and try again.",
      // Validation detail only in development. In production it would
      // tell an attacker the exact shape of the API.
      issues: isDevelopment() ? parsed.error.issues : undefined,
    };
  }

  const input = parsed.data;
  const childCount = input.children.length;
  const adultCount = input.travellerCount - childCount;

  if (adultCount < 1) {
    return { ok: false, error: "Every booking needs at least one adult travelling." };
  }

  if (input.travellerNames.length > adultCount) {
    return { ok: false, error: "More traveller names than adults travelling." };
  }

  return { ok: true, input, adultCount, childCount };
}
