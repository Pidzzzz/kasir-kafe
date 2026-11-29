-- Tes RPC kasir: shift, transaksi, diskon, void, tutup shift.
-- Jalankan dengan klien Postgres (lihat docs/setup-supabase.md §6).
begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(18);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                        created_at, updated_at, confirmation_token, recovery_token,
                        email_change_token_new, email_change)
values
  ('cccccccc-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'owner2@test.local', 'x', now(),
   '{"provider":"email","providers":["email"]}', '{"name":"Owner Uji 2"}', now(), now(), '', '', '', ''),
  ('cccccccc-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'kasir2@test.local', 'x', now(),
   '{"provider":"email","providers":["email"]}', '{"name":"Kasir Uji 2"}', now(), now(), '', '', '', '');

update public.profiles set role = 'owner' where id = 'cccccccc-0000-4000-8000-000000000001';

insert into public.supervisor_pins (user_id, pin_hash)
values ('cccccccc-0000-4000-8000-000000000001',
        extensions.crypt('111111', extensions.gen_salt('bf', 10)));

insert into public.categories (id, name)
values ('cccccccc-0000-4000-8000-000000000101', 'Kategori Uji RPC');

insert into public.products (id, category_id, name, price)
values ('cccccccc-0000-4000-8000-000000000201', 'cccccccc-0000-4000-8000-000000000101', 'Produk Uji', 20000);

insert into public.product_options (id, product_id, group_name, name, extra_price)
values ('cccccccc-0000-4000-8000-000000000301', 'cccccccc-0000-4000-8000-000000000201', 'Es', 'Dingin', 2000);

-- anon tidak bisa memanggil RPC
set local role anon;
select throws_ok('select public.open_shift(1000)', '42501', null,
  'anon tidak bisa memanggil open_shift');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000002","role":"authenticated"}';

select is(
  ((select public.open_shift(50000)) ->> 'ok'), 'true',
  'kasir bisa membuka shift'
);

select is(
  ((select public.open_shift(50000)) ->> 'code'), 'SHIFT_ALREADY_OPEN',
  'shift ganda ditolak'
);

select is(
  ((select public.create_order(
    'd0000000-0000-4000-8000-000000000001',
    (select id from public.shifts where cashier_id = 'cccccccc-0000-4000-8000-000000000002' and closed_at is null),
    '[{"product_id":"cccccccc-0000-4000-8000-000000000201","qty":2,"option_ids":["cccccccc-0000-4000-8000-000000000301"]}]'::jsonb,
    'cash', 50000, 0
  )) -> 'data' ->> 'total'), '44000',
  'total dihitung dari harga database termasuk opsi'
);

select is(
  ((select public.create_order(
    'd0000000-0000-4000-8000-000000000001',
    (select id from public.shifts where cashier_id = 'cccccccc-0000-4000-8000-000000000002' and closed_at is null),
    '[{"product_id":"cccccccc-0000-4000-8000-000000000201","qty":2,"option_ids":["cccccccc-0000-4000-8000-000000000301"]}]'::jsonb,
    'cash', 50000, 0
  )) -> 'data' ->> 'queue_no'), '1',
  'request_id sama tidak menambah antrean'
);

select is(
  ((select public.create_order(
    'd0000000-0000-4000-8000-000000000001',
    (select id from public.shifts where cashier_id = 'cccccccc-0000-4000-8000-000000000002' and closed_at is null),
    '[{"product_id":"cccccccc-0000-4000-8000-000000000201","qty":2,"option_ids":["cccccccc-0000-4000-8000-000000000301"]}]'::jsonb,
    'cash', 50000, 0
  )) -> 'data' ->> 'change'), '6000',
  'kembalian dihitung di database'
);

select is(
  ((select public.create_order(
    'd0000000-0000-4000-8000-000000000002',
    (select id from public.shifts where cashier_id = 'cccccccc-0000-4000-8000-000000000002' and closed_at is null),
    '[{"product_id":"cccccccc-0000-4000-8000-000000000201","qty":1}]'::jsonb,
    'qris', null, 0
  )) -> 'data' ->> 'queue_no'), '2',
  'transaksi QRIS mendapat antrean berikutnya'
);

