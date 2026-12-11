-- BM-3: who may read usage. An office reads its own statement; an administrator reads every office. Requires 0140, 0142 and 0143.
-- Safe to run twice. NOT applied to the live database.
-- The plan shown is the record as it stands today: no history of price changes is kept.

create or replace function office_statement(p_constituency text, p_month date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v constituencies%rowtype; s office_subscriptions%rowtype; v_month date; v_plan jsonb := null;
begin
  select * into v from constituencies where key = p_constituency;
  if not found then raise exception 'unknown area' using errcode = 'JK404'; end if;
  if not in_office_scope(v.id) then raise exception 'not your office' using errcode = '42501'; end if;
  if p_month is null or p_month > current_date + 1 or p_month < date '2026-01-01' then raise exception 'invalid month' using errcode = 'JK002', detail = 'month'; end if;
  v_month := date_trunc('month', p_month)::date;
  select * into s from office_subscriptions where constituency_id = v.id;
  -- A plan appears on a month's statement only if it ran during that month.
  if found and s.starts_on < v_month + interval '1 month' and (s.ends_on is null or s.ends_on >= v_month) then
    v_plan := jsonb_build_object('plan', s.plan_key, 'status', s.status, 'price_bdt', s.price_bdt);
  end if;
  return jsonb_build_object('constituency', v.key, 'name_bn', v.name_bn, 'name_en', v.name_en, 'month', v_month, 'plan', v_plan, 'usage', office_usage(v.id, v_month));
end $$;
revoke all on function office_statement(text, date) from public, anon;
grant execute on function office_statement(text, date) to authenticated;

-- Every office that has a plan or at least one real report, for cost to serve and margin.
create or replace function admin_office_usage(p_month date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_month date;
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  if p_month is null or p_month > current_date + 1 or p_month < date '2026-01-01' then raise exception 'invalid month' using errcode = 'JK002', detail = 'month'; end if;
  v_month := date_trunc('month', p_month)::date;
  return jsonb_build_object('month', v_month, 'offices', coalesce((
    select jsonb_agg(jsonb_build_object(
      'constituency', c.key, 'name_bn', c.name_bn, 'name_en', c.name_en,
      'plan', case when s.constituency_id is not null and s.starts_on < v_month + interval '1 month' and (s.ends_on is null or s.ends_on >= v_month)
                   then jsonb_build_object('plan', s.plan_key, 'status', s.status, 'price_bdt', s.price_bdt) end,
      'usage', office_usage(c.id, v_month)) order by c.key)
    from constituencies c left join office_subscriptions s on s.constituency_id = c.id
    where s.constituency_id is not null or exists (select 1 from issues i where i.constituency_id = c.id and not coalesce(i.is_demo, false))
  ), '[]'::jsonb));
end $$;
revoke all on function admin_office_usage(date) from public, anon;
grant execute on function admin_office_usage(date) to authenticated;
