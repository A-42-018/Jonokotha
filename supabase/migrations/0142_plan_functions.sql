-- BM-2: administrators assign plans; an office reads its own. Every change is audited. Requires 0140 and 0141.
-- Safe to run twice. NOT applied to the live database.
create or replace function set_office_subscription(p_constituency text, p_plan text, p_status text, p_starts date, p_ends date, p_price integer, p_addons text[], p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_c uuid; v_old jsonb; v_new office_subscriptions%rowtype;
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  select id into v_c from constituencies where key = p_constituency;
  if not found then raise exception 'unknown area' using errcode = 'JK404'; end if;
  if not exists (select 1 from plans where key = p_plan) then raise exception 'unknown plan' using errcode = 'JK002', detail = 'plan'; end if;
  if p_status not in ('trial','active','paused','ended') then raise exception 'invalid status' using errcode = 'JK002', detail = 'status'; end if;
  if p_starts is null or (p_ends is not null and p_ends < p_starts) then raise exception 'invalid dates' using errcode = 'JK002', detail = 'dates'; end if;
  select to_jsonb(s) into v_old from office_subscriptions s where s.constituency_id = v_c for update;
  insert into office_subscriptions as s (constituency_id, plan_key, status, starts_on, ends_on, price_bdt, addons, note, updated_by)
  values (v_c, p_plan, p_status, p_starts, p_ends, coalesce(p_price, 0), coalesce(p_addons, '{}'), nullif(btrim(p_note), ''), auth.uid())
  on conflict (constituency_id) do update set plan_key = excluded.plan_key, status = excluded.status, starts_on = excluded.starts_on, ends_on = excluded.ends_on,
    price_bdt = excluded.price_bdt, addons = excluded.addons, note = excluded.note, updated_by = excluded.updated_by, updated_at = now()
  returning * into v_new;
  perform audit_write('subscription.set', 'office_subscription', p_constituency, v_old, to_jsonb(v_new));
  return jsonb_build_object('constituency', p_constituency, 'plan', v_new.plan_key, 'status', v_new.status);
end $$;
revoke all on function set_office_subscription(text, text, text, date, date, integer, text[], text) from public, anon;
grant execute on function set_office_subscription(text, text, text, date, date, integer, text[], text) to authenticated;

-- Back to "no plan assigned".
create or replace function remove_office_subscription(p_constituency text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_old jsonb;
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  delete from office_subscriptions s using constituencies c where c.id = s.constituency_id and c.key = p_constituency returning to_jsonb(s) into v_old;
  if v_old is null then raise exception 'no plan for this area' using errcode = 'JK404'; end if;
  perform audit_write('subscription.remove', 'office_subscription', p_constituency, v_old, null);
  return jsonb_build_object('constituency', p_constituency, 'removed', true);
end $$;
revoke all on function remove_office_subscription(text) from public, anon;
grant execute on function remove_office_subscription(text) to authenticated;

create or replace function list_office_subscriptions() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(r) order by r.constituency) from (
    select c.key as constituency, c.name_bn, c.name_en, s.plan_key as plan, s.status, s.starts_on, s.ends_on, s.price_bdt, s.addons, s.note, s.updated_at
    from office_subscriptions s join constituencies c on c.id = s.constituency_id) r), '[]'::jsonb);
end $$;
revoke all on function list_office_subscriptions() from public, anon;
grant execute on function list_office_subscriptions() to authenticated;

-- The caller's own office. The administrator's private note is not included.
create or replace function my_office_plan(p_constituency text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_c uuid; s office_subscriptions%rowtype;
begin
  select id into v_c from constituencies where key = p_constituency;
  if not found then raise exception 'unknown area' using errcode = 'JK404'; end if;
  if not in_office_scope(v_c) then raise exception 'not your office' using errcode = '42501'; end if;
  select * into s from office_subscriptions where constituency_id = v_c;
  if not found then return jsonb_build_object('assigned', false); end if;
  return jsonb_build_object('assigned', true, 'plan', s.plan_key, 'status', s.status, 'starts_on', s.starts_on, 'ends_on', s.ends_on,
    'price_bdt', s.price_bdt, 'addons', s.addons,
    'features', coalesce((select jsonb_agg(f.feature order by f.feature) from plan_features f where office_has_feature(v_c, f.feature) and f.plan_key = s.plan_key), '[]'::jsonb));
end $$;
revoke all on function my_office_plan(text) from public, anon;
grant execute on function my_office_plan(text) to authenticated;
