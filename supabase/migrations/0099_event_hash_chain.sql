-- WP 10 (part 1 of 3): tamper-evident case history. Every NEW row in issue_events is linked to the one before it in the same case:
-- row_hash = sha256(previous row_hash + this row's fields). Change, remove or reorder a row and the chain stops matching.
--
-- WHAT THIS IS AND IS NOT: it makes changes VISIBLE. It does not stop someone who owns the database from rewriting the whole chain
-- (they can disable triggers and recompute every hash). That is only caught when the daily fingerprint (0100) has been copied somewhere
-- outside the database. Not a blockchain: one chain per case, written by a database trigger, checked by a script (scripts/verify-chain.mjs).
--
-- HOT WRITE PATH: the trigger runs on every event insert. It takes a transaction-level advisory lock for ONE case, so two writers on the
-- same case queue up (microseconds) and writers on different cases, and every new report, never wait for each other.
-- Existing rows are NOT rewritten: they stay with chain_seq null, which means "before chain start" (see chain_meta). The first new
-- event of a case starts its chain at 1 with the start marker 'genesis:<issue id>'.
-- Rollback: supabase/rollback/0099_0101_tamper_evident_down.sql. Needs 0005 and 0010. Safe to run twice.

alter table issue_events add column if not exists chain_seq integer;
alter table issue_events add column if not exists chained_at timestamptz;
alter table issue_events add column if not exists prev_hash text;
alter table issue_events add column if not exists row_hash text;

create table if not exists chain_meta (
  key text primary key,
  value text not null,
  set_at timestamptz not null default now()
);
alter table chain_meta enable row level security;
drop policy if exists chain_meta_select on chain_meta;
create policy chain_meta_select on chain_meta for select using (true);   -- public: the start date is part of the honest statement
revoke all on chain_meta from anon, authenticated;
grant select on chain_meta to anon, authenticated;
insert into chain_meta (key, value) values ('chain_started_at', to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))
  on conflict (key) do nothing;

-- The newest link of each case: one row per case, updated only by the trigger below.
create table if not exists issue_chain_heads (
  issue_id uuid primary key references issues on delete cascade,
  chain_seq integer not null,
  head_hash text not null,
  updated_at timestamptz not null default clock_timestamp()
);
alter table issue_chain_heads enable row level security;
revoke all on issue_chain_heads from anon, authenticated;     -- no policy and no grant: only the SECURITY DEFINER functions touch it
revoke all on issue_chain_heads from service_role;   -- the trigger writes as the table owner
grant select on issue_chain_heads to service_role;
create unique index if not exists issue_events_chain_uq on issue_events (issue_id, chain_seq) where chain_seq is not null;

