# Menyiapkan Supabase

Proyek: `https://csslvykelmzstrkwgooy.supabase.co` (region ap-southeast-1).
Kunci publishable ada di `.env.local` dan tidak di-commit.

Catatan koneksi: host langsung `db.<ref>.supabase.co` hanya punya alamat IPv6, jadi dari
mesin tanpa IPv6 gunakan session pooler:

```
postgresql://postgres.csslvykelmzstrkwgooy:<password>@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres
```

## 1. Terapkan migrasi + seed

```bash
npx supabase db push \
  --remote "postgresql://postgres.csslvykelmzstrkwgooy:<password>@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres" \
  --include-seed --yes
```

`--include-seed` menjalankan `supabase/seed.sql`: menu contoh, `app_settings.demo_mode = true`,
dua akun demo, dan PIN demo. Aman dijalankan ulang (id tetap, konflik diabaikan).

Tanpa CLI: buka SQL Editor, jalankan semua file di `supabase/migrations/` berurutan menurut
nama (7 file pada Tahap 5), lalu `supabase/seed.sql`.

Migrasi sudah mengaktifkan RLS di setiap tabel, jadi toggle
"Enable RLS on new tables automatically" di dashboard tidak perlu dinyalakan.

## 2. Matikan pendaftaran publik

Dashboard → Authentication → Sign In / Providers → matikan **Allow new users to sign up**.

Status saat Tahap 5 selesai: **belum dimatikan** (`disable_signup = false`). Pendaftaran
masih menunggu konfirmasi email (`mailer_autoconfirm = false`), jadi akun baru belum bisa
login, tetapi matikan sebelum demo dibagikan.

## 3. Akun demo

Dibuat oleh seed (data fiktif):

| Email | Kata sandi | Peran | PIN supervisor |
| --- | --- | --- | --- |
| `owner@kafe.test` | `kafe12345` | owner | `123456` |
| `kasir@kafe.test` | `kafe12345` | cashier | — |

Trigger `private.handle_new_user` membuat baris `profiles` dari `raw_user_meta_data.name`.

Ganti kata sandi lewat Dashboard (Authentication → Users) dan PIN lewat SQL berikut sebelum
demo dibagikan:

```sql
insert into public.supervisor_pins (user_id, pin_hash)
select id, extensions.crypt('<pin-baru>', extensions.gen_salt('bf', 10))
from auth.users where email = 'owner@kafe.test'
on conflict (user_id) do update set
  pin_hash = excluded.pin_hash, failed_count = 0, locked_until = null;
```

## 4. Mode demo

`seed.sql` menyalakan `app_settings.demo_mode = true`. Selama menyala, RLS menolak semua
tulisan menu (kategori, produk, opsi) dan halaman `/menu` menyembunyikan formulir.

Untuk mengubah menu, matikan dulu lewat SQL Editor Supabase:

```sql
update public.app_settings set demo_mode = false where id = 1;
```

Nyalakan lagi sebelum demo dibagikan. Perubahan hanya bisa dilakukan pemilik proyek lewat SQL;
tidak ada tombol di aplikasi yang bisa mematikan mode demo.

## 5. Verifikasi RLS

Tanpa sesi user, permintaan tabel apa pun harus ditolak:

```bash
curl -s -o /dev/null -w "%{http_code}\n" \
  "https://csslvykelmzstrkwgooy.supabase.co/rest/v1/profiles?select=id" \
  -H "apikey: $NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
```

Harus `401` (grant ditolak), bukan `200`. Yang sudah diperiksa pada 30 Nov 2026:

- `anon` ditolak di `profiles`, `categories`, `supervisor_pins`, `orders` (401).
- Kasir hanya membaca profilnya sendiri; owner membaca semua.
- Kasir ditolak menulis `orders` dan `categories`, membaca `supervisor_pins` dan `audit_logs` (403).

## 6. Tes pgTAP

`npx supabase test db` menjalankan pgTAP di dalam container, jadi **Docker wajib**; `--db-url`
hanya mengganti target, bukan runtime-nya.

Di mesin tanpa Docker, file tes bisa dijalankan langsung dengan klien Postgres apa pun
(misalnya `psql` atau node-postgres) memakai connection string pooler. Hasil terakhir
(30 Nov 2026): **18/18 lolos**, termasuk RLS menu, mode demo, dan isolasi antar kasir.
Tes berjalan di dalam transaksi lalu `rollback`, jadi data demo tidak berubah.

## 7. Reset data demo

Belum ada skrip reset. Untuk sekarang, jalankan `db push --include-seed` ulang untuk
memulihkan menu dan akun, lalu hapus baris `orders`/`shifts` secara manual bila nanti ada
data transaksi. Jangan jalankan reset ke database remote tanpa izin.
