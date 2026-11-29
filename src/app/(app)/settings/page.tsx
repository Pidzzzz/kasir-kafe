import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { getDemoMode } from "@/lib/settings";
import { inputClass, labelClass, chipClass } from "@/lib/ui";
import { SubmitButton } from "@/components/submit-button";
import { changePin } from "./actions";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireRole("owner");

  const [demoMode, params] = await Promise.all([getDemoMode(), searchParams]);

  return (
    <div className="mx-auto max-w-[720px]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
        Owner
      </p>
      <h1 className="mt-2 font-display text-[30px] leading-[1.15] tracking-tight md:text-[34px]">
        PIN persetujuan
      </h1>
      <p className="mt-2 max-w-[56ch] text-[14px] leading-6 text-muted">
        PIN 6 digit dipakai kasir untuk meminta persetujuan void dan diskon.
        Disimpan sebagai hash; tidak pernah dikirim ke browser.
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

      {demoMode ? (
        <p
          role="status"
          className="mt-4 rounded-control border border-line bg-accent-wash px-3 py-2 text-[13px] leading-6 text-accent-deep"
        >
          Mode demo: PIN dikunci. Matikan{" "}
          <span className="font-mono text-[12px]">demo_mode</span> lewat SQL untuk
          mengganti PIN.
        </p>
      ) : (
        <form
          action={changePin}
          className="mt-6 space-y-4 rounded-card border border-line bg-surface p-5"
        >
          <div>
            <label htmlFor="current-pin" className={labelClass}>
              PIN lama
            </label>
            <input
              id="current-pin"
              name="current_pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              placeholder="Kosongkan jika belum pernah diatur"
              className={`${inputClass} tnum font-mono tracking-[0.3em] placeholder:tracking-normal`}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-pin" className={labelClass}>
                PIN baru
              </label>
              <input
                id="new-pin"
                name="new_pin"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                required
                maxLength={6}
                className={`${inputClass} tnum font-mono tracking-[0.3em]`}
              />
            </div>
            <div>
              <label htmlFor="confirm-pin" className={labelClass}>
                Ulangi PIN baru
              </label>
              <input
                id="confirm-pin"
                name="confirm_pin"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                required
                maxLength={6}
                className={`${inputClass} tnum font-mono tracking-[0.3em]`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-[12px] leading-5 text-muted">
              Lima PIN salah mengunci persetujuan 15 menit.
            </p>
            <SubmitButton pendingLabel="Menyimpan…">Simpan PIN</SubmitButton>
          </div>
        </form>
      )}

      <section className="mt-6 rounded-card border border-line bg-surface p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[15px] font-medium">Aturan persetujuan</h2>
          <span className={chipClass}>Supervisor</span>
        </div>
        <ul className="mt-3 space-y-2 text-[13px] leading-6 text-muted">
          <li>Void dan diskon wajib PIN owner plus alasan tertulis.</li>
          <li>Void hanya selama shift transaksi masih aktif.</li>
          <li>Setiap persetujuan tercatat di log, tidak bisa dihapus.</li>
        </ul>
      </section>
    </div>
  );
}
