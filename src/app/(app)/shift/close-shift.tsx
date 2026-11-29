"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { formatRupiah } from "@/lib/money";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { closeShift, type CloseState } from "./actions";

const initialState: CloseState = { status: "idle" };

export function CloseShiftForm({ shiftId }: { shiftId: string }) {
  const [state, action] = useActionState(closeShift, initialState);
  const router = useRouter();

  if (state.status === "closed") {
    return (
      <div className="rounded-card border border-line bg-surface p-5">
        <h2 className="text-[16px] font-medium tracking-tight">Shift tertutup</h2>
        <dl className="mt-3 space-y-2 text-[13px]">
          <Row label="Kas seharusnya" value={formatRupiah(state.expected)} />
          <Row label="Uang fisik" value={formatRupiah(state.actual)} />
          <Row
            label="Selisih"
            value={formatRupiah(state.difference)}
            danger={state.difference !== 0}
          />
        </dl>
        <button
          type="button"
          onClick={() => router.refresh()}
          className="mt-4 h-10 w-full rounded-control border border-line text-[13px] text-muted transition-colors hover:bg-inset hover:text-ink"
        >
          Selesai
        </button>
      </div>
    );
  }

  return (
    <form
      action={action}
      className="rounded-card border border-line bg-surface p-5"
    >
      <input type="hidden" name="shift_id" value={shiftId} />

      <h2 className="text-[16px] font-medium tracking-tight">Tutup shift</h2>

      {state.status === "note" ? (
        <>
          <p className="mt-1 text-[13px] leading-6 text-muted">
            Hitungan sudah dikunci. Ada selisih, isi alasan sebelum shift bisa
            ditutup.
          </p>

          <dl className="mt-3 space-y-2 text-[13px]">
            <Row label="Kas seharusnya" value={formatRupiah(state.expected)} />
            <Row label="Uang fisik" value={formatRupiah(state.actual)} />
            <Row
              label="Selisih"
              value={formatRupiah(state.difference)}
              danger={state.difference !== 0}
            />
          </dl>

          <label
            htmlFor="shift-note"
            className="mt-4 block text-[12px] font-medium text-muted"
          >
            Alasan selisih
          </label>
          <textarea
            id="shift-note"
            name="note"
            required
            maxLength={200}
            rows={3}
            placeholder="Contoh: uang kembalian kurang, dipakai beli es"
            className="mt-1 w-full rounded-control border border-line bg-inset px-3 py-2 text-[13px]"
          />

          <SubmitButton pendingLabel="Menutup…" className="mt-3 w-full">
            Tutup shift
          </SubmitButton>
        </>
      ) : (
        <>
          <p className="mt-1 text-[13px] leading-6 text-muted">
            Hitung uang fisik di laci dulu. Kas seharusnya baru ditampilkan
            setelah hitungan dikirim, dan tidak bisa diubah setelah itu.
          </p>

          <label
            htmlFor="actual-cash"
            className="mt-4 block text-[12px] font-medium text-muted"
          >
            Uang fisik di laci
          </label>
          <MoneyInput
            id="actual-cash"
            name="actual_cash"
            required
            placeholder="0"
            className="mt-1 h-11 w-full rounded-control border border-line bg-inset px-3 text-[15px]"
          />

          <SubmitButton pendingLabel="Mengirim hitungan…" className="mt-3 w-full">
            Kirim hitungan
          </SubmitButton>
        </>
      )}

      {state.status === "error" ? (
        <p
          role="alert"
          className="mt-3 rounded-control border border-danger/25 bg-danger-wash px-3 py-2 text-[12px] leading-5 text-danger"
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

function Row({
  label,
  value,
  danger = false,
}: {
  label: string;
  value: string;
  danger?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className={`tnum font-mono ${danger ? "text-danger" : ""}`}>{value}</dd>
    </div>
  );
}
