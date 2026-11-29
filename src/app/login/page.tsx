import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { homePath } from "@/lib/access";
import { getSession } from "@/lib/auth";
import { signOut } from "./actions";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk" };

const LEDGER = [
  "modal awal",
  "penjualan tunai",
  "kas seharusnya",
  "uang fisik",
  "selisih",
];

export default async function LoginPage() {
  const session = await getSession();

  if (session?.viewer) {
    redirect(homePath(session.viewer.role));
  }

  if (session) {
    return <MissingProfile />;
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-[5fr_7fr]">
      <section className="hidden flex-col justify-between bg-azure px-10 py-12 text-paper lg:flex">
        <div className="flex items-center justify-between">
          <span className="font-display text-[20px] font-semibold tracking-tight">
            Kasir Kafe
          </span>
          <span className="rounded-full border border-paper/30 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-paper/80">
            Demo
          </span>
        </div>

        <div className="max-w-[30ch]">
          <h2 className="font-display text-[34px] leading-[1.15] tracking-tight">
            Tahu ke mana uang kafe pergi, setiap shift.
          </h2>
          <p className="mt-4 max-w-[36ch] text-[14px] leading-7 text-paper/80">
            Tutup shift menghitung selisih sendiri. Setiap void dan diskon
            tercatat dengan pelaku, penyetuju, alasan, dan waktu.
          </p>

          <dl className="mt-10 w-full max-w-[280px] border-y border-dashed border-paper/25 py-4 font-mono text-[12px] leading-8 text-paper/75">
            {LEDGER.map((row) => (
              <div key={row} className="flex justify-between gap-4">
                <dt>{row}</dt>
                <dd aria-hidden className="text-paper/45">
                  —
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <p className="max-w-[34ch] text-[12px] leading-6 text-paper/65">
          Portofolio. Seluruh data di aplikasi ini fiktif dan akun hanya dibuat
          oleh owner.
        </p>
      </section>

      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-[400px]">
          <p className="font-display text-[18px] font-semibold tracking-tight lg:hidden">
            Kasir Kafe
          </p>

          <h1 className="mt-6 font-display text-[32px] leading-tight tracking-tight lg:mt-0">
            Masuk ke kasir
          </h1>
          <p className="mt-2 text-[14px] leading-6 text-muted">
            Gunakan akun yang diberikan owner kafe. Tidak ada pendaftaran
            mandiri.
          </p>

          <LoginForm />

          <p className="mt-8 border-t border-line pt-4 text-[12px] leading-6 text-muted">
            Lupa kata sandi? Minta owner mengatur ulang dari Dashboard Supabase.
          </p>
        </div>
      </section>
    </main>
  );
}

function MissingProfile() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-12">
      <div className="w-full max-w-[440px] rounded-card border border-line bg-surface p-6">
        <h1 className="font-display text-[24px] leading-tight tracking-tight">
          Akun ini belum punya profil
        </h1>
        <p className="mt-3 text-[14px] leading-7 text-muted">
          Login berhasil, tetapi belum ada baris di tabel{" "}
          <code className="rounded bg-inset px-1.5 py-0.5 font-mono text-[12px]">
            profiles
          </code>{" "}
          untuk akun ini. Owner perlu menjalankan SQL di{" "}
          <span className="text-ink">docs/setup-supabase.md</span> untuk memberi
          nama dan peran.
        </p>
        <form action={signOut} className="mt-6">
          <button
            type="submit"
            className="h-11 w-full rounded-control border border-line bg-surface text-[14px] font-medium transition-colors hover:bg-inset active:scale-[0.99]"
          >
            Keluar
          </button>
        </form>
      </div>
    </main>
  );
}

