-- Tahap 1: skema inti.
-- Uang selalu integer rupiah. Riwayat transaksi menyalin harga & nama produk.

create extension if not exists pgcrypto with schema extensions;

create type public.user_role as enum ('owner', 'cashier');
create type public.payment_method as enum ('cash', 'qris');
create type public.order_status as enum ('paid', 'void');
create type public.audit_action as enum ('discount', 'void');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  role public.user_role not null default 'cashier',
  created_at timestamptz not null default now()
);

-- PIN hanya dibaca lewat RPC. Hash bcrypt dari pgcrypto.
create table public.supervisor_pins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  pin_hash text not null,
  failed_count integer not null default 0 check (failed_count >= 0),
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id),
  name text not null check (length(btrim(name)) > 0),
  price integer not null check (price >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.product_options (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  group_name text not null check (length(btrim(group_name)) > 0),
  name text not null check (length(btrim(name)) > 0),
  extra_price integer not null default 0 check (extra_price >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  cashier_id uuid not null references public.profiles (id),
  opened_at timestamptz not null default now(),
  counted_at timestamptz,
  closed_at timestamptz,
  opening_cash integer not null check (opening_cash >= 0),
  expected_cash integer check (expected_cash >= 0),
  actual_cash integer check (actual_cash >= 0),
  difference integer,
  note text,
  created_at timestamptz not null default now(),
  constraint shift_count_has_cash check (counted_at is null or actual_cash is not null),
  constraint shift_closed_after_count check (closed_at is null or counted_at is not null),
  constraint shift_note_not_blank check (note is null or length(btrim(note)) > 0)
);

-- Satu shift aktif per kasir.
create unique index shifts_one_open_per_cashier
  on public.shifts (cashier_id)
  where closed_at is null;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  shift_id uuid not null references public.shifts (id),
  queue_no integer not null check (queue_no > 0),
  subtotal integer not null check (subtotal >= 0),
  discount integer not null default 0 check (discount >= 0),
  total integer not null check (total >= 0),
  payment_method public.payment_method not null,
  cash_received integer check (cash_received >= 0),
  change integer check (change >= 0),
  status public.order_status not null default 'paid',
  created_at timestamptz not null default now(),
  constraint order_discount_within_subtotal check (discount <= subtotal),
  constraint order_total_matches check (total = subtotal - discount),
  constraint order_payment_matches check (
    (payment_method = 'cash'
      and cash_received is not null
      and cash_received >= total
      and change = cash_received - total)
    or (payment_method = 'qris' and cash_received is null and change is null)
  ),
  constraint order_queue_unique_per_shift unique (shift_id, queue_no)
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid not null references public.products (id),
  product_name text not null,
  unit_price integer not null check (unit_price >= 0),
  qty integer not null check (qty > 0),
  options jsonb not null default '[]'::jsonb,
  constraint order_item_options_array check (jsonb_typeof(options) = 'array')
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id),
  action public.audit_action not null,
  actor_id uuid not null references public.profiles (id),
  approver_id uuid not null references public.profiles (id),
  reason text not null check (length(btrim(reason)) > 0),
  amount integer not null check (amount >= 0),
  created_at timestamptz not null default now()
);

-- Tepat satu baris. Hanya diubah pemilik proyek lewat SQL.
create table public.app_settings (
  id smallint primary key default 1 check (id = 1),
  demo_mode boolean not null default false
);

create index products_category_id_idx on public.products (category_id);
create index product_options_product_id_idx on public.product_options (product_id);
create index shifts_cashier_id_idx on public.shifts (cashier_id);
create index orders_shift_id_idx on public.orders (shift_id);
create index order_items_order_id_idx on public.order_items (order_id);
create index audit_logs_order_id_idx on public.audit_logs (order_id);
