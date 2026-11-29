"use server";

// Changing the admin's own sign-in details. The only code in the
// running site that writes AdminUser; everything else that does is a
// script. See CLAUDE.md, "Changing the password, from inside the
// dashboard", for why each rule below is here.

import { z } from "zod";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";
import { getAdminSession } from "@/lib/session";

// Not the shared ActionResult: success has to carry the email that was
// actually SAVED. The schema lowercases, so a form showing what was
// typed would be showing something that is not in the database.
export type AccountResult =
  | { ok: true; email: string }
  | { ok: false; error: string };

// Matches the seed. Changing it here changes the cost of every
// password set from the dashboard, and nothing else.
const BCRYPT_ROUNDS = 12;

// The usual floor. The seeded development password is five characters
// and is written straight into the database by prisma/seed.ts, so it
// never passes through here. Do not lower this to match it: a
// developer's convenience is not a reason to weaken the password that
// opens real customers' names and phone numbers.
const MIN_PASSWORD_LENGTH = 8;

// `email` is the account identifier and is allowed to be a username.
// See the note in lib/admin-auth.ts: the column is called email, but
// nothing in this codebase ever sends mail.
const credentialsSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, "Your email or username needs at least 3 characters.")
      .max(160, "That email or username is too long.")
      // No spaces, because the only thing a trailing or doubled space
      // in a sign-in name ever does is lock somebody out of an account
      // that looks correct on screen.
      .regex(/^\S+$/, "An email or username cannot contain spaces."),
    newPassword: z.string(),
    confirmPassword: z.string(),
  })
  .refine(
    (value) =>
      value.newPassword === "" ||
      value.newPassword.length >= MIN_PASSWORD_LENGTH,
    {
      path: ["newPassword"],
      message: `A new password needs at least ${MIN_PASSWORD_LENGTH} characters.`,
    },
  )
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "The two new passwords do not match.",
  });

export async function changeAdminCredentials(
  formData: FormData,
): Promise<AccountResult> {
  // OUTSIDE the try, deliberately. requireAdmin() redirects by
  // THROWING, so a catch around it turns an expired session into "we
  // could not save that". Same trap as the CSV export.
  const signedIn = await requireAdmin();

  try {
    const parsed = credentialsSchema.safeParse({
      currentPassword: formData.get("currentPassword") ?? "",
      email: formData.get("email") ?? "",
      newPassword: formData.get("newPassword") ?? "",
      confirmPassword: formData.get("confirmPassword") ?? "",
    });

    if (!parsed.success) {
      // These messages are safe to show. Unlike the login form, the
      // person reading them is already signed in, and "your passwords
      // do not match" tells an attacker nothing they did not type.
      return { ok: false, error: parsed.error.issues[0].message };
    }

    // Looked up by id, not by the email in the form: the form's email
    // is the NEW one, and the session's email would be stale the
    // moment somebody changed it in another tab.
    const admin = await prisma.adminUser.findUnique({
      where: { id: signedIn.adminUserId },
      select: { id: true, email: true, passwordHash: true },
    });

    if (!admin) {
      // The session points at a row that is gone. Deleted by hand, or
      // a reseed under a running session.
      console.error(
        `[admin] changeAdminCredentials: no AdminUser ${signedIn.adminUserId}`,
      );
      return {
        ok: false,
        error:
          "That account no longer exists. Sign out and sign in again.",
      };
    }

    const correct = await bcrypt.compare(
      parsed.data.currentPassword,
      admin.passwordHash,
    );

    if (!correct) {
      console.warn(`[admin] ${admin.email} gave the wrong current password`);
      return { ok: false, error: "That is not your current password." };
    }

    // Two separate failures, reported separately, because the fix is
    // different: one means pick another name, the other means there is
    // nothing to save.
    const emailChanged = parsed.data.email !== admin.email;
    const passwordChanged = parsed.data.newPassword !== "";

    if (!emailChanged && !passwordChanged) {
      return {
        ok: false,
        error: "Nothing to change. Enter a new email or a new password.",
      };
    }

    if (emailChanged) {
      const taken = await prisma.adminUser.findUnique({
        where: { email: parsed.data.email },
        select: { id: true },
      });
      if (taken) {
        return {
          ok: false,
          error: `Another admin already signs in as "${parsed.data.email}".`,
        };
      }
    }

    await prisma.adminUser.update({
      where: { id: admin.id },
      data: {
        email: parsed.data.email,
        ...(passwordChanged
          ? {
              passwordHash: await bcrypt.hash(
                parsed.data.newPassword,
                BCRYPT_ROUNDS,
              ),
            }
          : {}),
      },
    });

    // The session carries the email so the header can greet her
    // without a query, and would otherwise show the old one for up to
    // half a day. The session is NOT destroyed on a password change:
    // she changed it herself, on this device, having just typed the
    // old one, and there is no second device to revoke.
    if (emailChanged) {
      const session = await getAdminSession();
      session.email = parsed.data.email;
      await session.save();
    }

    // Never the passwords, and never the hash. What changed is enough
    // to trace it; the values would put a credential in the server log
    // and in whatever collects it.
    console.log(
      `[admin] ${admin.email} changed credentials:${
        emailChanged ? ` email -> ${parsed.data.email}` : ""
      }${passwordChanged ? " password" : ""}`,
    );

    return { ok: true, email: parsed.data.email };
  } catch (error) {
    console.error("[admin] changeAdminCredentials failed:", error);
    return {
      ok: false,
      error: "We could not save that. Please try again.",
    };
  }
}
