-- Tahap 4: PIN supervisor, diskon, void, log, tutup shift.
-- Semua tetap kembali sebagai jsonb {ok:false,code}, bukan exception,
-- supaya hitungan PIN salah tetap tersimpan.

create or replace function private.verify_pin(p_user_id uuid, p_pin text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin public.supervisor_pins%rowtype;
begin
  if p_pin is null or p_pin !~ '^[0-9]{6}$' then
    return 'PIN_INVALID';
  end if;

  select * into v_pin
    from public.supervisor_pins sp
   where sp.user_id = p_user_id
     for update;

  if not found then
    return 'PIN_INVALID';
  end if;

  if v_pin.locked_until is not null and v_pin.locked_until > now() then
    return 'PIN_LOCKED';
  end if;

  if v_pin.locked_until is not null then
    update public.supervisor_pins
       set failed_count = 0, locked_until = null, updated_at = now()
     where user_id = p_user_id;
    v_pin.failed_count := 0;
  end if;

  if extensions.crypt(p_pin, v_pin.pin_hash) = v_pin.pin_hash then
    update public.supervisor_pins
       set failed_count = 0, locked_until = null, updated_at = now()
     where user_id = p_user_id;
    return 'OK';
  end if;

  if v_pin.failed_count + 1 >= 5 then
    update public.supervisor_pins
       set failed_count = 0,
           locked_until = now() + interval '15 minutes',
           updated_at = now()
     where user_id = p_user_id;
    return 'PIN_LOCKED';
  end if;

  update public.supervisor_pins
     set failed_count = v_pin.failed_count + 1, updated_at = now()
   where user_id = p_user_id;
  return 'PIN_INVALID';
end;
$$;

revoke execute on function private.verify_pin(uuid, text) from public, anon, authenticated;

create or replace function public.list_approvers()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by p.name),
    '[]'::jsonb
  )
  from public.profiles p
  where p.role = 'owner';
$$;

revoke execute on function public.list_approvers() from public, anon;
grant execute on function public.list_approvers() to authenticated;

-- Ganti create_order dengan versi diskon + PIN.
drop function if exists public.create_order(uuid, uuid, jsonb, text, integer, integer);

