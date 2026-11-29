# Arsitektur Aplikasi Kasir Kafe

## 1. Gambaran

```mermaid
flowchart LR
  B[Browser: tablet atau ponsel] --> N[Next.js di Vercel]
  N --> A[Supabase Auth]
  N --> D[(Postgres: RLS)]
  N --> R[RPC]
  R --> D
  B -. publishable key + sesi user .-> D
```

Publishable key bersifat publik, sehingga pengguna yang login bisa memanggil API Supabase
tanpa lewat UI. Karena itu **batas keamanan ada di database** (grant, RLS, RPC).
Pengecekan peran di Next.js hanya untuk navigasi dan pengalaman pengguna.

- Baca data: Server Component dengan sesi pengguna.
- Tulis menu: Server Action, dibatasi RLS khusus owner.
- Tulis transaksi, shift, dan PIN: hanya lewat RPC.
- Tidak memakai kunci service_role/secret di aplikasi.

## 2. Struktur folder

```
src/
  app/
    login/
    pos/          # kasir
    shift/        # kasir: buka dan tutup
    dashboard/    # owner
    menu/         # owner
    logs/         # owner
    settings/     # owner: PIN
  components/
  lib/
    supabase/     # client.ts, server.ts, database.types.ts
    money.ts      # format rupiah, pratinjau total
  proxy.ts        # refresh sesi (Next.js 16+; versi lama: middleware.ts)
supabase/
  migrations/
  tests/
  seed.sql
docs/
.env.example
```

`.env.example`:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

## 3. Auth dan peran

- Login email dan password. Pendaftaran publik dimatikan.
- Peran (`owner` atau `cashier`) disimpan di `profiles.role`, bukan di metadata yang bisa diubah user.
- Akun demo dibuat oleh pemilik proyek, lalu diberi baris `profiles`.
- Di server, verifikasi pengguna dengan `getClaims()` atau `getUser()`, jangan hanya `getSession()`.
- Owner sekaligus supervisor. Hanya kasir yang membuka shift dan bertransaksi.

## 4. Model data

Primary key berupa `uuid`, waktu berupa `timestamptz`, uang berupa `integer` rupiah.

| Tabel | Kolom | Batasan penting |
| --- | --- | --- |
| profiles | id, name, role | id mengacu ke auth.users |
| supervisor_pins | user_id, pin_hash, failed_count, locked_until | satu baris per owner |
| categories | id, name, is_active | |
| products | id, category_id, name, price, is_active | price >= 0 |
| product_options | id, product_id, group_name, name, extra_price, is_active | extra_price >= 0 |
| shifts | id, cashier_id, opened_at, counted_at, closed_at, opening_cash, expected_cash, actual_cash, difference, note | unik cashier_id saat closed_at null; nominal input >= 0 |
| orders | id, request_id, shift_id, queue_no, subtotal, discount, total, payment_method, cash_received, change, status, created_at | request_id unik; (shift_id, queue_no) unik |
| order_items | id, order_id, product_id, product_name, unit_price, qty, options | qty > 0 |
| audit_logs | id, order_id, action, actor_id, approver_id, reason, amount, created_at | reason tidak kosong |
| app_settings | id, demo_mode | tepat satu baris |

Batasan tambahan pada `orders`:

- `0 <= discount <= subtotal` dan `total = subtotal - discount`.
- `payment_method` bernilai `cash` atau `qris`; `status` bernilai `paid` atau `void`.
- Tunai: `cash_received >= total` dan `change = cash_received - total`.
- QRIS: `cash_received` dan `change` bernilai null.

`unit_price` sudah termasuk opsi. `product_name` dan `options` adalah salinan saat transaksi.
Menu dinonaktifkan, bukan dihapus. Aturan pemilihan opsi di MVP: maksimal satu per `group_name`,
dan boleh tidak memilih.

## 5. Hak akses

| Data | Kasir | Owner |
| --- | --- | --- |
| profiles | baca miliknya | baca semua |
| categories, products, product_options | baca yang aktif | baca semua, tambah, ubah |
| shifts, orders, order_items | baca miliknya | baca semua |
| audit_logs | tidak ada | baca |
| supervisor_pins | tidak ada | tidak ada (hanya lewat RPC) |
| app_settings | baca | baca |

