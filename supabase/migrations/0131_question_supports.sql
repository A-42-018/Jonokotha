-- WP 3: "I also ask this" on public questions. A signed-in, verified person can add themselves to a public question instead of asking it again.
-- One per person per question; not on your own question; only while the question is public and open or answered. Who joined is never shown:
-- the public sees a count only, and the count is hidden (null) under 5 people. Joining does not notify anyone and the office does not merge threads yet.
-- Safe to run twice. NOT applied to the live database: apply in order after review.
create table if not exists question_supports (
  question_id uuid not null references questions on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (question_id, user_id)
);
create index if not exists question_supports_user_idx on question_supports (user_id, created_at);
alter table question_supports enable row level security;
drop policy if exists question_supports_select on question_supports;
create policy question_supports_select on question_supports for select using (user_id = auth.uid());
revoke all on question_supports from anon, authenticated;
grant select on question_supports to authenticated;

-- Join or leave. 30 joins per person per day. Errors: not_open (not public or not open), own_question.
create or replace function set_question_support(p_ref text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); v questions%rowtype; n integer;
begin
  if uid is null or not verified_account() then raise exception 'a verified account is needed' using errcode = '42501'; end if;
  select * into v from questions where ref = p_ref and visibility = 'public' and status in ('open','answered');
  if not found then raise exception 'this question is not open' using errcode = 'JK003', detail = 'not_open'; end if;
  if v.asker_id = uid then raise exception 'your own question' using errcode = 'JK003', detail = 'own_question'; end if;
  if p_on then
    if (select count(*) from question_supports where user_id = uid and created_at > now() - interval '1 day') >= 30 then raise exception 'limit' using errcode = 'JK003', detail = 'support_limit'; end if;
    insert into question_supports (question_id, user_id) values (v.id, uid) on conflict do nothing;
  else
    delete from question_supports where question_id = v.id and user_id = uid;
  end if;
  select count(*) into n from question_supports where question_id = v.id;
  return jsonb_build_object('ref', v.ref, 'mine', p_on, 'support_count', case when n >= 5 then n end);
end $$;
revoke all on function set_question_support(text, boolean) from public, anon;
grant execute on function set_question_support(text, boolean) to authenticated;

-- Public counts for public questions. `support_count` is null while fewer than 5 people have joined; `has_supporters` says only that someone has.
create or replace view public_question_supports with (security_invoker = false) as
  select q.ref as question_ref, c.key as constituency_key,
         case when count(s.user_id) >= 5 then count(s.user_id)::int end as support_count,
         count(s.user_id) > 0 as has_supporters
  from questions q join constituencies c on c.id = q.constituency_id left join question_supports s on s.question_id = q.id
  where q.visibility = 'public' and q.status in ('open','answered','closed')
  group by q.ref, c.key;
grant select on public_question_supports to anon, authenticated;

-- The public questions of one area that the signed-in person has joined (their own list; nobody else's).
create or replace function my_question_supports(p_constituency text) returns setof text
language sql stable security definer set search_path = public as $$
  select q.ref from question_supports s join questions q on q.id = s.question_id join constituencies c on c.id = q.constituency_id
  where s.user_id = auth.uid() and c.key = p_constituency
$$;
revoke all on function my_question_supports(text) from public, anon;
grant execute on function my_question_supports(text) to authenticated;
