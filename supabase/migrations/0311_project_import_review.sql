-- NT-W2: review of staged government project records. A person creates or links a project from a record; a SECOND person confirms any budget text.
-- Nothing is applied automatically. Run after 0306.
alter table ingestion_records add column if not exists applied_by uuid references auth.users on delete set null;
alter table ingestion_records add column if not exists applied_ref text;

create or replace function project_import_record(p_record uuid) returns ingestion_records
language plpgsql security definer set search_path = public as $$
declare r ingestion_records%rowtype;
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  select x.* into r from ingestion_records x join ingestion_sources s on s.id = x.source_id where x.id = p_record and s.kind = 'gov_projects' for update of x;
  if not found then raise exception 'record not found' using errcode = 'JK404'; end if;
  return r;
end $$;
revoke all on function project_import_record(uuid) from public, anon, authenticated;

-- p: {ref} to link an existing project, or {constituency, title, status} to create one. Both need source_url (https) and checked_at. The budget is never written here.
create or replace function admin_apply_project_import(p_record uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r ingestion_records%rowtype; v projects%rowtype; c constituencies%rowtype;
        v_ref text := nullif(btrim(coalesce(p ->> 'ref', '')), ''); v_url text := nullif(btrim(coalesce(p ->> 'source_url', '')), ''); v_day date;
begin
  r := project_import_record(p_record);
  if r.status <> 'staged' then raise exception 'already handled' using errcode = 'JK003', detail = 'not_staged'; end if;
  v_day := (p ->> 'checked_at')::date;
  if v_url is null or v_url !~ '^https://' then raise exception 'source' using errcode = 'JK002', detail = 'source_url'; end if;
  if v_day is null or v_day > current_date then raise exception 'checked date' using errcode = 'JK002', detail = 'checked_at'; end if;
  if v_ref is not null then
    update projects set import_record_id = r.id, source_url = v_url, source_checked_at = v_day, updated_at = now() where ref = v_ref returning * into v;
    if not found then raise exception 'project not found' using errcode = 'JK404'; end if;
  else
    select * into c from constituencies where key = p ->> 'constituency' and is_active;
    if not found then raise exception 'area' using errcode = 'JK002', detail = 'constituency'; end if;
    insert into projects (constituency_id, title, status, source_url, source_checked_at, source_kind, import_record_id, created_by, is_demo)
    values (c.id, btrim(p ->> 'title'), coalesce(p ->> 'status', 'planned'), v_url, v_day, 'import', r.id, auth.uid(), c.is_demo or r.is_demo)
    returning * into v;
  end if;
  update ingestion_records set status = 'applied', applied_by = auth.uid(), applied_ref = v.ref where id = r.id;
  perform audit_write('project.import', 'project', v.ref, null, jsonb_build_object('linked', v_ref is not null), jsonb_build_object('record', r.id));
  return jsonb_build_object('ref', v.ref);
exception
  when check_violation or not_null_violation then raise exception 'invalid project fields' using errcode = 'JK002', detail = 'fields';
  when invalid_datetime_format or datetime_field_overflow then raise exception 'checked date' using errcode = 'JK002', detail = 'checked_at';
end $$;

create or replace function admin_reject_project_import(p_record uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r ingestion_records%rowtype;
begin
  r := project_import_record(p_record);
  if r.status <> 'staged' then raise exception 'already handled' using errcode = 'JK003', detail = 'not_staged'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 5 and 300 then raise exception 'reason' using errcode = 'JK002', detail = 'reason'; end if;
  update ingestion_records set status = 'rejected' where id = r.id;
  perform audit_write('project.import_reject', 'ingestion_record', r.id::text, null, null, jsonb_build_object('reason', btrim(p_reason)));
  return jsonb_build_object('rejected', true);
end $$;

-- The second person: someone other than the one who applied the record writes the budget text, with the day it was verified.
create or replace function admin_confirm_project_budget(p_record uuid, p_budget text, p_verified date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r ingestion_records%rowtype; v projects%rowtype;
begin
  r := project_import_record(p_record);
  if r.status <> 'applied' or r.applied_ref is null then raise exception 'apply the record first' using errcode = 'JK003', detail = 'not_applied'; end if;
  if r.applied_by is not distinct from auth.uid() then raise exception 'a second person confirms the budget' using errcode = 'JK003', detail = 'self_approval'; end if;
  if char_length(btrim(coalesce(p_budget, ''))) < 1 then raise exception 'budget' using errcode = 'JK002', detail = 'budget'; end if;
  if p_verified is null or p_verified > current_date then raise exception 'verified date' using errcode = 'JK002', detail = 'budget_verified_at'; end if;
  update projects set budget_text = btrim(p_budget), budget_verified_at = p_verified, budget_source = source_url, updated_at = now() where ref = r.applied_ref returning * into v;
  if not found then raise exception 'project not found' using errcode = 'JK404'; end if;
  perform audit_write('project.budget_confirm', 'project', v.ref, null, jsonb_build_object('verified', p_verified), jsonb_build_object('record', r.id));
  return jsonb_build_object('ref', v.ref);
exception when check_violation then raise exception 'budget text' using errcode = 'JK002', detail = 'budget';
end $$;

revoke all on function admin_apply_project_import(uuid, jsonb), admin_reject_project_import(uuid, text), admin_confirm_project_budget(uuid, text, date) from public, anon;
grant execute on function admin_apply_project_import(uuid, jsonb), admin_reject_project_import(uuid, text), admin_confirm_project_budget(uuid, text, date) to authenticated;
