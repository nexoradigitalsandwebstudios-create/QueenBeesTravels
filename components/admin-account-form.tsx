"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { changeAdminCredentials } from "@/lib/admin-account-actions";

const inputClass =
  "min-h-12 w-full rounded-xl border border-ink-300 bg-surface px-4";

export function AdminAccountForm({ email }: { email: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    setBusy(true);

    const form = event.currentTarget;
    const result = await changeAdminCredentials(new FormData(form));

    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }

    // Clear the three password boxes. Leaving a password sitting in a
    // form on an admin screen is how it ends up read over somebody's
    // shoulder, and the browser would offer to re-submit it on a
    // refresh.
    const current = form.elements.namedItem("currentPassword");
    const next = form.elements.namedItem("newPassword");
    const confirm = form.elements.namedItem("confirmPassword");
    for (const field of [current, next, confirm]) {
      if (field instanceof HTMLInputElement) {
        field.value = "";
      }
    }

    // Show what was SAVED, not what was typed. The action trims and
    // lowercases, so "Queen.Bees " is stored as "queen.bees", and
    // these boxes are uncontrolled: router.refresh() re-renders the
    // server component with the new email but React leaves an
    // uncontrolled input's current value alone, so the box would go
    // on showing a value that is not in the database.
    const emailField = form.elements.namedItem("email");
    if (emailField instanceof HTMLInputElement) {
      emailField.value = result.email;
    }
    // The password manager matches the saved password against this.
    const username = form.elements.namedItem("currentUsername");
    if (username instanceof HTMLInputElement) {
      username.value = result.email;
    }

    setSaved(true);
    // The header greets her by email, so it has to re-render.
    router.refresh();
  }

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

      {saved ? (
        <p className="rounded-xl border border-leaf-300 bg-leaf-50 px-4 py-3 text-sm text-leaf-700">
          Saved. Use these details the next time you sign in.
        </p>
      ) : null}

      {/* A hidden username field, carrying the CURRENT email.

          Password managers need it to know which account the password
          below belongs to. Without it Chrome offers to save a password
          with no account attached, and on the next visit fills nothing.
          It is hidden rather than absent because the visible email box
          further down is the NEW one, which is not what the manager
          should match the current password against. */}
      <input
        type="text"
        name="currentUsername"
        autoComplete="username"
        defaultValue={email}
        readOnly
        hidden
      />

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-text-strong">
          Current password
        </span>
        <input
          type="password"
          name="currentPassword"
          required
          autoComplete="current-password"
          className={inputClass}
        />
        <span className="text-xs text-text-muted">
          Asked for every time, so somebody who finds this dashboard
          already open cannot lock you out of it.
        </span>
      </label>

      <hr className="border-border" />

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-text-strong">
          Email or username
        </span>
        <input
          type="text"
          name="email"
          required
          defaultValue={email}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className={inputClass}
        />
        <span className="text-xs text-text-muted">
          What you type in the first box when you sign in. It does not
          have to be an email address; nothing is ever sent to it.
        </span>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-text-strong">
          New password
        </span>
        <input
          type="password"
          name="newPassword"
          autoComplete="new-password"
          minLength={8}
          className={inputClass}
        />
        <span className="text-xs text-text-muted">
          At least 8 characters. Leave both password boxes empty to
          change only the email or username.
        </span>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-text-strong">
          Confirm new password
        </span>
        <input
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          minLength={8}
          className={inputClass}
        />
      </label>

      <button
        type="submit"
        disabled={busy}
        className="inline-flex min-h-13 items-center rounded-full bg-magenta-600 px-7 font-semibold text-white transition-colors hover:bg-magenta-700 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {busy ? "Saving..." : "Save sign-in details"}
      </button>
    </form>
  );
}
