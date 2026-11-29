# Tahap 1 — Fondasi: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aplikasi kasir kafe dengan skema Supabase, RLS, login, dan pemisahan peran kasir/owner yang ditegakkan database.

**Architecture:** Next.js App Router membaca data lewat Server Component dengan sesi user; menulis hanya lewat RPC (belum ada di tahap ini). Batas keamanan ada di RLS + grant Postgres, bukan di UI. Sesi di-refresh di `src/proxy.ts`.

**Tech Stack:** Next.js 16.4, React 19, TypeScript strict, Tailwind CSS v4, `@supabase/supabase-js`, `@supabase/ssr`, Vitest, npm.

**Spec:** `docs/superpowers/specs/2026-11-30-stage-1-foundation-design.md`, `docs/architecture.md`, `docs/PRD.md`

## Global Constraints

- Uang = `integer` rupiah; tidak ada float.
- RLS aktif di semua tabel `public`; `shifts`, `orders`, `order_items`, `audit_logs`, `audit_logs`, `profiles`, `supervisor_pins`, `app_settings` tidak bisa ditulis klien.
- `anon` tidak punya grant tabel maupun RPC.
- Fungsi `security definer`: `set search_path = ''`, nama objek penuh skema, cek `auth.uid()`/peran, cabut EXECUTE dari `public` dan `anon`.
- PIN = hash `pgcrypto`, tidak pernah dibaca browser.
- Tidak ada `service_role`/secret di repo maupun kode browser.
- Nama kode/tabel/kolom bahasa Inggris; teks UI bahasa Indonesia.
- Server Component default; `"use client"` hanya untuk form login.
- Setiap aksi punya keadaan loading dan pesan gagal berbahasa Indonesia.

## Review Focus

- Login dengan password salah atau akun tanpa baris `profiles`: harus pesan gagal jelas, bukan 500.
- Kasir membuka `/dashboard` langsung: dialihkan, bukan melihat halaman kosong.
- `anon` (tanpa sesi) memanggil REST tabel: 401/403, tidak ada data.
- Sesi kedaluwarsa di tengah pemakaian: kembali ke `/login`, bukan layar kosong.

---

### Task 1: Skema, RLS, trigger profil

**Files:**
- Create: `supabase/migrations/20261130000001_init_schema.sql`
- Create: `supabase/migrations/20261130000002_rls_grants.sql`
- Create: `supabase/seed.sql`

**Interfaces:**
- Produces: tabel `public.profiles(id uuid pk, name text, role user_role)`, enum `user_role`, `payment_method`, `order_status`, `audit_action`; fungsi `private.is_owner() returns boolean`.

- [x] **Step 1:** Tulis migrasi skema (10 tabel + constraint uang sesuai architecture §4).
- [x] **Step 2:** Tulis migrasi RLS: `enable row level security`, revoke tulis, policy baca per peran, `private.is_owner()`.
- [x] **Step 3:** Seed menu contoh + `app_settings`.
- [x] **Step 4:** Verifikasi: migrasi + seed diterapkan ke proyek cloud lewat session pooler
  (`db push --remote … --include-seed`). Kedua akun demo login, `anon` ditolak, kasir/owner
  dipisah RLS. Tes pgTAP tetap belum dijalankan karena `supabase test db` butuh Docker.

### Task 2: Klien Supabase, tipe, aturan akses

**Files:**
- Create: `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/database.types.ts`
- Create: `src/lib/access.ts`, `src/lib/money.ts`
- Test: `src/lib/access.test.ts`, `src/lib/money.test.ts`

**Interfaces:**
- `type Role = 'owner' | 'cashier'`
- `canAccess(role: Role, pathname: string): boolean`
- `homePath(role: Role): string` → `/dashboard` untuk owner, `/pos` untuk kasir
- `formatRupiah(amount: number): string` → `Rp 25.000`

- [x] **Step 1:** Tes `canAccess`/`homePath` (kasir ditolak `/dashboard`, `/menu`, `/logs`, `/settings`; owner semua).
- [x] **Step 2:** Tes `formatRupiah` (0, 1000, 1250000).
- [x] **Step 3:** Implementasi + `createBrowserClient`/`createServerClient` berbasis cookie.
- [x] **Step 4:** `npm run test` lolos.

### Task 3: Proxy sesi + login

**Files:**
- Create: `src/proxy.ts`, `src/app/login/page.tsx`, `src/app/login/login-form.tsx`, `src/app/login/actions.ts`

- [x] **Step 1:** `src/proxy.ts` refresh token dengan `@supabase/ssr` dan matcher selain aset statis.
- [x] **Step 2:** `/login` memakai Server Component; kalau sudah login, redirect ke `homePath`.
- [x] **Step 3:** Form login (email+password, loading, pesan gagal Indonesia), lalu redirect sesuai peran.
- [x] **Step 4:** `npm run typecheck` lolos.

### Task 4: Shell per peran + halaman

**Files:**
- Create: `src/app/(app)/layout.tsx`, `src/app/(app)/pos/page.tsx`, `shift`, `dashboard`, `menu`, `logs`, `settings/page.tsx`
- Create: `src/app/(app)/actions.ts` (logout)
- Modify: `src/app/page.tsx` (redirect sesuai peran/sesi)

- [x] **Step 1:** Layout mengambil profil; tanpa sesi → `/login`; tanpa baris profil → halaman galat jelas.
- [x] **Step 2:** Navigasi disaring `canAccess`, plus badge peran dan tombol keluar.
- [x] **Step 3:** Setiap halaman menjaga peran sendiri (kasir → `/pos`), isi placeholder jujur ("belum tersedia di Tahap 1").
- [x] **Step 4:** `npm run lint && npm run typecheck && npm run build` lolos.

### Task 5: Konfigurasi + dokumentasi

**Files:**
- Create: `.env.example`, `.env.local` (tidak di-commit), `docs/setup-supabase.md`
- Modify: `package.json` (script `typecheck`, `test`), `README.md`, `.gitignore`

- [x] **Step 1:** Script `dev/lint/typecheck/test/build` tersedia.
- [x] **Step 2:** Dokumentasi cara buat akun demo + mengisi `profiles.role` + PIN awal.
- [x] **Step 3:** `git init`, commit tanpa `.env.local`.
