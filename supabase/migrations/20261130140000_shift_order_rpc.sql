-- Tahap 3: buka shift dan transaksi.
-- Harga, total, nomor antrean, dan kembalian dihitung di sini, bukan di browser.
-- Diskon ditolak pada tahap ini; diaktifkan di Tahap 4 lewat migrasi baru.

create or replace function public.open_shift(p_opening_cash integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role public.user_role;
  v_shift public.shifts%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
  end if;

  select p.role into v_role from public.profiles p where p.id = v_uid;
  if v_role is distinct from 'cashier' then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
  end if;

  if p_opening_cash is null or p_opening_cash < 0 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;

  if exists (
    select 1 from public.shifts s
    where s.cashier_id = v_uid and s.closed_at is null
  ) then
    return jsonb_build_object('ok', false, 'code', 'SHIFT_ALREADY_OPEN');
  end if;

  begin
    insert into public.shifts (cashier_id, opening_cash)
    values (v_uid, p_opening_cash)
    returning * into v_shift;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'code', 'SHIFT_ALREADY_OPEN');
  end;

  return jsonb_build_object('ok', true, 'data', jsonb_build_object(
    'shift_id', v_shift.id,
    'opening_cash', v_shift.opening_cash,
    'opened_at', v_shift.opened_at
  ));
end;
$$;

