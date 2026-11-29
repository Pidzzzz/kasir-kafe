import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import type { Approver } from "@/lib/approvers";
import { getApprovers } from "@/lib/approvers";
import { formatTime } from "@/lib/datetime";
import { formatRupiah } from "@/lib/money";
import type { ShiftOrder, ShiftSummary } from "@/lib/shift";
import { getShiftBundle } from "@/lib/shift";
import { chipClass, inputClass, labelClass, summaryQuietClass } from "@/lib/ui";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { openShift, voidOrder } from "./actions";
import { CloseShiftForm } from "./close-shift";

export const metadata: Metadata = { title: "Shift" };

export default async function ShiftPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireRole("cashier");

  const [bundle, approvers, params] = await Promise.all([
    getShiftBundle(),
    getApprovers(),
    searchParams,
  ]);
  const shift = bundle?.shift ?? null;
  const orders = bundle?.orders ?? [];

  return (
    <div className="mx-auto max-w-[880px]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
        Kasir
      </p>
      <h1 className="mt-2 font-display text-[30px] leading-[1.15] tracking-tight md:text-[34px]">
        Shift
      </h1>
      <p className="mt-2 max-w-[56ch] text-[14px] leading-6 text-muted">
        Kas yang seharusnya dihitung sistem dari modal awal ditambah penjualan
        tunai yang tidak di-void. Kasir tidak mengetik angka itu.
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
        <>
          <ShiftCard shift={shift} />

          <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <OrderList orders={orders} approvers={approvers} />
            <CloseShiftForm shiftId={shift.id} />
          </div>
        </>
      ) : (
        <section className="mt-6 rounded-card border border-line bg-surface p-5">
          <h2 className="text-[16px] font-medium tracking-tight">Buka shift</h2>
          <p className="mt-1 text-[13px] leading-6 text-muted">
            Hitung uang laci sebelum transaksi pertama, lalu masukkan jumlahnya.
          </p>

          <form action={openShift} className="mt-4 flex flex-wrap items-end gap-2">
            <div className="w-[200px]">
              <label htmlFor="opening-cash" className={labelClass}>
                Modal awal
              </label>
              <MoneyInput
                id="opening-cash"
                name="opening_cash"
                required
                placeholder="100.000"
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

function ShiftCard({ shift }: { shift: ShiftSummary }) {
  return (
    <section className="mt-6 rounded-card border border-line bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-[16px] font-medium tracking-tight">Shift aktif</h2>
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
  );
}

function OrderList({
  orders,
  approvers,
}: {
  orders: ShiftOrder[];
  approvers: Approver[];
}) {
  return (
    <section className="rounded-card border border-line bg-surface">
      <header className="flex items-baseline justify-between border-b border-line px-5 py-3.5">
        <h2 className="text-[15px] font-medium">Transaksi shift ini</h2>
        <span className="tnum font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
          {orders.length} transaksi
        </span>
      </header>

      {orders.length === 0 ? (
        <p className="px-5 py-8 text-center text-[13px] text-muted">
          Belum ada transaksi di shift ini.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {orders.map((order) => (
            <li key={order.id} className="px-5 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <div className="flex items-baseline gap-2.5">
                  <span className="tnum font-mono text-[13px]">
                    #{String(order.queueNo).padStart(2, "0")}
                  </span>
                  <span className="text-[12px] text-muted">
                    {formatTime(order.createdAt)}
                  </span>
                  <span className={chipClass}>
                    {order.method === "cash" ? "Tunai" : "QRIS"}
                  </span>
                  {order.status === "void" ? (
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-danger">
                      Void
                    </span>
                  ) : null}
                  {order.discount > 0 ? (
                    <span className="text-[11px] text-muted">
                      diskon {formatRupiah(order.discount)}
                    </span>
                  ) : null}
                </div>

                <div className="flex items-baseline gap-3">
                  <span
                    className={`tnum font-mono text-[13px] ${
                      order.status === "void" ? "text-muted line-through" : ""
                    }`}
                  >
                    {formatRupiah(order.total)}
                  </span>

                  {order.status === "paid" ? (
                    <details className="group relative">
                      <summary className={summaryQuietClass}>Void</summary>
                      <form
                        action={voidOrder}
                        className="mt-2 flex w-full flex-col gap-2 rounded-card border border-line bg-surface p-3 shadow-[0_16px_40px_-24px_rgba(12,26,33,0.55)] sm:absolute sm:right-0 sm:top-full sm:z-20 sm:w-[280px]"
                      >
                        <input type="hidden" name="order_id" value={order.id} />
                        <input
                          name="reason"
                          required
                          maxLength={200}
                          placeholder="Alasan void"
                          className="h-9 w-full rounded-control border border-line bg-inset px-2.5 text-[12.5px]"
                        />
                        <select
                          name="approver_id"
                          required
                          className="h-9 w-full rounded-control border border-line bg-inset px-2 text-[12.5px]"
                        >
                          {approvers.map((approver) => (
                            <option key={approver.id} value={approver.id}>
                              {approver.name}
                            </option>
                          ))}
                        </select>
                        <input
                          name="pin"
                          type="password"
                          inputMode="numeric"
                          autoComplete="off"
                          maxLength={6}
                          required
                          placeholder="PIN 6 digit"
                          className="tnum h-9 w-full rounded-control border border-line bg-inset px-2.5 font-mono text-[12.5px] tracking-[0.25em] placeholder:tracking-normal"
                        />
                        <SubmitButton variant="danger-quiet" pendingLabel="…">
                          Batalkan transaksi
                        </SubmitButton>
                      </form>
                    </details>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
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
