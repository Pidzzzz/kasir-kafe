# AGENTS.md

## Proyek
Aplikasi kasir web untuk satu kafe kecil. Nilai utama: tahu ke mana uang kafe pergi, setiap shift.
Ini demo portofolio, jadi hanya boleh berisi data fiktif.

## Wajib dibaca
- Sebelum menulis atau mengubah kode, baca `docs/architecture.md`.
- Jika `docs/PRD.md` ada, baca juga untuk cakupan fitur.
- Jika dokumen bertentangan atau kurang jelas, berhenti dan tanyakan.

## Stack
- Next.js (App Router), TypeScript strict, Tailwind CSS
- Supabase: Auth, Postgres, RLS, RPC (`@supabase/supabase-js`, `@supabase/ssr`)
- Tes: Vitest (aplikasi), pgTAP (database)
- Deploy: Vercel
- Package manager: npm

## Perintah
Pada Tahap 1, sediakan script berikut di `package.json`:
`npm run dev`, `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`.
Tes database: `npx supabase test db` (butuh Supabase lokal dan Docker).
Jika suatu perintah tidak bisa dijalankan, katakan. Jangan menyebutnya lolos.

## Cara kerja
1. Kerjakan satu tahap saja per sesi. Jangan lompat ke tahap berikutnya.
2. Jelaskan rencana singkat dan file yang akan disentuh sebelum mengubah kode.
3. Buat perubahan kecil. Jangan merombak kode yang tidak terkait.
4. Tanyakan dulu sebelum menambah dependency di luar stack.
5. Setelah selesai, jalankan lint, typecheck, test, dan build. Laporkan hasil apa adanya.
6. Jangan menghapus atau melemahkan tes agar lolos.

## Aturan uang dan keamanan (tidak boleh dilanggar)
- Uang berupa integer rupiah. Jangan gunakan float.
- Harga, total, kembalian, nomor antrean, dan selisih ditetapkan di database. Hitungan di UI hanya pratinjau.
- RLS aktif di semua tabel.
- `shifts`, `orders`, `order_items`, `audit_logs` hanya ditulis lewat RPC.
- Transaksi tidak pernah dihapus lewat aplikasi. Pembatalan memakai status `void`.
- Fungsi `security definer`: `set search_path = ''`, nama objek lengkap dengan skema,
  cek `auth.uid()` dan peran, cabut EXECUTE dari `public` dan `anon`.
- PIN disimpan sebagai hash. Jangan di-log atau disimpan di browser.
- Kunci `service_role`/secret tidak boleh ada di kode browser atau repo.
- Jangan commit `.env.local`. Perbarui `.env.example` jika variabel berubah.
- Perubahan skema selalu lewat file migrasi baru di `supabase/migrations/`.
  Jangan mengedit migrasi yang sudah diterapkan.
- Jangan menjalankan reset atau perintah destruktif ke database remote tanpa izin.

## Gaya kode
- Nama kode, tabel, dan kolom dalam bahasa Inggris. Teks UI dalam bahasa Indonesia.
- Server Component sebagai default. `"use client"` hanya jika perlu interaksi.
- Hindari `any`. Gunakan tipe hasil generate dari skema Supabase.
- Tampilan diutamakan untuk tablet, tetap bisa dipakai di ponsel.
- Setiap aksi punya keadaan loading dan pesan gagal yang jelas.

## Tahapan
1. Fondasi: proyek, skema, RLS, login, peran.
2. Menu: kategori, produk, opsi.
3. Kasir: buka shift, transaksi, pembayaran.
4. Anti-bocor: PIN, diskon, void, log, tutup shift.
5. Dashboard, pengujian, deploy, README.

Di Tahap 3, UI belum punya diskon dan `create_order` menolak diskon selain 0.
Diskon diaktifkan di Tahap 4 lewat migrasi baru.

## Di luar cakupan
Layar barista, stok resep, mode offline, QRIS otomatis, struk thermal,
kas masuk/keluar, dan multi-cabang. Jangan dibuat kecuali diminta.

## Definisi selesai
- Kriteria tahap terpenuhi.
- Lint, typecheck, test, build, dan tes database terkait lolos.
- Akses yang disentuh sudah diuji dengan akun kasir dan owner.
- `docs/architecture.md` diperbarui jika desain berubah.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