create or replace function public.create_order(
  p_request_id uuid,
  p_shift_id uuid,
  p_items jsonb,
  p_payment_method text,
  p_cash_received integer default null,
  p_discount integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role public.user_role;
  v_shift public.shifts%rowtype;
  v_existing public.orders%rowtype;
  v_item jsonb;
  v_option_ids uuid[];
  v_option_count integer;
  v_group_count integer;
  v_product record;
  v_opt record;
  v_qty integer;
  v_unit_price integer;
  v_subtotal integer := 0;
  v_total integer;
  v_method public.payment_method;
  v_cash integer := p_cash_received;
  v_change integer;
  v_queue integer;
  v_items jsonb := '[]'::jsonb;
  v_options jsonb;
  v_order public.orders%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
  end if;

  select p.role into v_role from public.profiles p where p.id = v_uid;
  if v_role is distinct from 'cashier' then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
  end if;

  if p_request_id is null or p_shift_id is null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;

  if coalesce(p_discount, 0) <> 0 then
    return jsonb_build_object('ok', false, 'code', 'DISCOUNT_NOT_AVAILABLE');
  end if;

  -- Kunci shift: transaksi dalam satu shift berjalan bergantian.
  select * into v_shift from public.shifts s where s.id = p_shift_id for update;
  if not found or v_shift.cashier_id <> v_uid then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
  end if;

  select * into v_existing from public.orders o where o.request_id = p_request_id;
  if found then
    if v_existing.shift_id <> p_shift_id then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
    end if;
    return jsonb_build_object('ok', true, 'data', jsonb_build_object(
      'order_id', v_existing.id,
      'queue_no', v_existing.queue_no,
      'subtotal', v_existing.subtotal,
      'discount', v_existing.discount,
      'total', v_existing.total,
      'payment_method', v_existing.payment_method,
      'cash_received', v_existing.cash_received,
      'change', v_existing.change,
      'created_at', v_existing.created_at,
      'replayed', true
    ));
  end if;

  if v_shift.closed_at is not null or v_shift.counted_at is not null then
    return jsonb_build_object('ok', false, 'code', 'NO_ACTIVE_SHIFT');
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;

  if p_payment_method not in ('cash', 'qris') then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;
  v_method := p_payment_method::public.payment_method;

  for v_item in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_item) <> 'object' then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
    end if;

    begin
      v_qty := (v_item ->> 'qty')::integer;
    exception when others then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
    end;

    if v_qty is null or v_qty <= 0 then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
    end if;

    begin
      select pr.id, pr.name, pr.price
        into v_product
        from public.products pr
        join public.categories c on c.id = pr.category_id
       where pr.id = (v_item ->> 'product_id')::uuid
         and pr.is_active
         and c.is_active;
    exception when others then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
    end;

    if not found then
      return jsonb_build_object('ok', false, 'code', 'ITEM_UNAVAILABLE');
    end if;

    v_unit_price := v_product.price;
    v_options := '[]'::jsonb;
    v_option_ids := '{}';

    if v_item ? 'option_ids' and jsonb_typeof(v_item -> 'option_ids') = 'array' then
      begin
        select coalesce(array_agg(value::uuid), '{}')
          into v_option_ids
          from jsonb_array_elements_text(v_item -> 'option_ids');
      exception when others then
        return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
      end;
    end if;

    if array_length(v_option_ids, 1) > 0 then
      select count(*) into v_option_count
        from public.product_options po
       where po.id = any (v_option_ids)
         and po.product_id = v_product.id
         and po.is_active;

      if v_option_count <> array_length(v_option_ids, 1) then
        return jsonb_build_object('ok', false, 'code', 'ITEM_UNAVAILABLE');
      end if;

      -- Maksimal satu opsi per group_name.
      select count(distinct po.group_name) into v_group_count
        from public.product_options po
       where po.id = any (v_option_ids);

      if v_group_count <> array_length(v_option_ids, 1) then
        return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
      end if;

      for v_opt in
        select po.id, po.name, po.group_name, po.extra_price
          from public.product_options po
         where po.id = any (v_option_ids)
      loop
        v_unit_price := v_unit_price + v_opt.extra_price;
        v_options := v_options || jsonb_build_object(
          'option_id', v_opt.id,
          'group', v_opt.group_name,
          'name', v_opt.name,
          'extra_price', v_opt.extra_price
        );
      end loop;
    end if;

    v_subtotal := v_subtotal + (v_unit_price * v_qty);

    v_items := v_items || jsonb_build_object(
      'product_id', v_product.id,
      'product_name', v_product.name,
      'unit_price', v_unit_price,
      'qty', v_qty,
      'options', v_options
    );
  end loop;

  v_total := v_subtotal;

  if v_method = 'cash' then
    if v_cash is null or v_cash < v_total then
      return jsonb_build_object('ok', false, 'code', 'PAYMENT_INSUFFICIENT');
    end if;
    v_change := v_cash - v_total;
  else
    v_cash := null;
    v_change := null;
  end if;

  select coalesce(max(o.queue_no), 0) + 1 into v_queue
    from public.orders o
   where o.shift_id = p_shift_id;

  insert into public.orders (
    request_id, shift_id, queue_no, subtotal, discount, total,
    payment_method, cash_received, change
  ) values (
    p_request_id, p_shift_id, v_queue, v_subtotal, 0, v_total,
    v_method, v_cash, v_change
  )
  returning * into v_order;

  insert into public.order_items (order_id, product_id, product_name, unit_price, qty, options)
  select v_order.id,
         (e ->> 'product_id')::uuid,
         e ->> 'product_name',
         (e ->> 'unit_price')::integer,
         (e ->> 'qty')::integer,
         e -> 'options'
    from jsonb_array_elements(v_items) e;

  return jsonb_build_object('ok', true, 'data', jsonb_build_object(
    'order_id', v_order.id,
    'queue_no', v_order.queue_no,
    'subtotal', v_order.subtotal,
    'discount', v_order.discount,
    'total', v_order.total,
    'payment_method', v_order.payment_method,
    'cash_received', v_order.cash_received,
    'change', v_order.change,
    'created_at', v_order.created_at,
    'replayed', false
  ));
end;
$$;

revoke execute on function public.open_shift(integer) from public, anon;
revoke execute on function public.create_order(uuid, uuid, jsonb, text, integer, integer) from public, anon;
grant execute on function public.open_shift(integer) to authenticated;
grant execute on function public.create_order(uuid, uuid, jsonb, text, integer, integer) to authenticated;
