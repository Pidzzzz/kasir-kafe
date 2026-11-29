-- Tahap 2: mode demo ikut mengunci menu.
-- Tulisan menu hanya lewat Server Action dengan sesi owner; RLS tetap batas terakhir.

create or replace function private.is_demo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.demo_mode from public.app_settings s where s.id = 1),
    false
  );
$$;

revoke execute on function private.is_demo() from public, anon;
grant execute on function private.is_demo() to authenticated;

drop policy categories_owner_insert on public.categories;
drop policy categories_owner_update on public.categories;
drop policy products_owner_insert on public.products;
drop policy products_owner_update on public.products;
drop policy product_options_owner_insert on public.product_options;
drop policy product_options_owner_update on public.product_options;

create policy categories_owner_insert on public.categories
  for insert to authenticated
  with check ((select private.is_owner()) and not (select private.is_demo()));

create policy categories_owner_update on public.categories
  for update to authenticated
  using ((select private.is_owner()) and not (select private.is_demo()))
  with check ((select private.is_owner()) and not (select private.is_demo()));

create policy products_owner_insert on public.products
  for insert to authenticated
  with check ((select private.is_owner()) and not (select private.is_demo()));

create policy products_owner_update on public.products
  for update to authenticated
  using ((select private.is_owner()) and not (select private.is_demo()))
  with check ((select private.is_owner()) and not (select private.is_demo()));

create policy product_options_owner_insert on public.product_options
  for insert to authenticated
  with check ((select private.is_owner()) and not (select private.is_demo()));

create policy product_options_owner_update on public.product_options
  for update to authenticated
  using ((select private.is_owner()) and not (select private.is_demo()))
  with check ((select private.is_owner()) and not (select private.is_demo()));
