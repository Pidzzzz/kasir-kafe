-- Data contoh. Aman dijalankan ulang: id tetap, konflik diabaikan.
-- Akun demo tidak dibuat di sini; lihat docs/setup-supabase.md.

insert into public.app_settings (id, demo_mode)
values (1, true)
on conflict (id) do nothing;

-- Akun demo (fiktif). Kata sandi dan PIN demo ditulis di README.
-- Ditaruh di seed agar proyek bisa dipulihkan lewat `supabase db push --include-seed`.
-- Trigger private.handle_new_user membuat baris profiles dari raw_user_meta_data.name.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values
  (
    '00000000-0000-0000-0000-000000000000',
    'a0000000-0000-4000-8000-000000000001',
    'authenticated', 'authenticated', 'owner@kafe.test',
    extensions.crypt('kafe12345', extensions.gen_salt('bf', 10)), now(),
    '{"provider":"email","providers":["email"]}', '{"name":"Sari (Owner)"}',
    now(), now(), '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'a0000000-0000-4000-8000-000000000002',
    'authenticated', 'authenticated', 'kasir@kafe.test',
    extensions.crypt('kafe12345', extensions.gen_salt('bf', 10)), now(),
    '{"provider":"email","providers":["email"]}', '{"name":"Budi (Kasir)"}',
    now(), now(), '', '', '', ''
  )
on conflict (id) do nothing;

insert into auth.identities (
  id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
) values
  (
    gen_random_uuid(), 'a0000000-0000-4000-8000-000000000001',
    'a0000000-0000-4000-8000-000000000001',
    '{"sub":"a0000000-0000-4000-8000-000000000001","email":"owner@kafe.test","email_verified":true,"phone_verified":false}',
    'email', now(), now(), now()
  ),
  (
    gen_random_uuid(), 'a0000000-0000-4000-8000-000000000002',
    'a0000000-0000-4000-8000-000000000002',
    '{"sub":"a0000000-0000-4000-8000-000000000002","email":"kasir@kafe.test","email_verified":true,"phone_verified":false}',
    'email', now(), now(), now()
  )
on conflict do nothing;

update public.profiles set role = 'owner'
where id = 'a0000000-0000-4000-8000-000000000001';

-- PIN demo: 123456. Ganti sebelum demo dibagikan.
insert into public.supervisor_pins (user_id, pin_hash)
values (
  'a0000000-0000-4000-8000-000000000001',
  extensions.crypt('123456', extensions.gen_salt('bf', 10))
)
on conflict (user_id) do update set
  pin_hash = excluded.pin_hash,
  failed_count = 0,
  locked_until = null;

insert into public.categories (id, name) values
  ('11111111-1111-4111-8111-111111111101', 'Kopi'),
  ('11111111-1111-4111-8111-111111111102', 'Non-Kopi'),
  ('11111111-1111-4111-8111-111111111103', 'Makanan Ringan')
on conflict (id) do nothing;

insert into public.products (id, category_id, name, price) values
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Espresso', 18000),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 'Americano', 22000),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111101', 'Kopi Susu Gula Aren', 25000),
  ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111101', 'Cappuccino', 28000),
  ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111102', 'Matcha Latte', 28000),
  ('22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111102', 'Teh Lemon', 20000),
  ('22222222-2222-4222-8222-222222222207', '11111111-1111-4111-8111-111111111103', 'Croissant Butter', 22000),
  ('22222222-2222-4222-8222-222222222208', '11111111-1111-4111-8111-111111111103', 'Roti Bakar Srikaya', 18000)
on conflict (id) do nothing;

-- Opsi: maksimal satu per group_name.
insert into public.product_options (id, product_id, group_name, name, extra_price) values
  ('33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222201', 'Gula', 'Tanpa gula', 0),
  ('33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222201', 'Gula', 'Normal', 0),
  ('33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222202', 'Gula', 'Tanpa gula', 0),
  ('33333333-3333-4333-8333-333333333304', '22222222-2222-4222-8222-222222222202', 'Gula', 'Normal', 0),
  ('33333333-3333-4333-8333-333333333305', '22222222-2222-4222-8222-222222222202', 'Es', 'Panas', 0),
  ('33333333-3333-4333-8333-333333333306', '22222222-2222-4222-8222-222222222202', 'Es', 'Dingin', 2000),
  ('33333333-3333-4333-8333-333333333307', '22222222-2222-4222-8222-222222222203', 'Gula', 'Normal', 0),
  ('33333333-3333-4333-8333-333333333308', '22222222-2222-4222-8222-222222222203', 'Gula', 'Less sugar', 0),
  ('33333333-3333-4333-8333-333333333309', '22222222-2222-4222-8222-222222222203', 'Es', 'Dingin', 0),
  ('33333333-3333-4333-8333-333333333310', '22222222-2222-4222-8222-222222222204', 'Es', 'Panas', 0),
  ('33333333-3333-4333-8333-333333333311', '22222222-2222-4222-8222-222222222204', 'Es', 'Dingin', 2000),
  ('33333333-3333-4333-8333-333333333312', '22222222-2222-4222-8222-222222222204', 'Topping', 'Extra shot', 5000),
  ('33333333-3333-4333-8333-333333333313', '22222222-2222-4222-8222-222222222205', 'Susu', 'Susu sapi', 0),
  ('33333333-3333-4333-8333-333333333314', '22222222-2222-4222-8222-222222222205', 'Susu', 'Oat milk', 6000),
  ('33333333-3333-4333-8333-333333333315', '22222222-2222-4222-8222-222222222206', 'Es', 'Dingin', 0),
  ('33333333-3333-4333-8333-333333333316', '22222222-2222-4222-8222-222222222206', 'Es', 'Panas', 0)
on conflict (id) do nothing;
