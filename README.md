# Kasir Kafe

Aplikasi kasir web untuk satu kafe kecil. Nilai utamanya bukan "aplikasi POS", tapi
**tahu ke mana uang kafe pergi, setiap shift**: harga, total, nomor antrean, dan selisih kas
dihitung database; void dan diskon wajib PIN supervisor + alasan + tercatat.

Ini demo portofolio. Seluruh data fiktif.

## Status

| Tahap | Isi | Status |
| --- | --- | --- |
| 1 | Fondasi: skema, RLS, login, peran | selesai |
| 2 | Menu: kategori, produk, opsi | selesai |
| 3 | Kasir: buka shift, transaksi, pembayaran | belum |
| 4 | Anti-bocor: PIN, diskon, void, log, tutup shift | belum |
| 5 | Dashboard, pengujian, deploy, README | belum |

Tahap 3 belum ada: halaman `/pos` dan `/shift` masih menjelaskan isi yang menyusul.

`/menu` lengkap: tambah/ubah/nonaktifkan kategori, produk, dan opsi. Menu tidak pernah dihapus.
Saat `app_settings.demo_mode = true` (default di seed), database menolak semua perubahan menu —
lihat `docs/setup-supabase.md` untuk membukanya.

## Menjalankan

```bash
npm install
cp .env.example .env.local   # isi URL dan publishable key Supabase
npm run dev
```

Setup database, akun demo, dan PIN: lihat `docs/setup-supabase.md`.

**Akun demo** (data fiktif, dibuat oleh `supabase/seed.sql`):

| Email | Kata sandi | Peran | PIN supervisor |
| --- | --- | --- | --- |
| `owner@kafe.test` | `kafe12345` | owner | `123456` |
| `kasir@kafe.test` | `kafe12345` | kasir | — |

## Perintah

| Perintah | Isi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest |
| `npm run build` | Build produksi |
| `npx supabase test db` | Tes pgTAP (butuh Docker atau `--db-url`) |

## Arsitektur

Batas keamanan ada di database: RLS aktif di semua tabel, `shifts`/`orders`/`order_items`/
`audit_logs` hanya ditulis lewat RPC, dan `supervisor_pins` tidak bisa dibaca browser.
Pengecekan peran di Next.js hanya untuk navigasi. Detail: `docs/architecture.md`,
keputusan produk: `docs/PRD.md`.

Stack: Next.js 16 (App Router), TypeScript strict, Tailwind CSS v4, Supabase (Auth + Postgres),
Vitest, pgTAP.
