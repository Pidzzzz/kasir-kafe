import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getApprovers } from "@/lib/approvers";
import { formatTime } from "@/lib/datetime";
import { getMenu } from "@/lib/menu";
import { formatRupiah } from "@/lib/money";
import { getActiveShift } from "@/lib/shift";
import { PosTerminal } from "./pos-terminal";

export const metadata: Metadata = { title: "Kasir" };

export default async function PosPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireRole("cashier");

  const [shift, categories, approvers, params] = await Promise.all([
    getActiveShift(),
    getMenu(),
    getApprovers(),
    searchParams,
  ]);

  if (!shift) {
    return (
      <div className="mx-auto max-w-[560px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          Kasir
        </p>
        <h1 className="mt-2 font-display text-[30px] leading-[1.15] tracking-tight">
          Belum ada shift
        </h1>
        <p className="mt-2 text-[14px] leading-6 text-muted">
          Transaksi hanya bisa dibuat di dalam shift aktif. Buka shift dengan
          modal awal dulu.
        </p>
        <Link
          href="/shift"
          className="mt-6 inline-flex h-11 items-center rounded-control bg-accent px-4 text-[14px] font-medium text-white transition-colors hover:bg-accent-deep"
        >
          Buka shift
        </Link>
      </div>
    );
  }

  const menu = categories
    .filter((category) => category.isActive)
    .map((category) => ({
      ...category,
      products: category.products.filter((product) => product.isActive),
    }))
    .filter((category) => category.products.length > 0);

  return (
    <div className="mx-auto max-w-[1100px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Kasir
          </p>
          <h1 className="mt-1 font-display text-[26px] leading-tight tracking-tight">
            Transaksi
          </h1>
        </div>
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
          Shift {formatTime(shift.openedAt)} · {shift.orderCount} transaksi ·{" "}
          <span className="tnum">{formatRupiah(shift.totalSales)}</span>
        </p>
      </div>

      {params.ok ? (
        <p
          role="status"
          className="mt-3 rounded-control border border-ok/25 bg-ok/5 px-3 py-2 text-[13px] text-ok"
        >
          {params.ok}
        </p>
      ) : null}

      <div className="mt-4">
        <PosTerminal shiftId={shift.id} categories={menu} approvers={approvers} />
      </div>
    </div>
  );
}