- `anon` tidak punya akses ke tabel maupun RPC.
- Cabut insert, update, delete pada tabel transaksi, `audit_logs`, `profiles`,
  `supervisor_pins`, dan `app_settings` dari `anon` dan `authenticated`.
- Fungsi bantu peran (`private.is_owner()`) ditaruh di skema `private` yang tidak diekspos API,
  agar policy `profiles` tidak rekursif. Beri `authenticated` hak usage skema dan execute fungsi itu saja.
- View laporan memakai `security_invoker = true` agar RLS tetap berlaku.

## 6. Status shift

| Status | Kondisi | Yang boleh |
| --- | --- | --- |
| Aktif | counted_at null, closed_at null | transaksi, void, kirim hitungan kas |
| Sudah dihitung | counted_at terisi, closed_at null | isi alasan selisih |
| Tertutup | closed_at terisi | baca saja |

Hitungan uang fisik dikunci pada pengiriman pertama. Ini mencegah kasir mengubah angka
setelah tahu ada selisih.

Batasan: kasir bisa membaca transaksinya sendiri, jadi ia tetap bisa menjumlahkan sendiri
kas yang seharusnya. "Hitung buta" hanya berlaku di tampilan, bukan jaminan keamanan.

## 7. Kontrak RPC

Semua RPC mengembalikan `jsonb`: `{ "ok": true, "data": {...} }`
atau `{ "ok": false, "code": "..." }`. Parameter harga dan total tidak diterima.

| RPC | Pemanggil | Parameter |
| --- | --- | --- |
| open_shift | kasir | p_opening_cash |
| create_order | kasir | p_request_id, p_shift_id, p_items, p_payment_method, p_cash_received, p_discount, p_approver_id, p_pin, p_reason |
| void_order | kasir | p_order_id, p_approver_id, p_pin, p_reason |
| close_shift | kasir | p_shift_id, p_actual_cash, p_note |
| set_pin | owner | p_current_pin, p_new_pin |

`p_items`: `[{ "product_id": "uuid", "qty": 2, "option_ids": ["uuid"] }]`.
Daftar supervisor untuk `p_approver_id` diambil lewat fungsi baca `list_approvers()`
yang hanya mengembalikan id dan nama owner.

### create_order (satu transaksi database)

1. Cek pemanggil adalah kasir.
2. Kunci baris shift (`for update`) dan pastikan milik pemanggil.
3. Jika `request_id` sudah ada pada shift itu, kembalikan order lama. Berhenti.
4. Pastikan shift aktif.
5. Validasi item tidak kosong, qty > 0, produk, kategori, dan opsi aktif, serta opsi milik produknya.
6. Hitung subtotal dari harga di database.
7. Jika diskon > 0, wajib alasan dan lolos pemeriksaan PIN.
8. Validasi pembayaran dan hitung kembalian.
9. Ambil `queue_no` = nomor terbesar pada shift + 1. Nomor milik order void tidak dipakai ulang.
10. Simpan order, item, dan log diskon bila ada.

Kunci shift pada langkah 2 membuat transaksi dalam satu shift berjalan bergantian.
`void_order` dan `close_shift` wajib mengambil kunci yang sama.

### void_order

Syarat: shift milik pemanggil dan masih aktif, order berstatus `paid`, alasan terisi, PIN benar.
Ubah status menjadi `void` dan tulis log dengan `amount = total`.
Pengembalian uang QRIS dilakukan di luar aplikasi.

### close_shift

1. Panggilan pertama menyimpan `actual_cash` dan `counted_at`, lalu menghitung:
   `expected_cash = opening_cash + total order tunai berstatus paid`,
   `difference = actual_cash - expected_cash`.
2. Jika selisih 0, atau `p_note` terisi, set `closed_at`.
3. Jika ada selisih tanpa alasan, kembalikan `NOTE_REQUIRED` beserta angka selisih.
   Hitungan tetap tersimpan (jangan raise exception).
4. Panggilan berikutnya hanya menerima alasan. `p_actual_cash` diabaikan.

### PIN

- 6 digit, di-hash dengan `pgcrypto` (bcrypt).
- Approver wajib berperan owner.
- Kunci baris PIN (`for update`) saat memeriksa.
- Setelah 5 kali salah, kunci 15 menit. PIN benar mereset hitungan. Setelah masa kunci habis,
  hitungan mulai dari 0.
