import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { formatTime } from "@/lib/datetime";
import { formatRupiah } from "@/lib/money";
import { getActiveShift } from "@/lib/shift";
import { inputClass, labelClass } from "@/lib/ui";
import { SubmitButton } from "@/components/submit-button";
import { openShift } from "./actions";

export const metadata: Metadata = { title: "Shift" };

export default async function ShiftPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireRole("cashier");

  const [shift, params] = await Promise.all([getActiveShift(), searchParams]);

  return (
    <div className="mx-auto max-w-[720px]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
        Kasir
      </p>
      <h1 className="mt-2 font-display text-[30px] leading-[1.15] tracking-tight md:text-[34px]">
        Shift
      </h1>
      <p className="mt-2 max-w-[56ch] text-[14px] leading-6 text-muted">
        Kas yang seharusnya dihitung sistem dari modal awal ditambah penjualan
        tunai. Kasir tidak mengetik angka itu.
      </p>

      {params.ok ? (
        <p
          role="status"
          className="mt-4 rounded-control border border-ok/25 bg-ok/5 px-3 py-2 text-[13px] text-ok"
        >
          {params.ok}
        </p>
      ) : null}
      {params.error ? (
        <p
          role="alert"
          className="mt-4 rounded-control border border-danger/25 bg-danger-wash px-3 py-2 text-[13px] text-danger"
        >
          {params.error}
        </p>
      ) : null}

      {shift ? (
        <section className="mt-6 rounded-card border border-line bg-surface">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <div className="flex items-baseline gap-2.5">
              <h2 className="text-[16px] font-medium tracking-tight">
                Shift aktif
              </h2>
              <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
                sejak {formatTime(shift.openedAt)}
              </span>
            </div>
            <Link
              href="/pos"
              className="inline-flex h-9 items-center rounded-control bg-accent px-3 text-[13px] font-medium text-white transition-colors hover:bg-accent-deep"
            >
              Buka kasir
            </Link>
          </header>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 px-5 py-4 sm:grid-cols-4">
            <Metric label="Modal awal" value={formatRupiah(shift.openingCash)} />
            <Metric label="Transaksi" value={String(shift.orderCount)} />
            <Metric label="Tunai" value={formatRupiah(shift.cashSales)} />
            <Metric label="QRIS" value={formatRupiah(shift.qrisSales)} />
          </dl>
        </section>
      ) : (
        <section className="mt-6 rounded-card border border-line bg-surface p-5">
          <h2 className="text-[16px] font-medium tracking-tight">
            Buka shift
          </h2>
          <p className="mt-1 text-[13px] leading-6 text-muted">
            Hitung uang laci sebelum transaksi pertama, lalu masukkan jumlahnya.
          </p>

          <form action={openShift} className="mt-4 flex flex-wrap items-end gap-2">
            <div className="w-[200px]">
              <label htmlFor="opening-cash" className={labelClass}>
                Modal awal
              </label>
              <input
                id="opening-cash"
                name="opening_cash"
                required
                inputMode="numeric"
                placeholder="100000"
                className={inputClass}
              />
            </div>
            <SubmitButton pendingLabel="Membuka…">Buka shift</SubmitButton>
          </form>
        </section>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-[0.1em] text-muted">
        {label}
      </dt>
      <dd className="tnum mt-1 font-mono text-[15px]">{value}</dd>
    </div>
  );
}