-- The one definition of "what is hashed". scripts/lib/chain-verify.mjs repeats it byte for byte (the unit test keeps them in step).
-- Fields are joined with the control character 0x1f. Free text is never copied: only its sha256 goes into the chain.
create or replace function chain_row_hash(p_prev text, e issue_events) returns text
language sql stable set search_path = public as $$
  select encode(sha256(convert_to(concat_ws(E'\x1f',
    p_prev, e.chain_seq::text, e.issue_id::text, e.id::text, e.event_type,
    coalesce(e.from_status::text, '-'), coalesce(e.to_status::text, '-'), coalesce(e.actor_id::text, '-'), e.is_public::text,
    to_char(e.chained_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    coalesce(encode(sha256(convert_to(e.public_message, 'UTF8')), 'hex'), '-'),
    coalesce(encode(sha256(convert_to(e.internal_note, 'UTF8')), 'hex'), '-'),
    encode(sha256(convert_to(e.metadata::text, 'UTF8')), 'hex')), 'UTF8')), 'hex') $$;
revoke all on function chain_row_hash(text, issue_events) from public, anon, authenticated;
grant execute on function chain_row_hash(text, issue_events) to service_role;

-- BEFORE INSERT: lock this case, take the next number, link to the previous row, store the hash. Named so it fires last of the BEFORE triggers.
create or replace function issue_events_chain() returns trigger language plpgsql security definer set search_path = public as $$
declare v_seq integer; v_prev text;
begin
  perform pg_advisory_xact_lock(hashtextextended('jk-chain:' || new.issue_id::text, 0));   -- per case; released at commit or rollback
  select h.chain_seq, h.head_hash into v_seq, v_prev from issue_chain_heads h where h.issue_id = new.issue_id;
  if not found then v_seq := 0; v_prev := 'genesis:' || new.issue_id::text; end if;
  new.chain_seq := v_seq + 1;
  new.chained_at := clock_timestamp();
  new.prev_hash := v_prev;
  new.row_hash := chain_row_hash(v_prev, new);
  insert into issue_chain_heads (issue_id, chain_seq, head_hash) values (new.issue_id, new.chain_seq, new.row_hash)
    on conflict (issue_id) do update set chain_seq = excluded.chain_seq, head_hash = excluded.head_hash, updated_at = clock_timestamp();
  return new;
end $$;
revoke all on function issue_events_chain() from public, anon, authenticated;
drop trigger if exists issue_events_zz_chain on issue_events;
create trigger issue_events_zz_chain before insert on issue_events for each row execute function issue_events_chain();

-- The chain columns are as unchangeable as the rest of the row (issue_events_no_update from 0010 already refuses every UPDATE).

-- Check one case inside the database. Returns the first sequence number that does not match, or null when the chain is intact.
-- Administrators only. A row removed from the end is not seen here (nothing follows it): the daily fingerprint catches that.
create or replace function verify_issue_chain(p_issue uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r issue_events%rowtype; v_prev text := 'genesis:' || p_issue::text; v_expect integer := 1; v_n integer := 0; h issue_chain_heads%rowtype;
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  for r in select * from issue_events where issue_id = p_issue and chain_seq is not null order by chain_seq loop
    v_n := v_n + 1;
    if r.chain_seq <> v_expect or r.prev_hash is distinct from v_prev or r.row_hash is distinct from chain_row_hash(v_prev, r) then
      return jsonb_build_object('ok', false, 'broken_at', v_expect, 'checked', v_n - 1);
    end if;
    v_prev := r.row_hash; v_expect := v_expect + 1;
  end loop;
  select * into h from issue_chain_heads where issue_id = p_issue;
  if found and (h.chain_seq <> v_expect - 1 or h.head_hash is distinct from v_prev) then
    return jsonb_build_object('ok', false, 'broken_at', v_expect, 'checked', v_n, 'reason', 'head_mismatch');
  end if;
  return jsonb_build_object('ok', true, 'checked', v_n, 'before_chain_start', (select count(*) from issue_events where issue_id = p_issue and chain_seq is null));
end $$;
revoke all on function verify_issue_chain(uuid) from public, anon;
grant execute on function verify_issue_chain(uuid) to authenticated;

-- Export for the offline checker (scripts/verify-chain.mjs). Administrators only, audited. No free text: only the hashes of the text,
-- plus the actor id (a pseudonymous id, not a name). p_issue null = every chained case, WHOLE cases at a time (p_cases per page; page with
-- p_after_issue = the last issue id of the previous page).
create or replace function export_issue_chain(p_issue uuid default null, p_after_issue uuid default null, p_cases integer default 500)
returns table (issue_id uuid, event_id uuid, chain_seq integer, prev_hash text, row_hash text, event_type text, from_status text, to_status text,
               actor_id uuid, is_public boolean, chained_at text, message_sha256 text, note_sha256 text, metadata_sha256 text)
language plpgsql security definer set search_path = public as $$
declare v_cases integer := least(greatest(coalesce(p_cases, 500), 1), 2000);
begin
  if not is_admin() then raise exception 'administrators only' using errcode = '42501'; end if;
  perform audit_write('audit.chain_export', 'issue', coalesce(p_issue::text, 'all'), null, null, jsonb_build_object('cases', v_cases));
  return query
    select e.issue_id, e.id, e.chain_seq, e.prev_hash, e.row_hash, e.event_type, e.from_status::text, e.to_status::text,
           e.actor_id, e.is_public, to_char(e.chained_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
           coalesce(encode(sha256(convert_to(e.public_message, 'UTF8')), 'hex'), '-'),
           coalesce(encode(sha256(convert_to(e.internal_note, 'UTF8')), 'hex'), '-'),
           encode(sha256(convert_to(e.metadata::text, 'UTF8')), 'hex')
      from issue_events e
     where e.chain_seq is not null
       and e.issue_id in (select c.issue_id from (select distinct x.issue_id from issue_events x
                           where x.chain_seq is not null and (p_issue is null or x.issue_id = p_issue) and (p_after_issue is null or x.issue_id > p_after_issue)
                           order by x.issue_id limit v_cases) c)
     order by e.issue_id, e.chain_seq;
end $$;
revoke all on function export_issue_chain(uuid, uuid, integer) from public, anon;
grant execute on function export_issue_chain(uuid, uuid, integer) to authenticated;