- PIN salah atau terkunci dikembalikan sebagai `ok: false`, bukan exception,
  dan tidak ada order atau void yang tersimpan.
- Setelah PIN lolos, jangan kembalikan `ok: false` untuk validasi lain tanpa membatalkan
  perubahan. Lakukan validasi biasa sebelum memeriksa PIN.
- `set_pin` memeriksa PIN lama jika sudah ada. PIN awal diisi lewat seed.

### Kode gagal

`FORBIDDEN`, `NO_ACTIVE_SHIFT`, `SHIFT_ALREADY_OPEN`, `INVALID_INPUT`, `ITEM_UNAVAILABLE`,
`PAYMENT_INSUFFICIENT`, `ORDER_NOT_VOIDABLE`, `PIN_INVALID`, `PIN_LOCKED`, `NOTE_REQUIRED`,
`DEMO_RESTRICTED`. UI menerjemahkannya ke pesan bahasa Indonesia.

## 8. Kirim ulang saat koneksi putus

- Buat `request_id` saat kasir pertama kali menekan Bayar.
- Simpan keranjang dan `request_id` di `sessionStorage`. PIN tidak boleh disimpan.
- Jika hasil tidak diketahui (jaringan putus atau timeout), bekukan isi keranjang.
  Kirim ulang dengan `request_id` yang sama sampai server memberi jawaban.
- Hapus keranjang dan `request_id` hanya setelah sukses.
- Jika server menjawab `ok: false`, tidak ada order tersimpan dan keranjang boleh diubah.
- Jika tab ditutup, `sessionStorage` hilang. Kasir memeriksa riwayat shift sebelum input ulang.

Ini bukan mode offline.

## 9. Laporan

- Omzet = jumlah `total` order berstatus `paid`.
- Pisahkan tunai dan QRIS. Order void tidak masuk omzet maupun menu terlaris.
- Batas hari memakai zona waktu `Asia/Makassar` (sesuaikan dengan lokasi kafe).
- QRIS dicocokkan manual dengan laporan penyedia.

## 10. Mode demo

Jika `app_settings.demo_mode = true`:

- `set_pin` mengembalikan `DEMO_RESTRICTED`.
- Policy tulis menu menolak perubahan, termasuk dari owner.
- UI menampilkan penanda "Mode demo".

Pembatasan ditegakkan di database, bukan hanya dengan menyembunyikan tombol.
`demo_mode` hanya diubah pemilik proyek lewat SQL.
Reset data dilakukan manual oleh pemilik proyek dan harus mencakup penghapusan data transaksi,
menutup sisa shift, serta mereset kunci PIN. Skripnya terpisah dari fitur aplikasi.
Akun kasir bersama tetap bisa dipakai bergantian oleh pengunjung.

## 11. Pengujian wajib

- Total, kembalian, dan selisih benar; order void tidak ikut dihitung.
- `request_id` yang sama menghasilkan satu order.
- Dua order bersamaan mendapat nomor antrean berbeda.
- Kasir A tidak bisa membaca atau mengubah data kasir B.
- Kasir tidak bisa menulis menu, role, atau tabel transaksi lewat API.
- `anon` tidak bisa memanggil RPC.
- Hitungan gagal PIN tersimpan, dan kunci aktif setelah 5 kali salah.
- Hitungan kas tidak bisa diubah setelah dikirim.
- Shift tertutup tidak menerima transaksi atau void.
- Mode demo menolak ubah menu dan PIN.

Tes yang melibatkan dua permintaan bersamaan memakai dua koneksi terpisah.

## 12. Deploy

1. Buat proyek Supabase, matikan pendaftaran publik.
2. Terapkan migrasi (`npx supabase link`, lalu `npx supabase db push`).
3. Buat akun demo, baris profil, menu contoh, dan PIN demo.
4. Impor repo ke Vercel dan isi dua environment variable.
5. Atur Site URL di Supabase Auth, lalu uji di URL produksi.

## 13. Belum diputuskan

- Perlukah peran supervisor terpisah dari owner?
- Siapa yang menutup shift jika kasir lupa atau berhalangan?
