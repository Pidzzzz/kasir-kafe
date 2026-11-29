# Menyiapkan Supabase

Proyek: `https://csslvykelmzstrkwgooy.supabase.co` (region pilihan pemilik proyek).
Kunci publishable ada di `.env.local`; file itu tidak di-commit.

## 1. Terapkan migrasi

**Cara A — CLI (butuh password database dari Project Settings → Database):**

```bash
npx supabase link --project-ref csslvykelmzstrkwgooy
npx supabase db push
```

**Cara B — SQL Editor:** jalankan isi file berikut berurutan, salin-tempel:

1. `supabase/migrations/20261130000001_init_schema.sql`
2. `supabase/migrations/20261130000002_rls_grants.sql`
3. `supabase/migrations/20261130000003_profile_trigger.sql`
4. `supabase/seed.sql` (menu contoh + `app_settings.demo_mode = true`)

Migrasi sudah mengaktifkan RLS pada setiap tabel, jadi toggle
"Enable RLS on new tables automatically" di dashboard tidak perlu dinyalakan.

## 2. Matikan pendaftaran publik

Dashboard → Authentication → Sign In / Providers → matikan **Allow new users to sign up**.
Tanpa ini, siapa pun bisa membuat akun (akun tanpa profil tetap tidak bisa masuk ke aplikasi,
tapi jangan bergantung pada itu).

## 3. Buat akun demo

Dashboard → Authentication → Users → **Add user** (centang auto-confirm), dua akun:

| Email | Peran |
| --- | --- |
| `owner@kafe.test` | owner |
| `kasir@kafe.test` | cashier |

Trigger `private.handle_new_user` otomatis membuat baris `profiles` dengan peran default
`cashier`. Jadikan owner, lalu isi PIN 6 digit:

```sql
update public.profiles set role = 'owner' where id = (
  select id from auth.users where email = 'owner@kafe.test'
);

insert into public.supervisor_pins (user_id, pin_hash)
select id, extensions.crypt('123456', extensions.gen_salt('bf', 10))
from auth.users where email = 'owner@kafe.test'
on conflict (user_id) do update set pin_hash = excluded.pin_hash, failed_count = 0, locked_until = null;
```

Ganti PIN `123456` sebelum demo dibagikan. PIN hanya disimpan sebagai hash.

## 4. Periksa

```bash
curl "https://csslvykelmzstrkwgooy.supabase.co/rest/v1/profiles?select=id" \
  -H "apikey: $NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
```

Tanpa sesi user, permintaan ini harus gagal (401/403). Kalau mengembalikan data, RLS bocor —
jangan lanjut.

## 5. Tes database

`npx supabase test db` butuh Docker (tidak tersedia di mesin pengembangan ini) atau
koneksi langsung:

```bash
npx supabase test db --db-url "postgresql://postgres:<password>@db.csslvykelmzstrkwgooy.supabase.co:5432/postgres"
```

Jangan jalankan perintah destruktif ke database remote tanpa izin.
