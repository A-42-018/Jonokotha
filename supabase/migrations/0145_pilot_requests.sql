-- BM-4: "request a pilot" from /for-offices. The server writes through submit_pilot_request (service role only, so the API's rate limit
-- cannot be skipped). Administrators read and manage through functions that check is_admin() and write the audit row. The audit log never
-- gets the contact details. A request is kept for one year at most: both writing and listing delete older ones first.
-- Safe to run twice. NOT applied to the live database: its number is below 0312, which production already has, so it needs the
-- out-of-order procedure (dry run, then `supabase db push --include-all` only when the list matches).
create table if not exists pilot_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  organisation text not null check (char_length(organisation) between 2 and 120),
  buyer_type text not null check (buyer_type in ('union','municipal','mp_office','city','utility','ngo','other')),
  area text check (char_length(area) <= 120),
  contact_name text not null check (char_length(contact_name) between 2 and 80),
  contact text not null check (char_length(contact) between 5 and 120),
  message text check (char_length(message) <= 1000),
  lang text not null default 'bn' check (lang in ('bn','en')),
  consented_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new','contacted','closed')),
  status_changed_at timestamptz,
  status_changed_by uuid references profiles on delete set null
);
create index if not exists pilot_requests_created_idx on pilot_requests (created_at desc);
alter table pilot_requests enable row level security;
-- No policy on purpose: nobody reads or writes the table directly.
revoke all on pilot_requests from anon, authenticated;

-- Errors: JK002 consent (not given), JK003 daily_limit (100 a day in total, 3 a day for one phone or email).
create or replace function submit_pilot_request(p_organisation text, p_buyer_type text, p_area text, p_contact_name text, p_contact text, p_message text, p_lang text, p_consent boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not coalesce(p_consent, false) then raise exception 'consent is needed' using errcode = 'JK002', detail = 'consent'; end if;
  delete from pilot_requests where created_at < now() - interval '1 year';
  if (select count(*) from pilot_requests where created_at > now() - interval '1 day') >= 100
     or (select count(*) from pilot_requests where lower(contact) = lower(btrim(p_contact)) and created_at > now() - interval '1 day') >= 3 then
    raise exception 'too many requests' using errcode = 'JK003', detail = 'daily_limit';
  end if;
  insert into pilot_requests (organisation, buyer_type, area, contact_name, contact, message, lang)
  values (btrim(p_organisation), p_buyer_type, nullif(btrim(p_area), ''), btrim(p_contact_name), btrim(p_contact), nullif(btrim(p_message), ''), coalesce(p_lang, 'bn'))
  returning id into v_id;
  perform audit_write('pilot_request.create', 'pilot_request', v_id::text, null, jsonb_build_object('buyer_type', p_buyer_type));
  return jsonb_build_object('received', true);
end $$;
revoke all on function submit_pilot_request(text, text, text, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function submit_pilot_request(text, text, text, text, text, text, text, boolean) to service_role;

create or replace function list_pilot_requests() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  delete from pilot_requests where created_at < now() - interval '1 year';
  perform audit_write('admin.access', 'pilot_request', null, null, null);
  return coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc) from (
    select id, created_at, organisation, buyer_type, area, contact_name, contact, message, lang, status
    from pilot_requests order by created_at desc limit 200) r), '[]'::jsonb);
end $$;
revoke all on function list_pilot_requests() from public, anon;
grant execute on function list_pilot_requests() to authenticated;

create or replace function set_pilot_request_status(p_id uuid, p_status text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_old text;
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  if p_status not in ('new','contacted','closed') then raise exception 'invalid status' using errcode = 'JK002', detail = 'status'; end if;
  select status into v_old from pilot_requests where id = p_id for update;
  if not found then raise exception 'not found' using errcode = 'JK404'; end if;
  update pilot_requests set status = p_status, status_changed_at = now(), status_changed_by = auth.uid() where id = p_id;
  perform audit_write('pilot_request.status', 'pilot_request', p_id::text, jsonb_build_object('status', v_old), jsonb_build_object('status', p_status));
  return jsonb_build_object('id', p_id, 'status', p_status);
end $$;
revoke all on function set_pilot_request_status(uuid, text) from public, anon;
grant execute on function set_pilot_request_status(uuid, text) to authenticated;

create or replace function delete_pilot_request(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  delete from pilot_requests where id = p_id;
  if not found then raise exception 'not found' using errcode = 'JK404'; end if;
  perform audit_write('pilot_request.delete', 'pilot_request', p_id::text, null, null);
  return jsonb_build_object('id', p_id, 'deleted', true);
end $$;
revoke all on function delete_pilot_request(uuid) from public, anon;
grant execute on function delete_pilot_request(uuid) to authenticated;