create or replace function public.create_order(
  p_request_id uuid,
  p_shift_id uuid,
  p_items jsonb,
  p_payment_method text,
  p_cash_received integer default null,
  p_discount integer default 0,
  p_approver_id uuid default null,
  p_pin text default null,
  p_reason text default null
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
  v_discount integer := coalesce(p_discount, 0);
  v_total integer;
  v_method public.payment_method;
  v_cash integer := p_cash_received;
  v_change integer;
  v_queue integer;
  v_items jsonb := '[]'::jsonb;
  v_options jsonb;
  v_order public.orders%rowtype;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_pin_result text;
  v_approver_role public.user_role;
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

  -- Validasi biasa dulu; PIN diperiksa paling akhir.
  if v_discount < 0 or v_discount > v_subtotal then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;

  if v_discount > 0 then
    if v_reason is null or length(v_reason) > 200 then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
    end if;

    if p_approver_id is null then
      return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
    end if;

    select p.role into v_approver_role from public.profiles p where p.id = p_approver_id;
    if v_approver_role is distinct from 'owner' then
      return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
    end if;

    v_pin_result := private.verify_pin(p_approver_id, p_pin);
    if v_pin_result <> 'OK' then
      return jsonb_build_object('ok', false, 'code', v_pin_result);
    end if;
  end if;

  v_total := v_subtotal - v_discount;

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
    p_request_id, p_shift_id, v_queue, v_subtotal, v_discount, v_total,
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

  if v_discount > 0 then
    insert into public.audit_logs (order_id, action, actor_id, approver_id, reason, amount)
    values (v_order.id, 'discount', v_uid, p_approver_id, v_reason, v_discount);
  end if;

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

revoke execute on function public.create_order(uuid, uuid, jsonb, text, integer, integer, uuid, text, text) from public, anon;
grant execute on function public.create_order(uuid, uuid, jsonb, text, integer, integer, uuid, text, text) to authenticated;

create or replace function public.void_order(
  p_order_id uuid,
  p_approver_id uuid,
  p_pin text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role public.user_role;
  v_order public.orders%rowtype;
  v_shift public.shifts%rowtype;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_approver_role public.user_role;
  v_pin_result text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
  end if;

  select p.role into v_role from public.profiles p where p.id = v_uid;
  if v_role is distinct from 'cashier' then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
  end if;

  select * into v_order from public.orders o where o.id = p_order_id;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;

  select * into v_shift from public.shifts s where s.id = v_order.shift_id for update;
  if not found or v_shift.cashier_id <> v_uid then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
  end if;

  if v_shift.closed_at is not null or v_shift.counted_at is not null then
    return jsonb_build_object('ok', false, 'code', 'NO_ACTIVE_SHIFT');
  end if;

  if v_order.status <> 'paid' then
    return jsonb_build_object('ok', false, 'code', 'ORDER_NOT_VOIDABLE');
  end if;

  if v_reason is null or length(v_reason) > 200 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;

  if p_approver_id is null then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
  end if;

  select p.role into v_approver_role from public.profiles p where p.id = p_approver_id;
  if v_approver_role is distinct from 'owner' then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
  end if;

  v_pin_result := private.verify_pin(p_approver_id, p_pin);
  if v_pin_result <> 'OK' then
    return jsonb_build_object('ok', false, 'code', v_pin_result);
  end if;

  update public.orders set status = 'void' where id = p_order_id;

  insert into public.audit_logs (order_id, action, actor_id, approver_id, reason, amount)
  values (p_order_id, 'void', v_uid, p_approver_id, v_reason, v_order.total);

  return jsonb_build_object('ok', true, 'data', jsonb_build_object(
    'order_id', p_order_id,
    'queue_no', v_order.queue_no,
    'amount', v_order.total
  ));
end;
$$;

revoke execute on function public.void_order(uuid, uuid, text, text) from public, anon;
grant execute on function public.void_order(uuid, uuid, text, text) to authenticated;

create or replace function public.close_shift(
  p_shift_id uuid,
  p_actual_cash integer,
  p_note text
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
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_expected integer;
  v_difference integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
  end if;

  select p.role into v_role from public.profiles p where p.id = v_uid;
  if v_role is distinct from 'cashier' then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
  end if;

  select * into v_shift from public.shifts s where s.id = p_shift_id for update;
  if not found or v_shift.cashier_id <> v_uid then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
  end if;

  if v_shift.closed_at is not null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;

  if v_shift.counted_at is null then
    if p_actual_cash is null or p_actual_cash < 0 then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
    end if;

    select v_shift.opening_cash + coalesce(sum(o.total), 0)
      into v_expected
      from public.orders o
     where o.shift_id = p_shift_id
       and o.status = 'paid'
       and o.payment_method = 'cash';

    v_difference := p_actual_cash - v_expected;

    update public.shifts
       set actual_cash = p_actual_cash,
           expected_cash = v_expected,
           difference = v_difference,
           counted_at = now()
     where id = p_shift_id;

    if v_difference <> 0 and v_note is null then
      return jsonb_build_object(
        'ok', false,
        'code', 'NOTE_REQUIRED',
        'data', jsonb_build_object(
          'expected_cash', v_expected,
          'actual_cash', p_actual_cash,
          'difference', v_difference
        )
      );
    end if;

    update public.shifts
       set closed_at = now(), note = v_note
     where id = p_shift_id;

    return jsonb_build_object('ok', true, 'data', jsonb_build_object(
      'expected_cash', v_expected,
      'actual_cash', p_actual_cash,
      'difference', v_difference,
      'closed', true
    ));
  end if;

  -- Hitungan sudah dikunci; hanya alasan selisih yang masih diterima.
  if v_shift.difference <> 0 and v_note is null then
    return jsonb_build_object(
      'ok', false,
      'code', 'NOTE_REQUIRED',
      'data', jsonb_build_object(
        'expected_cash', v_shift.expected_cash,
        'actual_cash', v_shift.actual_cash,
        'difference', v_shift.difference
      )
    );
  end if;

  update public.shifts
     set closed_at = now(), note = coalesce(v_note, note)
   where id = p_shift_id;

  return jsonb_build_object('ok', true, 'data', jsonb_build_object(
    'expected_cash', v_shift.expected_cash,
    'actual_cash', v_shift.actual_cash,
    'difference', v_shift.difference,
    'closed', true
  ));
end;
$$;

revoke execute on function public.close_shift(uuid, integer, text) from public, anon;
grant execute on function public.close_shift(uuid, integer, text) to authenticated;

create or replace function public.set_pin(p_current_pin text, p_new_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role public.user_role;
  v_existing boolean;
  v_pin_result text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
  end if;

  select p.role into v_role from public.profiles p where p.id = v_uid;
  if v_role is distinct from 'owner' then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN');
  end if;

  if private.is_demo() then
    return jsonb_build_object('ok', false, 'code', 'DEMO_RESTRICTED');
  end if;

  if p_new_pin is null or p_new_pin !~ '^[0-9]{6}$' then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT');
  end if;

  select exists (
    select 1 from public.supervisor_pins sp where sp.user_id = v_uid
  ) into v_existing;

  if v_existing then
    v_pin_result := private.verify_pin(v_uid, p_current_pin);
    if v_pin_result <> 'OK' then
      return jsonb_build_object('ok', false, 'code', v_pin_result);
    end if;
  end if;

  insert into public.supervisor_pins (user_id, pin_hash, failed_count, locked_until, updated_at)
  values (v_uid, extensions.crypt(p_new_pin, extensions.gen_salt('bf', 10)), 0, null, now())
  on conflict (user_id) do update set
    pin_hash = excluded.pin_hash,
    failed_count = 0,
    locked_until = null,
    updated_at = now();

  return jsonb_build_object('ok', true, 'data', jsonb_build_object('updated', true));
end;
$$;

revoke execute on function public.set_pin(text, text) from public, anon;
grant execute on function public.set_pin(text, text) to authenticated;