select is(
  ((select public.create_order(
    'd0000000-0000-4000-8000-000000000003',
    (select id from public.shifts where cashier_id = 'cccccccc-0000-4000-8000-000000000002' and closed_at is null),
    '[{"product_id":"cccccccc-0000-4000-8000-000000000201","qty":1}]'::jsonb,
    'cash', 1000, 0
  )) ->> 'code'), 'PAYMENT_INSUFFICIENT',
  'tunai kurang ditolak'
);

select is(
  ((select public.create_order(
    'd0000000-0000-4000-8000-000000000004',
    (select id from public.shifts where cashier_id = 'cccccccc-0000-4000-8000-000000000002' and closed_at is null),
    '[{"product_id":"cccccccc-0000-4000-8000-000000000201","qty":1}]'::jsonb,
    'cash', 25000, 2000, 'cccccccc-0000-4000-8000-000000000001', '999999', 'Promo uji'
  )) ->> 'code'), 'PIN_INVALID',
  'diskon dengan PIN salah ditolak'
);

select is(
  ((select public.create_order(
    'd0000000-0000-4000-8000-000000000004',
    (select id from public.shifts where cashier_id = 'cccccccc-0000-4000-8000-000000000002' and closed_at is null),
    '[{"product_id":"cccccccc-0000-4000-8000-000000000201","qty":1}]'::jsonb,
    'cash', 25000, 2000, 'cccccccc-0000-4000-8000-000000000001', '111111', 'Promo uji'
  )) -> 'data' ->> 'total'), '18000',
  'diskon dengan PIN benar mengurangi total'
);

reset role;

select is(
  (select count(*)::int from public.audit_logs
    where order_id = (select id from public.orders where request_id = 'd0000000-0000-4000-8000-000000000004')
      and action = 'discount' and amount = 2000),
  1, 'diskon tercatat di audit log'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000002","role":"authenticated"}';

select is(
  ((select public.void_order(
    (select id from public.orders where request_id = 'd0000000-0000-4000-8000-000000000001'),
    'cccccccc-0000-4000-8000-000000000001', '000000', 'Salah input'
  )) ->> 'code'), 'PIN_INVALID',
  'void dengan PIN salah ditolak'
);

select is(
  ((select public.void_order(
    (select id from public.orders where request_id = 'd0000000-0000-4000-8000-000000000001'),
    'cccccccc-0000-4000-8000-000000000001', '111111', 'Salah input'
  )) ->> 'ok'), 'true',
  'void dengan PIN benar berhasil'
);

select is(
  ((select public.void_order(
    (select id from public.orders where request_id = 'd0000000-0000-4000-8000-000000000001'),
    'cccccccc-0000-4000-8000-000000000001', '111111', 'Salah input'
  )) ->> 'code'), 'ORDER_NOT_VOIDABLE',
  'void dua kali ditolak'
);

select is(
  ((select public.close_shift(
    (select id from public.shifts where cashier_id = 'cccccccc-0000-4000-8000-000000000002' and closed_at is null),
    69000, null
  )) ->> 'code'), 'NOTE_REQUIRED',
  'selisih tanpa alasan meminta catatan'
);

select is(
  ((select public.close_shift(
    (select id from public.shifts where cashier_id = 'cccccccc-0000-4000-8000-000000000002' and closed_at is null),
    null, 'Kurang seribu'
  )) ->> 'ok'), 'true',
  'shift bisa ditutup setelah alasan diisi'
);

select is(
  ((select public.create_order(
    'd0000000-0000-4000-8000-000000000005',
    (select id from public.shifts where cashier_id = 'cccccccc-0000-4000-8000-000000000002' order by opened_at desc limit 1),
    '[{"product_id":"cccccccc-0000-4000-8000-000000000201","qty":1}]'::jsonb,
    'cash', 25000, 0
  )) ->> 'code'), 'NO_ACTIVE_SHIFT',
  'shift tertutup tidak menerima transaksi'
);

reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"cccccccc-0000-4000-8000-000000000001","role":"authenticated"}';

select is(
  ((select public.open_shift(1000)) ->> 'code'), 'FORBIDDEN',
  'owner tidak membuka shift'
);

reset role;

select * from finish();
rollback;
