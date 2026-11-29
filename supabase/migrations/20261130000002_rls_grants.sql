-- Tahap 1: grant dan RLS.
-- Batas keamanan aplikasi ada di sini. Cek peran di Next.js hanya untuk navigasi.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

-- security definer agar policy profiles tidak rekursif.
create or replace function private.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'owner'
  );
$$;

revoke execute on function private.is_owner() from public, anon;
grant execute on function private.is_owner() to authenticated;

alter table public.profiles enable row level security;
alter table public.supervisor_pins enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_options enable row level security;
alter table public.shifts enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.audit_logs enable row level security;
alter table public.app_settings enable row level security;

-- Supabase memberi grant default ke anon/authenticated; cabut semua dulu.
revoke all on
  public.profiles,
  public.supervisor_pins,
  public.categories,
  public.products,
  public.product_options,
  public.shifts,
  public.orders,
  public.order_items,
  public.audit_logs,
  public.app_settings
from anon, authenticated;

grant select on public.profiles, public.categories, public.products,
  public.product_options, public.shifts, public.orders, public.order_items,
  public.app_settings to authenticated;

-- Menu: owner menulis lewat Server Action. Tidak ada delete; menu dinonaktifkan.
grant insert, update on public.categories, public.products, public.product_options
  to authenticated;

-- profiles: milik sendiri, atau owner melihat semua.
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_owner()));

-- Menu: kasir hanya melihat yang aktif, owner melihat semua.
create policy categories_select on public.categories
  for select to authenticated
  using (is_active or (select private.is_owner()));

create policy categories_owner_insert on public.categories
  for insert to authenticated
  with check ((select private.is_owner()));

create policy categories_owner_update on public.categories
  for update to authenticated
  using ((select private.is_owner()))
  with check ((select private.is_owner()));

create policy products_select on public.products
  for select to authenticated
  using (is_active or (select private.is_owner()));

create policy products_owner_insert on public.products
  for insert to authenticated
  with check ((select private.is_owner()));

create policy products_owner_update on public.products
  for update to authenticated
  using ((select private.is_owner()))
  with check ((select private.is_owner()));

create policy product_options_select on public.product_options
  for select to authenticated
  using (is_active or (select private.is_owner()));

create policy product_options_owner_insert on public.product_options
  for insert to authenticated
  with check ((select private.is_owner()));

create policy product_options_owner_update on public.product_options
  for update to authenticated
  using ((select private.is_owner()))
  with check ((select private.is_owner()));

-- Shift, order, item: baca milik sendiri; owner semua. Tulis hanya lewat RPC.
create policy shifts_select on public.shifts
  for select to authenticated
  using (cashier_id = (select auth.uid()) or (select private.is_owner()));

create policy orders_select on public.orders
  for select to authenticated
  using (
    (select private.is_owner())
    or exists (
      select 1
      from public.shifts s
      where s.id = orders.shift_id
        and s.cashier_id = (select auth.uid())
    )
  );

create policy order_items_select on public.order_items
  for select to authenticated
  using (
    (select private.is_owner())
    or exists (
      select 1
      from public.orders o
      join public.shifts s on s.id = o.shift_id
      where o.id = order_items.order_id
        and s.cashier_id = (select auth.uid())
    )
  );

-- Log audit: hanya owner. Kasir tidak boleh tahu siapa menyetujui apa.
create policy audit_logs_owner_select on public.audit_logs
  for select to authenticated
  using ((select private.is_owner()));

create policy app_settings_select on public.app_settings
  for select to authenticated
  using (true);

-- supervisor_pins: tanpa policy dan tanpa grant, jadi tidak terbaca dari browser.
