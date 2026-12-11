-- P5-9: live Q&A at an MP's meeting. A public question can be about a meeting (an area event), so residents ask and support questions on
-- one page while it runs. Same limits and moderation as every other question. Requires 0132; the meetings come from 0306.
-- Safe to run twice. NOT applied to the live database: numbered below 0312, so it needs the out-of-order procedure.
alter table questions drop constraint if exists questions_about_kind_check;
alter table questions add constraint questions_about_kind_check check (about_kind is null or about_kind in ('project','budget_entry','event'));

-- As in 0132, with one more kind: a published meeting of the same area, from 14 days before it starts until a day after it ends.
create or replace function ask_question_about(p_constituency text, p_visibility text, p_title text, p_body text, p_about_kind text, p_about_ref text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ok boolean := false; r jsonb;
begin
  if p_about_kind = 'project' then
    ok := exists (select 1 from public_projects x where x.ref = p_about_ref and x.constituency_key = p_constituency);
  elsif p_about_kind = 'budget_entry' then
    ok := exists (select 1 from public_budget_entries x where x.id::text = p_about_ref and x.constituency_key = p_constituency);
  elsif p_about_kind = 'event' then
    ok := exists (select 1 from public_area_events x where x.ref = p_about_ref and x.constituency_key = p_constituency and x.status = 'published'
                  and x.starts_at <= now() + interval '14 days' and coalesce(x.ends_at, x.starts_at + interval '6 hours') > now() - interval '1 day');
  end if;
  if not ok then raise exception 'about' using errcode = 'JK002', detail = 'about'; end if;
  r := ask_question(p_constituency, p_visibility, p_title, p_body);
  update questions set about_kind = p_about_kind, about_ref = p_about_ref where ref = r->>'ref' and asker_id = auth.uid();
  return r || jsonb_build_object('about_kind', p_about_kind, 'about_ref', p_about_ref);
end $$;
revoke all on function ask_question_about(text, text, text, text, text, text) from public, anon;
grant execute on function ask_question_about(text, text, text, text, text, text) to authenticated;
