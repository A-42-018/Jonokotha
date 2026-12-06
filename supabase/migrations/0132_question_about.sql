-- WP 3: "ask about this". A question can name one public project or one public budget line it is about. The link is checked against the public views of the
-- same area, so a person cannot attach a question to something that is not public or belongs to another area. Public questions that name an item are listed
-- on the item's page together with the office's latest public reply. Moderation is unchanged. Safe to run twice. NOT applied to the live database.
alter table questions add column if not exists about_kind text check (about_kind is null or about_kind in ('project','budget_entry'));
alter table questions add column if not exists about_ref text check (about_ref is null or char_length(about_ref) between 3 and 60);
create index if not exists questions_about_idx on questions (about_kind, about_ref) where about_kind is not null;

-- Same rules, limits and moderation as ask_question (it is called here). Errors: about (kind or item not valid for this area).
create or replace function ask_question_about(p_constituency text, p_visibility text, p_title text, p_body text, p_about_kind text, p_about_ref text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ok boolean := false; r jsonb;
begin
  if p_about_kind = 'project' then
    ok := exists (select 1 from public_projects x where x.ref = p_about_ref and x.constituency_key = p_constituency);
  elsif p_about_kind = 'budget_entry' then
    ok := exists (select 1 from public_budget_entries x where x.id::text = p_about_ref and x.constituency_key = p_constituency);
  end if;
  if not ok then raise exception 'about' using errcode = 'JK002', detail = 'about'; end if;
  r := ask_question(p_constituency, p_visibility, p_title, p_body);
  update questions set about_kind = p_about_kind, about_ref = p_about_ref where ref = r->>'ref' and asker_id = auth.uid();
  return r || jsonb_build_object('about_kind', p_about_kind, 'about_ref', p_about_ref);
end $$;
revoke all on function ask_question_about(text, text, text, text, text, text) from public, anon;
grant execute on function ask_question_about(text, text, text, text, text, text) to authenticated;

-- Public questions about an item, with the office's latest public reply (if any). Private and unreviewed questions never appear.
create or replace view public_question_about with (security_invoker = false) as
  select q.ref as question_ref, c.key as constituency_key, q.about_kind, q.about_ref, q.title, q.status, q.created_at, q.is_demo,
         (select m.body from question_messages m where m.question_id = q.id and m.author_kind = 'office' order by m.created_at desc limit 1) as last_office_reply,
         (select max(m.created_at) from question_messages m where m.question_id = q.id and m.author_kind = 'office') as last_office_reply_at
  from questions q join constituencies c on c.id = q.constituency_id
  where q.visibility = 'public' and q.status in ('open','answered','closed') and q.about_kind is not null;
grant select on public_question_about to anon, authenticated;
