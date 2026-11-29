# Kasir Kafe

[![CI](https://github.com/Pidzzzz/kasir-kafe/actions/workflows/ci.yml/badge.svg)](https://github.com/Pidzzzz/kasir-kafe/actions/workflows/ci.yml)

**Demo langsung: [kasir-kafe-six.vercel.app](https://kasir-kafe-six.vercel.app)** — tombol
"Coba sebagai kasir" atau "Lihat sebagai owner" langsung masuk ke akun demo, tanpa daftar.

Aplikasi kasir web untuk satu kafe kecil. Nilai utamanya bukan "aplikasi POS", tapi
**tahu ke mana uang kafe pergi, setiap shift**:

- Harga, total, kembalian, nomor antrean, dan selisih kas **dihitung database**, bukan browser.
- Void dan diskon wajib **PIN supervisor + alasan**, dan selalu meninggalkan log.
- Tutup shift memakai **hitungan buta**: kasir mengisi uang fisik dulu, angka sistem muncul
  setelah hitungan dikunci.

Ini demo portofolio. Seluruh data fiktif.

## Status

| Tahap | Isi | Status |
| --- | --- | --- |
| 1 | Fondasi: skema, RLS, login, peran | selesai |
| 2 | Menu: kategori, produk, opsi | selesai |
| 3 | Kasir: buka shift, transaksi, pembayaran | selesai |
| 4 | Anti-bocor: PIN, diskon, void, log, tutup shift | selesai |
| 5 | Dashboard, pengujian, deploy, README | selesai (kecuali deploy Vercel) |

Deploy Vercel belum dilakukan: butuh akun Vercel pemilik proyek. Langkahnya ada di
`docs/setup-supabase.md` dan bagian Deploy di bawah.

## Akun demo

Dibuat oleh `supabase/seed.sql` (data fiktif):

| Email | Kata sandi | Peran | PIN supervisor |
| --- | --- | --- | --- |
| `owner@kafe.test` | `kafe12345` | owner | `123456` |
| `kasir@kafe.test` | `kafe12345` | kasir | — |

Halaman depan punya tombol **Coba sebagai kasir** / **Lihat sebagai owner** yang langsung
masuk ke akun demo (sekali klik, tanpa mengetik). Kredensialnya dibaca dari environment
`DEMO_*` di server; kosongkan variabel itu untuk menyembunyikan tombolnya.

`app_settings.demo_mode = true` di seed: menu dan PIN dikunci. Cara membukanya ada di
`docs/setup-supabase.md`.

## Tangkapan layar

| Kasir | Ringkasan shift |
| --- | --- |
| ![Terminal kasir](docs/screenshots/pos.jpg) | ![Shift dan tutup shift](docs/screenshots/shift.jpg) |

| Dashboard owner | Kelola menu |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.jpg) | ![Kelola menu](docs/screenshots/menu.jpg) |

| Log void & diskon | Masuk |
| --- | --- |
| ![Log](docs/screenshots/logs.jpg) | ![Login](docs/screenshots/login.jpg) |

## Fitur

**Kasir**
- Buka shift dengan modal awal; satu shift aktif per kasir.
- Pilih menu + opsi (maksimal satu per grup), nomor antrean naik per shift.
- Tunai menghitung kembalian; QRIS dicatat setelah kasir memeriksa pembayaran.
- Diskon dengan alasan + PIN supervisor.
- Void transaksi selama shift masih aktif, alasan + PIN.
- Tutup shift: hitung buta, selisih otomatis, alasan wajib bila selisih ≠ 0.
- Kirim ulang aman: `request_id` sama menghasilkan tepat satu transaksi, keranjang
  dibekukan saat koneksi putus.

**Owner**
- Kelola menu: kategori, produk, opsi; nonaktifkan, bukan hapus.
- Dashboard: omzet hari ini (Tunai/QRIS), menu terlaris, selisih per shift.
- Log void dan diskon: pelaku, penyetuju, alasan, nominal, waktu.
- Ganti PIN supervisor.

## Aturan uang & keamanan

- Uang `integer` rupiah, tanpa float.
- Batas keamanan ada di database: RLS di semua tabel, `shifts`/`orders`/`order_items`/
  `audit_logs` hanya ditulis lewat RPC, `supervisor_pins` tidak terbaca browser.
- Fungsi `security definer` memakai `set search_path = ''` dan memeriksa peran pemanggil.
- PIN di-hash dengan bcrypt (`pgcrypto`), 5 kali salah mengunci 15 menit.
- Cek peran di Next.js hanya untuk navigasi.

## Menjalankan

```bash
npm install
cp .env.example .env.local   # isi URL + publishable key Supabase
npm run dev
```

| Perintah | Isi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest (22 tes) |
| `npm run build` | Build produksi |
| `npx supabase test db` | pgTAP (butuh Docker; alternatif tanpa Docker di docs) |

## Database

Migrasi berurutan di `supabase/migrations/`:

1. `init_schema` — 10 tabel, constraint uang, index.
2. `rls_grants` — RLS, grant, policy per peran, `private.is_owner()`.
3. `profile_trigger` — baris `profiles` otomatis saat user dibuat.
4. `menu_demo_guard` — mode demo mengunci tulis menu.
5. `shift_order_rpc` — `open_shift`, `create_order` (tanpa diskon).
6. `discount_void_close_pin` — `create_order` final, `void_order`, `close_shift`, `set_pin`,
   `list_approvers`, `private.verify_pin`.
7. `audit_logs_grant` — owner membaca log dari UI.

Tes database (36 asersi pgTAP): `supabase/tests/database/0001_rls.test.sql` (18) dan
`0002_pos.test.sql` (18).

## Struktur

```
src/
  app/
    login/            # form login + server action
    (app)/            # shell setelah login, navigasi per peran
      pos/            # terminal kasir (client component + server action)
      shift/          # buka/tutup shift, daftar transaksi, void
      dashboard/      # omzet, menu terlaris, selisih shift
      menu/           # kelola menu
      logs/           # audit void & diskon
      settings/       # PIN supervisor
  components/         # nav, submit button, stage page
  lib/                # supabase client, uang, akses, order, shift, dashboard
  proxy.ts            # refresh sesi (Next 16)
supabase/
  migrations/         # skema, RLS, RPC
  tests/database/     # pgTAP
  seed.sql            # data demo + akun
```

## Deploy (Vercel)

1. Import repo ke Vercel, framework Next.js terdeteksi otomatis.
2. Environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `DEMO_CASHIER_EMAIL`, `DEMO_CASHIER_PASSWORD`
   - `DEMO_OWNER_EMAIL`, `DEMO_OWNER_PASSWORD`

   Empat `DEMO_*` hanya untuk tombol sekali-klik di halaman depan. Jangan beri awalan
   `NEXT_PUBLIC_`; nilainya tidak boleh sampai ke browser.
3. Supabase → Authentication → URL Configuration → isi Site URL dengan domain Vercel.
4. Matikan **Allow new users to sign up**.
5. Uji alur di URL produksi: halaman depan → tombol demo → transaksi → tutup shift.

Setelah dapat URL produksi, tambahkan link demo di bagian atas README ini.

## Batas yang diketahui

- `supabase test db` butuh Docker; di mesin pengembangan ini tidak ada, jadi tes pgTAP
  dijalankan langsung lewat klien Postgres (hasil 36/36 lolos).
- Tampilan dioptimalkan untuk tablet; tangkapan layar di `docs/screenshots/` diambil pada
  lebar 652px, jadi sidebar desktop belum terlihat di gambar.
- Single cafe, single shift per kasir, tanpa multi-cabang.

## Di luar cakupan

Layar barista, stok resep, mode offline, QRIS otomatis, struk thermal, kas masuk/keluar,
multi-cabang.
