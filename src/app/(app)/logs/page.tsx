import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/datetime";
import type { AuditEntry } from "@/lib/logs";
import { getAuditLogs } from "@/lib/logs";
import { formatRupiah } from "@/lib/money";
import { chipClass } from "@/lib/ui";

export const metadata: Metadata = { title: "Log" };

export default async function LogsPage() {
  await requireRole("owner");

  const entries = await getAuditLogs();
  const voids = entries.filter((entry) => entry.action === "void").length;
  const discounts = entries.length - voids;

  return (
    <div className="mx-auto max-w-[820px]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
        Owner
      </p>
      <h1 className="mt-2 font-display text-[30px] leading-[1.15] tracking-tight md:text-[34px]">
        Log void dan diskon
      </h1>
      <p className="mt-2 max-w-[58ch] text-[14px] leading-6 text-muted">
        Setiap pembatalan dan diskon meninggalkan jejak: kasir, penyetuju,
        alasan, nominal, dan waktu. Tidak ada baris yang bisa dihapus.
      </p>

      <p className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[12px] text-muted">
        <span>
          <span className="tnum font-mono text-[13px] text-ink">{voids}</span>{" "}
          void
        </span>
        <span>
          <span className="tnum font-mono text-[13px] text-ink">{discounts}</span>{" "}
          diskon
        </span>
      </p>

      {entries.length === 0 ? (
        <p className="mt-6 rounded-card border border-dashed border-line-strong bg-surface px-5 py-10 text-center text-[14px] text-muted">
          Belum ada void atau diskon. Log akan terisi begitu kasir meminta
          persetujuan.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-line rounded-card border border-line bg-surface">
          {entries.map((entry) => (
            <LogRow key={entry.id} entry={entry} />
          ))}
        </ul>
      )}
    </div>
  );
}

function LogRow({ entry }: { entry: AuditEntry }) {
  const isVoid = entry.action === "void";

  return (
    <li className="px-4 py-3 md:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <span
            className={`font-mono text-[10px] uppercase tracking-[0.12em] ${
              isVoid ? "text-danger" : "text-accent-deep"
            }`}
          >
            {isVoid ? "Void" : "Diskon"}
          </span>
          {entry.queueNo !== null ? (
            <span className="tnum font-mono text-[12px] text-muted">
              #{String(entry.queueNo).padStart(2, "0")}
            </span>
          ) : null}
          <span className="text-[12px] text-muted">
            {formatDateTime(entry.createdAt)}
          </span>
        </div>
        <span className="tnum font-mono text-[13px]">
          {formatRupiah(entry.amount)}
        </span>
      </div>

      <p className="mt-1 text-[13px] leading-6">{entry.reason}</p>

      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-muted">
        <span>oleh {entry.actorName}</span>
        <span className="text-line-strong">·</span>
        <span>disetujui {entry.approverName}</span>
        <span className={`${chipClass} ml-auto`}>Tercatat</span>
      </p>
    </li>
  );
}
