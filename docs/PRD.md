# PRD Aplikasi Kasir Kafe

Nov 29, 2026 · @pititi

## Ringkasan

Aplikasi kasir berbasis web untuk satu kafe kecil, dengan nilai utama: **tahu ke mana uang kafe pergi, setiap shift**. Versi pertama adalah demo portofolio di GitHub.

**Masalah:** kas selisih saat tutup shift, void atau diskon tidak terlacak, dan input pesanan lambat atau salah saat ramai. Ini hipotesis dari riset web, belum divalidasi lewat wawancara.

**Target keberhasilan (usulan):**

- Pesanan 3 item selesai dibayar dalam waktu di bawah 30 detik.
- Setiap void dan diskon tercatat dengan pelaku, penyetuju, alasan, dan waktu.
- Selisih tunai terhitung otomatis saat tutup shift.

| Pengguna | Kebutuhan | Akses |
| --- | --- | --- |
| Kasir | Input cepat dan hitungan yang benar | Shift dan transaksi miliknya |
| Owner (sekaligus supervisor) | Mengawasi uang dan mengelola menu | Semua data, menu, PIN persetujuan |

## Fitur versi pertama (MVP)

| Fitur | Dianggap selesai jika |
| --- | --- |
| Login dan peran | Kasir tidak bisa membuka halaman atau data khusus owner |
| Kelola menu | Owner bisa tambah, ubah, dan nonaktifkan kategori, produk, serta opsi (gula, es, topping) |
| Buka shift | Modal awal wajib diisi; transaksi ditolak tanpa shift aktif; satu shift aktif per kasir |
| Transaksi | Pilih menu dan opsi, total otomatis, nomor antrean berurutan per shift |
| Pembayaran | Tunai menghitung kembalian; QRIS hanya dicatat manual setelah kasir memeriksa pembayaran |
| Void dan diskon | Wajib PIN supervisor dan alasan; void hanya selama shift transaksi masih aktif; data tidak dihapus |
| Tutup shift | Kasir mengisi uang fisik sebelum melihat angka sistem; jika ada selisih, alasan wajib diisi |
| Dashboard owner | Omzet harian, tunai vs QRIS, menu terlaris, selisih per shift, log void dan diskon |

**Rumus tutup shift:** kas seharusnya = modal awal + penjualan tunai yang tidak di-void. Selisih = uang fisik − kas seharusnya. Total QRIS dicocokkan manual dengan laporan penyedia QRIS.

**Di luar MVP:** layar barista, stok berbasis resep, mode offline, pembayaran QRIS otomatis, cetak struk thermal, kas masuk/keluar, dan multi-cabang.

## Alur pengguna

Kasir mengulang transaksi selama shift aktif, lalu menutupnya dengan hitungan uang fisik.

&#91;embedded content: alur satu shift\]

**Diskon:** dipasang sebelum bayar, lalu supervisor memasukkan PIN dan alasan.

**Owner:** login, kelola menu, lalu periksa dashboard, selisih shift, dan log persetujuan.

**Kasus gagal:** jika koneksi putus saat menyimpan, keranjang tetap ada dan bisa dikirim ulang tanpa membuat transaksi ganda. Jika PIN salah 5 kali, persetujuan dikunci sementara.

## Database Supabase

Semua uang disimpan sebagai bilangan bulat rupiah, dan harga disalin ke item pesanan agar riwayat tidak berubah saat menu diedit.

| Tabel | Kolom utama |
| --- | --- |
| profiles | id (dari auth.users), name, role: owner/cashier |
| supervisor\_pins | user\_id, pin\_hash, failed\_count, locked\_until |
| categories | id, name, is\_active |
| products | id, category\_id, name, price, is\_active |
| product\_options | id, product\_id, group\_name, name, extra\_price, is\_active |
| shifts | id, cashier\_id, opened\_at, closed\_at, opening\_cash, expected\_cash, actual\_cash, difference, note |
| orders | id, request\_id (unik), shift\_id, queue\_no, subtotal, discount, total, payment\_method, cash\_received, change, status: paid/void |
| order\_items | id, order\_id, product\_id, product\_name, unit\_price (termasuk opsi), qty, options (jsonb) |
| audit\_logs | id, order\_id, action: discount/void, actor\_id, approver\_id, reason, amount, created\_at |

