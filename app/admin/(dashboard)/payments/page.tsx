import { AdminPaymentRow } from "@/components/admin-payment-row";
import { AdminRecordPayment } from "@/components/admin-record-payment";
import { requireAdmin } from "@/lib/admin-auth";
import {
  PAYMENT_STATUS_FILTERS,
  getAdminPayments,
  getPaymentStatusCounts,
} from "@/lib/admin-payments";
import { PAYMENT_STATUS_LABELS } from "@/lib/constants";

export const dynamic = "force-dynamic";

export const metadata = { title: "Payments" };

function readParam(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Every admin page calls the guard itself as well as the layout, so a
  // page added later that forgets is still unreachable.
  await requireAdmin();

  const raw = await searchParams;
  const filters = {
    search: readParam(raw.search),
    status: readParam(raw.status),
  };

  const [payments, counts] = await Promise.all([
    getAdminPayments(filters),
    getPaymentStatusCounts(),
  ]);

  const activeStatus = PAYMENT_STATUS_FILTERS.includes(
    filters.status as (typeof PAYMENT_STATUS_FILTERS)[number],
  )
    ? filters.status
    : "claimed";

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Payments</h1>
          <p className="mt-1 text-text-muted">
            {payments.length} shown. Nobody is confirmed until you verify
            them here.
          </p>
        </div>
      </div>

      <AdminRecordPayment />

      <div className="mt-6 flex flex-wrap gap-2">
        {PAYMENT_STATUS_FILTERS.map((status) => {
          const isActive = status === activeStatus;
          const query = new URLSearchParams();
          query.set("status", status);
          if (filters.search) query.set("search", filters.search);
          return (
            <a
              key={status}
              href={`/admin/payments?${query.toString()}`}
              className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold no-underline ${
                isActive
                  ? "bg-ink-900 text-white"
                  : "border border-ink-300 text-text-strong"
              }`}
            >
              {PAYMENT_STATUS_LABELS[status]}{" "}
              <span className="ml-2 text-xs opacity-70">
                {counts[status] ?? 0}
              </span>
            </a>
          );
        })}
      </div>

      {/* A plain GET form, like the trip filters: the result is a url
          the client can bookmark or send to somebody. */}
      <form method="get" action="/admin/payments" className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-surface p-4">
        <input type="hidden" name="status" value={activeStatus ?? "claimed"} />
        <label className="flex flex-1 flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-text-muted">
            Search
          </span>
          <input
            name="search"
            defaultValue={filters.search ?? ""}
            placeholder="Reference, phone, name or UTR"
            className="min-h-12 rounded-full border border-ink-300 bg-surface px-4 text-base sm:text-sm"
          />
        </label>
        <button
          type="submit"
          className="inline-flex min-h-12 items-center rounded-full bg-magenta-600 px-6 text-sm font-semibold text-white"
        >
          Search
        </button>
        {filters.search ? (
          <a
            href={`/admin/payments?status=${activeStatus ?? "claimed"}`}
            className="inline-flex min-h-12 items-center text-sm font-semibold text-text-muted no-underline"
          >
            Clear
          </a>
        ) : null}
      </form>

      {payments.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-border bg-surface px-5 py-10 text-center text-text-muted">
          Nothing here. When a customer says she has paid, she appears in
          this list.
        </p>
      ) : (
        <ul className="mt-6 rounded-2xl border border-border bg-surface">
          {payments.map((payment) => (
            <AdminPaymentRow key={payment.id} payment={payment} />
          ))}
        </ul>
      )}
    </div>
  );
}
