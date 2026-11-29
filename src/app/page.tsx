import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { homePath } from "@/lib/access";
import { getSession } from "@/lib/auth";
import { startDemo } from "./demo-actions";

export const metadata: Metadata = {
  title: "Kasir Kafe — kas yang bisa dipertanggungjawabkan tiap shift",
  description:
    "Aplikasi kasir untuk kafe kecil: total, kembalian, nomor antrean, dan selisih kas dihitung database. Void dan diskon wajib PIN supervisor.",
};

const FEATURES = [
  {
    title: "Uang dihitung database",
    body: "Harga, total, kembalian, nomor antrean, dan selisih tidak dipercaya dari browser. Kasir hanya mengetik uang fisik.",
  },
  {
    title: "Kebocoran meninggalkan jejak",
    body: "Void dan diskon wajib PIN supervisor plus alasan. Pelaku, penyetuju, nominal, dan waktu tercatat dan tidak bisa dihapus.",
  },
  {
    title: "Tutup shift hitung buta",
    body: "Kasir mengisi uang fisik lebih dulu; angka sistem baru muncul setelah hitungan dikunci. Selisih wajib alasan.",
  },
];

export default async function LandingPage() {
  const session = await getSession();
  if (session?.viewer) {
    redirect(homePath(session.viewer.role));
  }

  const demoReady = Boolean(
    process.env.DEMO_CASHIER_EMAIL &&
      process.env.DEMO_CASHIER_PASSWORD &&
      process.env.DEMO_OWNER_EMAIL &&
      process.env.DEMO_OWNER_PASSWORD,
  );

  return (
    <main className="min-h-dvh bg-canvas">
      <header className="mx-auto flex w-full max-w-[1100px] items-center justify-between gap-4 px-5 py-6">
        <div>
          <span className="font-display text-[19px] font-semibold tracking-tight">
            Kasir Kafe
          </span>
          <span className="mt-1 block h-px w-8 bg-accent" aria-hidden />
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-full border border-line px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            Demo portofolio
          </span>
          <Link
            href="/login"
            className="text-[13px] text-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
          >
            Masuk
          </Link>
        </div>
      </header>

      <section className="mx-auto grid w-full max-w-[1100px] items-center gap-10 px-5 pt-6 pb-14 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pt-12">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Kasir · kafe kecil · satu shift
          </p>
          <h1 className="mt-3 font-display text-[38px] leading-[1.08] tracking-tight sm:text-[46px]">
            Kas kafe yang bisa dipertanggungjawabkan tiap shift.
          </h1>
          <p className="mt-4 max-w-[46ch] text-[15px] leading-7 text-muted">
            Bukan sekadar aplikasi pesanan. Setiap rupiah yang masuk, keluar, dan
            hilang punya jejak: siapa yang menyetujui, kapan, dan alasannya.
          </p>

          {demoReady ? (
            <>
              <div className="mt-7 flex flex-wrap items-center gap-2">
                <form action={startDemo}>
                  <input type="hidden" name="role" value="cashier" />
                  <SubmitButton
                    pendingLabel="Membuka kasir…"
                    className="h-11 px-5 text-[14px]"
                  >
                    Coba sebagai kasir
                  </SubmitButton>
                </form>

                <form action={startDemo}>
                  <input type="hidden" name="role" value="owner" />
                  <SubmitButton
                    variant="quiet"
                    pendingLabel="Membuka owner…"
                    className="h-11 px-4 text-[13px]"
                  >
                    Lihat sebagai owner
                  </SubmitButton>
                </form>
              </div>
              <p className="mt-3 text-[12px] leading-5 text-muted">
                Sekali klik, langsung masuk ke akun demo. Data fiktif; menu dan
                PIN dikunci.
              </p>
            </>
          ) : (
            <div className="mt-7">
              <Link
                href="/login"
                className="inline-flex h-11 items-center rounded-control bg-accent px-5 text-[14px] font-medium text-white transition-colors hover:bg-accent-deep"
              >
                Masuk
              </Link>
              <p className="mt-3 text-[12px] leading-5 text-muted">
                Akun demo belum dikonfigurasi di environment ini.
              </p>
            </div>
          )}
        </div>

        <figure className="rounded-card border border-line bg-surface p-2">
          <Image
            src="/preview/dashboard-shot.jpg"
            alt="Dashboard owner: omzet hari ini, tunai dan QRIS, menu terlaris, serta selisih tiap shift"
            width={985}
            height={962}
            priority
            className="h-auto w-full rounded-[10px] border border-line"
          />
          <figcaption className="px-2 py-2 text-[11.5px] leading-5 text-muted">
            Dashboard owner — omzet hari ini, pisahan tunai/QRIS, dan selisih
            tiap shift.
          </figcaption>
        </figure>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto grid w-full max-w-[1100px] gap-8 px-5 py-12 sm:grid-cols-3">
          {FEATURES.map((feature, index) => (
            <div key={feature.title}>
              <span className="tnum font-mono text-[11px] text-line-strong">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h2 className="mt-2 text-[15px] font-medium">{feature.title}</h2>
              <p className="mt-2 text-[13px] leading-6 text-muted">
                {feature.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-[1100px] items-center gap-10 px-5 py-14 lg:grid-cols-[1fr_1.05fr] lg:gap-12">
        <div>
          <h2 className="font-display text-[26px] leading-tight tracking-tight">
            Tiga langkah, satu shift yang bisa ditutup dengan tenang.
          </h2>
          <ol className="mt-5 space-y-4">
            {[
              "Buka shift dengan modal awal. Satu shift aktif per kasir.",
              "Transaksi: pilih opsi, total dihitung sistem, tunai menghitung kembalian atau QRIS dicatat setelah diperiksa.",
              "Tutup shift: hitung uang fisik, sistem menampilkan selisih, alasan wajib bila tidak nol.",
            ].map((step, index) => (
              <li key={step} className="flex gap-3 text-[13.5px] leading-6">
                <span className="tnum mt-0.5 font-mono text-[11px] text-line-strong">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="text-muted">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <figure className="rounded-card border border-line bg-surface p-2">
          <Image
            src="/preview/pos-shot.jpg"
            alt="Terminal kasir: kategori menu, keranjang dengan opsi, total, dan pembayaran tunai atau QRIS"
            width={985}
            height={1137}
            className="h-auto w-full rounded-[10px] border border-line"
          />
          <figcaption className="px-2 py-2 text-[11.5px] leading-5 text-muted">
            Terminal kasir — keranjang, opsi, diskon ber-PIN, dan pembayaran.
          </figcaption>
        </figure>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-[1100px] flex-wrap items-center justify-between gap-3 px-5 py-6 text-[12px] text-muted">
          <p>Next.js · Supabase · Vercel — data fiktif, bukan kafe sungguhan.</p>
          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="underline-offset-4 transition-colors hover:text-ink hover:underline"
            >
              Masuk dengan akun sendiri
            </Link>
            <a
              href="https://github.com/Pidzzzz/kasir-kafe"
              className="underline-offset-4 transition-colors hover:text-ink hover:underline"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </main>
  );
}