**Fungsi database (RPC):** open\_shift, create\_order, void\_order, close\_shift, set\_pin. Harga, total, nomor antrean, selisih, dan pemeriksaan PIN dihitung di database, bukan dipercaya dari browser.

**Aturan keamanan:**

- Aktifkan Row Level Security (RLS) di semua tabel.
- Kasir hanya membaca menu, profilnya, serta shift dan transaksinya. Owner membaca data laporan dan mengubah menu.
- Tulis ke shifts, orders, order\_items, dan audit\_logs hanya lewat RPC. Tidak ada akses ubah atau hapus langsung.
- supervisor\_pins tidak bisa dibaca dari browser. PIN disimpan sebagai hash.
- Fungsi security definer wajib memeriksa identitas dan peran pemanggil, mengunci search\_path, dan membatasi hak eksekusi.
- PIN salah dikembalikan sebagai hasil gagal, bukan exception, agar hitungan percobaan tidak ikut dibatalkan.
- Kunci service\_role atau secret tidak boleh masuk kode browser maupun GitHub.
- Pengguna tidak bisa mengubah role sendiri, dan pendaftaran publik dimatikan.
- Kasir tidak menerima expected\_cash sebelum mengirim hitungan uang fisik.

## Teknologi dan deploy

Usulan: Next.js, TypeScript, Tailwind CSS, serta Supabase (Auth dan Postgres), di-host di Vercel. Tampilan diutamakan untuk tablet dan tetap bisa dipakai di ponsel.

**Halaman:** /login, /pos, /shift, /dashboard, /menu, /logs, /settings (PIN).

1. Buat proyek Supabase, lalu simpan skema, RLS, dan RPC sebagai file migrasi di repo.
2. Isi data contoh dan buat akun demo.
3. Push ke GitHub tanpa file .env.local; sertakan .env.example.
4. Impor repo ke Vercel, lalu isi URL Supabase dan publishable (atau anon) key di environment variables.
5. Atur Site URL di pengaturan Auth Supabase, lalu uji alur di URL produksi.

## Tahapan pengerjaan

- [ ] Fondasi: proyek, database, login, peran, RLS.
- [ ] Menu: kelola kategori, produk, dan opsi.
- [ ] Kasir: buka shift, transaksi, pembayaran.
- [ ] Anti-bocor: PIN, diskon, void, log, tutup shift.
- [ ] Dashboard, pengujian, deploy, dan README.

**Uji wajib:** total dan selisih benar, klik bayar dua kali menghasilkan satu transaksi, kasir tidak bisa mengakses data owner lewat API, dan shift tertutup tidak bisa diubah.

## Checklist portofolio

- [ ] README: masalah, fitur, screenshot atau GIF, skema database, cara menjalankan, link demo.
- [ ] Akun demo kasir dan owner, hanya berisi data fiktif.
- [ ] Demo publik: PIN demo ditulis di README, ganti PIN dan edit menu dibatasi, data bisa di-reset. Akun bersama bisa diubah atau terkunci oleh pengunjung lain.

## Batas paket gratis

- **Vercel Hobby** hanya untuk pemakaian pribadi non-komersial ([sumber](https://vercel.com/docs/limits/fair-use-guidelines)). Jika aplikasi dijual atau dipakai untuk usaha, pindah ke Pro atau Enterprise.
- **Supabase Free** bisa menjeda proyek yang aktivitas databasenya terlalu sedikit selama seminggu ([sumber](https://supabase.com/docs/guides/platform/free-project-pausing)). Cek demo sebelum dibagikan ke perekrut.

Aturan paket diperiksa lewat hasil pencarian pada 29 November 2026.
