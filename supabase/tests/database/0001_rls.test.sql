-- Tes RLS Tahap 1. Jalankan: npx supabase test db (butuh Docker atau --db-url).
begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(18);

-- Data uji: satu owner, dua kasir.
insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                        created_at, updated_at, confirmation_token, recovery_token,
                        email_change_token_new, email_change)
values
  ('aaaaaaaa-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'owner@test.local', 'x', now(),
   '{"provider":"email","providers":["email"]}', '{"name":"Owner Uji"}', now(), now(), '', '', '', ''),
  ('aaaaaaaa-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'kasir.a@test.local', 'x', now(),
   '{"provider":"email","providers":["email"]}', '{"name":"Kasir A"}', now(), now(), '', '', '', ''),
  ('aaaaaaaa-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'kasir.b@test.local', 'x', now(),
   '{"provider":"email","providers":["email"]}', '{"name":"Kasir B"}', now(), now(), '', '', '', '');

update public.profiles set role = 'owner' where id = 'aaaaaaaa-0000-4000-8000-000000000001';

insert into public.shifts (id, cashier_id, opening_cash)
values ('bbbbbbbb-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000003', 100000);

insert into public.categories (id, name)
values ('cccccccc-0000-4000-8000-000000000001', 'Uji Filter');

insert into public.products (id, category_id, name, price, is_active)
values ('dddddddd-0000-4000-8000-000000000001',
        'cccccccc-0000-4000-8000-000000000001', 'Produk Nonaktif', 10000, false);

select has_table('public', 'profiles', 'tabel profiles ada');
select has_table('public', 'supervisor_pins', 'tabel supervisor_pins ada');
select has_table('public', 'orders', 'tabel orders ada');
select has_table('public', 'audit_logs', 'tabel audit_logs ada');

select ok(
  (select bool_and(c.relrowsecurity) from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'),
  'RLS aktif di semua tabel public'
);

-- anon tidak punya akses.
set local role anon;
select throws_ok('select 1 from public.profiles', '42501', null,
  'anon tidak bisa membaca profiles');
reset role;

-- Kasir A.
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';

select results_eq(
  'select id from public.profiles order by id',
  $$values ('aaaaaaaa-0000-4000-8000-000000000002'::uuid)$$,
  'kasir hanya membaca profilnya sendiri'
);

select is_empty(
  'select id from public.shifts',
  'kasir tidak membaca shift kasir lain'
);

select throws_ok(
  'insert into public.orders (request_id, shift_id, queue_no, subtotal, total, payment_method) values (gen_random_uuid(), ''bbbbbbbb-0000-4000-8000-000000000001'', 1, 0, 0, ''cash'')',
  '42501', null, 'kasir tidak bisa menulis orders langsung'
);

select throws_ok(
  'select 1 from public.supervisor_pins', '42501', null,
  'supervisor_pins tidak terbaca authenticated'
);

select is_empty(
  'select 1 from public.audit_logs',
  'kasir tidak membaca audit_logs'
);

select throws_ok(
  'insert into public.categories (name) values (''Kasir Nyasar'')',
  '42501', null, 'kasir tidak bisa menambah kategori'
);

select is(
  (select count(*)::int from public.products where name = 'Produk Nonaktif'), 0,
  'kasir tidak melihat produk nonaktif'
);

reset role;

-- Owner.
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';

select is(
  (select count(*)::int from public.profiles where id::text like 'aaaaaaaa-%'), 3,
  'owner membaca semua profil uji'
);

select is(
  (select count(*)::int from public.shifts where id::text like 'bbbbbbbb-%'), 1,
  'owner membaca semua shift uji'
);

select is(
  (select demo_mode from public.app_settings where id = 1), true,
  'seed menyalakan mode demo'
);

select throws_ok(
  'insert into public.categories (name) values (''Tertolak Demo'')',
  '42501', null, 'mode demo mengunci tulis menu'
);

reset role;

update public.app_settings set demo_mode = false where id = 1;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';

select lives_ok(
  'insert into public.categories (name) values (''Uji Owner'')',
  'owner bisa menambah kategori saat mode demo mati'
);
reset role;

select * from finish();
rollback;
