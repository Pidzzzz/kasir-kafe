# Tahap 1 — Fondasi: desain

**Status:** disetujui 30 Nov 2026 (pemilik proyek memberi kunci Supabase dan menyetujui cakupan Tahap 1).

## Tujuan
Proyek Next.js + Supabase dengan skema, RLS, login, dan pemisahan peran yang sudah
ditegakkan database. Belum ada transaksi: RPC `open_shift`/`create_order` dibuat di Tahap 3.

## Yang diputuskan
- Stack mengikuti `AGENTS.md`: Next.js 16 App Router, TypeScript strict, Tailwind v4,
  Supabase Auth + Postgres, Vitest, npm. Tidak ada dependency di luar itu.
- Next 16 memakai `src/proxy.ts` untuk refresh sesi (pengganti `middleware.ts`).
- Skema, constraint, grant, dan RLS mengikuti `docs/architecture.md` §4–§5 apa adanya.
- Uang `integer` rupiah. Harga/total final di database; Tahap 1 belum punya jalur tulis uang.
- Peran dibaca dari `profiles.role` (bukan metadata user), diperiksa ulang di server.
- Cek peran di aplikasi hanya untuk navigasi; batas keamanan tetap RLS.
- Mode demo (`app_settings.demo_mode`) dibuat sebagai data + penanda UI di Tahap 1;
  penegakan penuh (tolak tulis menu/PIN) menyusul di Tahap 4/5 sesuai rencana tahapan.
- Akun demo dibuat di `supabase/seed.sql` (baris `auth.users` + `auth.identities`), bukan lewat
  Dashboard, karena CLI tanpa access token tidak bisa memakai Admin API dan Docker tidak ada.
  Sudah diuji: kedua akun berhasil login dan peran terbaca dari `profiles`.

## Di luar Tahap 1
RPC transaksi, void, diskon, tutup shift, dashboard berisi angka, dan pengujian pgTAP
terhadap database remote (Docker tidak tersedia di mesin ini; tes pgTAP ditulis tapi
belum dijalankan).

## Risiko yang diterima
- Tanpa Docker, `supabase test db` baru bisa jalan bila ada `--db-url` ke proyek cloud.
- Kunci publishable bersifat publik; semua proteksi ada di RLS/RPC, bukan di key.
