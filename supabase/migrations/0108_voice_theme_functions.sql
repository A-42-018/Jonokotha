-- WP 11: staff-only functions for themes. Requires 0106, 0107, 0010 (audit_write). Safe to run twice.
-- save_theme_drafts: stores a generated batch as DRAFTS. The database checks that every source is a real public text of the same area and that each theme has at least 2.
-- review_theme: approve, reject or withdraw one theme. Only staff who may publish in the area (office manager, MP, administrator). Every call writes an audit row.
create or replace function save_theme_drafts(p_constituency text, p_method text, p_model text, p_themes jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c constituencies%rowtype; th jsonb; tid uuid; batch uuid := gen_random_uuid(); made integer := 0; total integer; valid integer;
begin
  select * into c from constituencies where key = p_constituency and is_active;
  if not found or not office_can(c.id, 'view', null) then raise exception 'area not found' using errcode = 'JK404'; end if;
  if not office_can(c.id, 'publish', null) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_method not in ('ai','baseline') then raise exception 'method' using errcode = 'JK002', detail = 'method'; end if;
  if jsonb_typeof(coalesce(p_themes, 'null'::jsonb)) <> 'array' or jsonb_array_length(p_themes) > 12 then raise exception 'themes' using errcode = 'JK002', detail = 'themes'; end if;
  update voice_themes set status = 'withdrawn', reviewed_at = now(), review_note = 'replaced by a newer draft' where constituency_id = c.id and status = 'draft';
  for th in select * from jsonb_array_elements(p_themes) loop
    if char_length(coalesce(th ->> 'title', '')) not between 5 and 140 or char_length(coalesce(th ->> 'summary', '')) not between 10 and 600 or coalesce(th ->> 'lang', '') not in ('bn','en')
       or jsonb_typeof(coalesce(th -> 'sources', 'null'::jsonb)) <> 'array' then
      raise exception 'theme shape' using errcode = 'JK002', detail = 'themes';
    end if;
    select count(*), count(v.ref) into total, valid
      from (select distinct s ->> 'kind' as k, s ->> 'ref' as r from jsonb_array_elements(th -> 'sources') s) d
      left join public_voice_items v on v.kind = d.k and v.ref = d.r and v.constituency_key = c.key;
    if valid < 2 or valid <> total then raise exception 'every theme needs at least 2 public sources of this area' using errcode = 'JK002', detail = 'sources'; end if;
    insert into voice_themes (constituency_id, title, summary, lang, method, model, status, batch_id, generated_by, is_demo)
    values (c.id, btrim(th ->> 'title'), btrim(th ->> 'summary'), th ->> 'lang', p_method, nullif(left(btrim(coalesce(p_model, '')), 80), ''), 'draft', batch, auth.uid(), c.is_demo)
    returning id into tid;
    insert into voice_theme_sources (theme_id, kind, ref)
      select distinct tid, s ->> 'kind', s ->> 'ref' from jsonb_array_elements(th -> 'sources') s;
    made := made + 1;
  end loop;
  perform audit_write('theme.generated', 'theme_batch', batch::text, null, jsonb_build_object('created', made, 'method', p_method), jsonb_build_object('constituency', c.key));
  return jsonb_build_object('batch', batch, 'created', made, 'method', p_method);
end $$;

create or replace function review_theme(p_ref text, p_decision text, p_note text default null, p_title text default null, p_summary text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v voice_themes%rowtype; k text; live integer; nst text; edit boolean := false; note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into v from voice_themes where ref = p_ref for update;
  if not found or not (office_can(v.constituency_id, 'view', null) or is_admin()) then raise exception 'theme not found' using errcode = 'JK404'; end if;
  if not office_can(v.constituency_id, 'publish', null) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_decision not in ('approve','reject','withdraw') then raise exception 'decision' using errcode = 'JK002', detail = 'decision'; end if;
  if note is not null and char_length(note) > 300 then raise exception 'note' using errcode = 'JK002', detail = 'note'; end if;
  if p_decision = 'approve' then
    if v.status <> 'draft' then raise exception 'only a draft can be approved' using errcode = 'JK001'; end if;
    select key into k from constituencies where id = v.constituency_id;
    select count(*) into live from voice_theme_sources s join public_voice_items i on i.kind = s.kind and i.ref = s.ref and i.constituency_key = k where s.theme_id = v.id;
    if live < 2 then raise exception 'fewer than 2 sources are still public' using errcode = 'JK003', detail = 'sources'; end if;
    if p_title is not null or p_summary is not null then
      if char_length(btrim(coalesce(p_title, v.title))) not between 5 and 140 then raise exception 'title' using errcode = 'JK002', detail = 'title'; end if;
      if char_length(btrim(coalesce(p_summary, v.summary))) not between 10 and 600 then raise exception 'summary' using errcode = 'JK002', detail = 'summary'; end if;
      edit := coalesce(btrim(p_title), v.title) <> v.title or coalesce(btrim(p_summary), v.summary) <> v.summary;
    end if;
    update voice_themes set status = 'approved', title = coalesce(btrim(p_title), title), summary = coalesce(btrim(p_summary), summary), edited = edited or edit,
      reviewed_by = auth.uid(), reviewed_at = now(), review_note = note where id = v.id;
    nst := 'approved';
  elsif p_decision = 'reject' then
    if v.status <> 'draft' then raise exception 'only a draft can be rejected' using errcode = 'JK001'; end if;
    if note is null or char_length(note) < 5 then raise exception 'a reason is required to reject' using errcode = 'JK002', detail = 'note'; end if;
    update voice_themes set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(), review_note = note where id = v.id;
    nst := 'rejected';
  else
    if v.status <> 'approved' then raise exception 'only an approved theme can be withdrawn' using errcode = 'JK001'; end if;
    update voice_themes set status = 'withdrawn', reviewed_by = auth.uid(), reviewed_at = now(), review_note = note where id = v.id;
    nst := 'withdrawn';
  end if;
  perform audit_write('theme.' || p_decision, 'theme', v.ref, jsonb_build_object('status', v.status), jsonb_build_object('status', nst, 'edited', v.edited or edit),
    jsonb_build_object('constituency', (select key from constituencies where id = v.constituency_id), 'method', v.method));
  return jsonb_build_object('ref', v.ref, 'status', nst);
end $$;

revoke all on function save_theme_drafts(text, text, text, jsonb), review_theme(text, text, text, text, text) from public, anon;
grant execute on function save_theme_drafts(text, text, text, jsonb), review_theme(text, text, text, text, text) to authenticated;
