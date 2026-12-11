-- P5-7: flood and cyclone mode. An office switches it on for its area; the home and area pages then show a warning with the emergency
-- number and safety steps. It always has an end date (14 days at most), so a forgotten switch turns itself off.
-- Requires 0006 and 0010. Safe to run twice. NOT applied to the live database: numbered below 0312, so it needs the out-of-order procedure.
create table if not exists disaster_modes (
  id uuid primary key default gen_random_uuid(),
  constituency_id uuid not null references constituencies on delete cascade,
  kind text not null check (kind in ('flood','cyclone')),
  note text check (note is null or char_length(note) <= 300),
  started_by uuid references profiles on delete set null,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  ended_at timestamptz
);
create unique index if not exists disaster_modes_one_open_idx on disaster_modes (constituency_id) where ended_at is null;
alter table disaster_modes enable row level security;
drop policy if exists disaster_modes_select on disaster_modes;
create policy disaster_modes_select on disaster_modes for select using (office_can(constituency_id, 'view', null) or is_admin());
revoke all on disaster_modes from anon, authenticated;
grant select on disaster_modes to authenticated;

create or replace view public_disaster_modes with (security_invoker = false) as
  select c.key as constituency_key, d.kind, d.note, d.started_at, d.ends_at
  from disaster_modes d join constituencies c on c.id = d.constituency_id
  where d.ended_at is null and d.ends_at > now();
revoke all on public_disaster_modes from public, anon, authenticated;
grant select on public_disaster_modes to anon, authenticated;

create or replace function set_disaster_mode(p_constituency text, p_kind text, p_note text default null, p_days integer default 3) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c constituencies%rowtype; v disaster_modes%rowtype; words text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into c from constituencies where key = p_constituency and is_active;
  if not found or not office_can(c.id, 'view', null) then raise exception 'area not found' using errcode = 'JK404'; end if;
  if not office_can(c.id, 'publish', null) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_kind is null or p_kind not in ('flood','cyclone') then raise exception 'kind' using errcode = 'JK002', detail = 'kind'; end if;
  if p_days is null or p_days not between 1 and 14 then raise exception 'days' using errcode = 'JK002', detail = 'days'; end if;
  if char_length(coalesce(words, '')) > 300 then raise exception 'length' using errcode = 'JK002', detail = 'note'; end if;
  update disaster_modes set ended_at = now() where constituency_id = c.id and ended_at is null;
  insert into disaster_modes (constituency_id, kind, note, started_by, ends_at)
    values (c.id, p_kind, words, auth.uid(), now() + make_interval(days => p_days)) returning * into v;
  perform audit_write('disaster_mode.start', 'constituency', c.key, null, jsonb_build_object('kind', v.kind, 'days', p_days));
  return jsonb_build_object('kind', v.kind, 'note', v.note, 'ends_at', v.ends_at);
end $$;

create or replace function end_disaster_mode(p_constituency text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c constituencies%rowtype; n integer;
begin
  select * into c from constituencies where key = p_constituency and is_active;
  if not found or not office_can(c.id, 'view', null) then raise exception 'area not found' using errcode = 'JK404'; end if;
  if not office_can(c.id, 'publish', null) then raise exception 'not allowed' using errcode = '42501'; end if;
  update disaster_modes set ended_at = now() where constituency_id = c.id and ended_at is null;
  get diagnostics n = row_count;
  if n > 0 then perform audit_write('disaster_mode.end', 'constituency', c.key, null, '{}'::jsonb); end if;
  return jsonb_build_object('ended', n > 0);
end $$;

revoke all on function set_disaster_mode(text, text, text, integer), end_disaster_mode(text) from public, anon;
grant execute on function set_disaster_mode(text, text, text, integer), end_disaster_mode(text) to authenticated;
