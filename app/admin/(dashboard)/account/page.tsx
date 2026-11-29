import { AdminAccountForm } from "@/components/admin-account-form";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata = { title: "Your account" };

export default async function AdminAccountPage() {
  // The layout guards this too. The call is repeated here so a page
  // is never reachable because of a layout somebody later changed.
  const signedIn = await requireAdmin();

  // From the DATABASE, not from the session, and this is the one
  // screen where that distinction matters.
  //
  // requireAdmin() returns what was put in the cookie at sign-in, and
  // the cookie lasts half a day. If the row is changed from outside
  // this form, by a reseed or by somebody in Prisma Studio, the
  // session goes on reporting the old name. Every other screen only
  // GREETS her with it, so stale is untidy. Here it is the default
  // value of a box that gets saved: submitting the form would rename
  // the account back to the stale value without anyone touching that
  // field.
  //
  // Falls back to the session rather than failing, because the action
  // reports a missing row with a message that says what to do.
  const account = await prisma.adminUser.findUnique({
    where: { id: signedIn.adminUserId },
    select: { email: true },
  });
  const admin = { email: account?.email ?? signedIn.email };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl">Your account</h1>
      <p className="mt-1 text-sm text-text-muted">
        The email or username and the password you sign in with. There is
        one admin account, so changing these changes how everybody who
        runs Queen Bees gets in.
      </p>

      <div className="mt-6 rounded-2xl border border-border bg-surface p-6">
        <AdminAccountForm email={admin.email} />
      </div>

      {/* Said plainly, because there is nothing in the site that can
          do it for her. There is no email on file to send a reset to,
          and no second admin to ask. */}
      <p className="mt-6 rounded-2xl border border-gold-300 bg-gold-50 px-5 py-4 text-sm text-text-muted">
        <strong className="font-semibold text-text-strong">
          There is no password reset.
        </strong>{" "}
        Nothing here can email you a new one, because this dashboard
        never sends mail. If you forget this password, the only way back
        in is for your developer to set a new one directly in the
        database. Write it down somewhere only you can reach.
      </p>
    </div>
  );
}
