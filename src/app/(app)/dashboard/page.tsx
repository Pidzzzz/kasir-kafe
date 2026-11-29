import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getDashboard } from "@/lib/dashboard";
import { formatDateTime } from "@/lib/datetime";
import { formatRupiah } from "@/lib/money";
import { chipClass } from "@/lib/ui";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  await requireRole("owner");

  const { today, topProducts, shifts } = await getDashboard();
  const closedShifts = shifts.filter((shift) => shift.closedAt !== null);
  const discrepancies = closedShifts.filter(
    (shift) => (shift.difference ?? 0) !== 0,
  );

  return (
    <div className="mx-auto max-w-[980px]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
        Owner
      </p>
      <h1 className="mt-2 font-display text-[30px] leading-[1.15] tracking-tight md:text-[34px]">
        Dashboard
      </h1>
      <p className="mt-2 text-[13px] capitalize text-muted">{today.dateLabel}</p>

      <section className="mt-5 rounded-card border border-line bg-surface px-5 py-5">
        <p className="text-[11px] uppercase tracking-[0.12em] text-muted">
          Omzet hari ini
        </p>
        <p className="tnum mt-1 font-display text-[44px] leading-none tracking-tight md:text-[52px]">
          {formatRupiah(today.revenue)}
        </p>
        <p className="mt-2 text-[13px] text-muted">
          {today.orderCount} transaksi
          {today.orderCount > 0
            ? ` · rata-rata ${formatRupiah(today.averageTicket)}`
            : " · belum ada transaksi"}
        </p>

        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-3">
          <Metric label="Tunai" value={formatRupiah(today.cash)} />
          <Metric label="QRIS" value={formatRupiah(today.qris)} />
          <Metric
            label="Selisih shift"
            value={
              discrepancies.length === 0
                ? "Tidak ada"
                : `${discrepancies.length} shift`
            }
            danger={discrepancies.length > 0}
          />
        </dl>
      </section>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <section className="rounded-card border border-line bg-surface">
          <header className="flex items-baseline justify-between border-b border-line px-5 py-3.5">
            <h2 className="text-[15px] font-medium">Menu terlaris hari ini</h2>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              qty
            </span>
          </header>

          {topProducts.length === 0 ? (
            <p className="px-5 py-8 text-center text-[13px] text-muted">
              Belum ada penjualan hari ini.
            </p>
          ) : (
            <ol className="divide-y divide-line">
              {topProducts.map((product, index) => (
                <li
                  key={product.name}
                  className="flex items-baseline gap-3 px-5 py-2.5"
                >
                  <span className="tnum w-4 font-mono text-[11px] text-line-strong">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13.5px]">
                    {product.name}
                  </span>
                  <span className="tnum font-mono text-[13px]">
                    {product.qty}
                  </span>
                  <span className="tnum w-[88px] text-right font-mono text-[12px] text-muted">
                    {formatRupiah(product.revenue)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="rounded-card border border-line bg-surface">
          <header className="flex items-baseline justify-between border-b border-line px-5 py-3.5">
            <h2 className="text-[15px] font-medium">Selisih per shift</h2>
            <Link
              href="/logs"
              className="text-[12px] text-accent transition-colors hover:text-accent-deep"
            >
              Lihat log
            </Link>
          </header>

          {closedShifts.length === 0 ? (
            <p className="px-5 py-8 text-center text-[13px] text-muted">
              Belum ada shift yang ditutup.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {closedShifts.map((shift) => {
                const difference = shift.difference ?? 0;
                return (
                  <li
                    key={shift.id}
                    className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px]">{shift.cashierName}</p>
                      <p className="text-[11.5px] text-muted">
                        {shift.closedAt
                          ? formatDateTime(shift.closedAt)
                          : formatDateTime(shift.openedAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p
                        className={`tnum font-mono text-[13px] ${
                          difference === 0 ? "text-ok" : "text-danger"
                        }`}
                      >
                        {difference === 0
                          ? "Pas"
                          : formatRupiah(difference)}
                      </p>
                      <p className="tnum font-mono text-[11px] text-muted">
                        fisik {formatRupiah(shift.actual ?? 0)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-4 rounded-card border border-line bg-surface px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-medium">Anti-bocor</h2>
            <p className="mt-1 text-[12.5px] leading-5 text-muted">
              Void dan diskon hanya lewat PIN supervisor, selalu tercatat dengan
              alasan.
            </p>
          </div>
          <span className={chipClass}>
            {discrepancies.length === 0 ? "Terkendali" : "Perlu dicek"}
          </span>
        </div>
      </section>
    </div>
  );
}

function Metric({
  label,
  value,
  danger = false,
}: {
  label: string;
  value: string;
  danger?: boolean;
}) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-[0.1em] text-muted">
        {label}
      </dt>
      <dd
        className={`tnum mt-1 font-mono text-[15px] ${danger ? "text-danger" : ""}`}
      >
        {value}
      </dd>
    </div>
  );
}
