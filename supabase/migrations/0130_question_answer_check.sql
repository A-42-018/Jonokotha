-- WP 3: "did you get a real answer?" check. After the office has written back to a question, the person who asked can say yes, no or not yet.
-- One answer per question (it can be changed). The answer is private to the asker; the public sees only an area total, hidden until at least 10 people
-- have answered (stricter than the usual 5), and it is labelled "reported by citizens". Nothing here is per person, and it is never used to rank anyone.
-- Safe to run twice. NOT applied to the live database: apply in order after review.
create table if not exists question_answer_checks (
  question_id uuid primary key references questions on delete cascade,
  constituency_id uuid not null references constituencies,
  answer text not null check (answer in ('yes','no','not_yet')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists question_answer_checks_area_idx on question_answer_checks (constituency_id, created_at);
alter table question_answer_checks enable row level security;
drop policy if exists question_answer_checks_select on question_answer_checks;
create policy question_answer_checks_select on question_answer_checks for select
  using (exists (select 1 from questions q where q.id = question_id and q.asker_id = auth.uid()));
revoke all on question_answer_checks from anon, authenticated;
grant select on question_answer_checks to authenticated;

-- Only the asker, only after an office reply exists. Writes go through this function (no direct insert or update).
create or replace function set_question_answer_check(p_ref text, p_answer text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); v questions%rowtype;
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if p_answer not in ('yes','no','not_yet') then raise exception 'answer' using errcode = 'JK002', detail = 'answer'; end if;
  select * into v from questions where ref = p_ref and asker_id = uid;
  if not found then raise exception 'question not found' using errcode = 'JK404'; end if;
  if not exists (select 1 from question_messages m where m.question_id = v.id and m.author_kind = 'office') then
    raise exception 'no reply yet' using errcode = 'JK003', detail = 'not_answered';
  end if;
  insert into question_answer_checks (question_id, constituency_id, answer) values (v.id, v.constituency_id, p_answer)
  on conflict (question_id) do update set answer = excluded.answer, updated_at = now();
  return jsonb_build_object('ref', v.ref, 'answer', p_answer);
end $$;
revoke all on function set_question_answer_check(text, text) from public, anon;
grant execute on function set_question_answer_check(text, text) to authenticated;

-- The asker's own answer for one question ("my answer"); null when none yet.
create or replace function my_question_answer_check(p_ref text) returns text
language sql stable security definer set search_path = public as $$
  select k.answer from question_answer_checks k join questions q on q.id = k.question_id where q.ref = p_ref and q.asker_id = auth.uid()
$$;
revoke all on function my_question_answer_check(text) from public, anon;
grant execute on function my_question_answer_check(text) to authenticated;

-- Public area total. The counts are null (hidden) until 10 people have answered; the dates show the range the answers cover.
create or replace view public_answer_check_summary with (security_invoker = false) as
  select c.key as constituency_key, c.is_demo,
         count(*)::int >= 10 as shown,
         case when count(*) >= 10 then count(*)::int end as replies,
         case when count(*) >= 10 then count(*) filter (where k.answer = 'yes')::int end as yes_count,
         case when count(*) >= 10 then count(*) filter (where k.answer = 'no')::int end as no_count,
         case when count(*) >= 10 then count(*) filter (where k.answer = 'not_yet')::int end as not_yet_count,
         case when count(*) >= 10 then min(k.created_at) end as first_at,
         case when count(*) >= 10 then max(k.updated_at) end as last_at
  from question_answer_checks k join constituencies c on c.id = k.constituency_id
  group by c.key, c.is_demo;
grant select on public_answer_check_summary to anon, authenticated;
