-- destructive-approved: the word "truncate" appears only in a REVOKE and in a trigger that REFUSES truncation of chain_fingerprints; no data is removed
-- WP 10 (part 2 of 3): the daily fingerprint. One short code per day that stands for every case chain as it was at the end of that UTC day.
-- Anyone can read it (no names, no case text, no personal data: only counts and a hash). A scheduled job writes it once a day
-- (POST /api/internal/audit/fingerprint, Bearer CRON_SECRET), and each fingerprint also folds in the one before it.
--
-- WHY IT MATTERS: the hash chain (0099) shows a change only if somebody still holds an honest copy to compare with. The fingerprint is that
-- copy. If it is also written down OUTSIDE the database (a pinned post, a printed page, a repository outside this project), then even a
-- database owner who rewrites every row and every hash cannot rewrite history without a published fingerprint no longer matching.
-- Until someone really publishes it elsewhere, the strongest honest claim is "tamper-evident against everyone except the database owner".
--
-- What day D covers: every chained event whose chained_at is before 00:00 UTC of day D+1. Only finished days can be recorded.
-- Fingerprint = sha256(previous fingerprint | day | case count | event count | digest of the case heads), heads sorted by issue id.
-- scripts/lib/chain-verify.mjs recomputes it from an export. A case deleted later (an audited admin act) changes what a recomputation sees.
-- Rollback: supabase/rollback/0099_0101_tamper_evident_down.sql. Needs 0099. Safe to run twice.

create table if not exists chain_fingerprints (
  day date primary key,
  cutoff_at timestamptz not null,
  case_count integer not null check (case_count >= 0),
  event_count integer not null check (event_count >= 0),
  heads_digest text not null,
  prev_fingerprint text not null,
  fingerprint text not null unique,
  computed_at timestamptz not null default clock_timestamp()
);
alter table chain_fingerprints enable row level security;
drop policy if exists chain_fingerprints_select on chain_fingerprints;
create policy chain_fingerprints_select on chain_fingerprints for select using (true);
revoke all on chain_fingerprints from anon, authenticated;
grant select on chain_fingerprints to anon, authenticated;
revoke insert, update, delete, truncate on chain_fingerprints from service_role;   -- the function below (owner) is the only writer

-- Append-only, like the audit log (audit_block comes from 0010).
drop trigger if exists chain_fingerprints_no_update on chain_fingerprints;
create trigger chain_fingerprints_no_update before update on chain_fingerprints for each row execute function audit_block();
drop trigger if exists chain_fingerprints_no_delete on chain_fingerprints;
create trigger chain_fingerprints_no_delete before delete on chain_fingerprints for each row execute function audit_block();
drop trigger if exists chain_fingerprints_no_truncate on chain_fingerprints;
create trigger chain_fingerprints_no_truncate before truncate on chain_fingerprints for each statement execute function audit_block();

-- Record the fingerprint of one finished UTC day (default: yesterday). Returns the existing row when the day is already recorded.
-- Only the service role (the scheduled job) and the database owner can call it. It does not touch any case.
create or replace function record_chain_fingerprint(p_day date default null) returns chain_fingerprints
language plpgsql security definer set search_path = public as $$
declare v_day date := coalesce(p_day, ((now() at time zone 'UTC')::date - 1)); v_cut timestamptz; v_prev text; v_digest text; v_cases integer; v_events integer;
        r chain_fingerprints;
begin
  if v_day >= (now() at time zone 'UTC')::date then raise exception 'only a finished day can be fingerprinted' using errcode = 'JK003', detail = 'day_not_finished'; end if;
  perform pg_advisory_xact_lock(hashtextextended('jk-chain-fingerprint', 0));
  select * into r from chain_fingerprints where day = v_day;
  if found then return r; end if;
  v_cut := ((v_day + 1)::timestamp at time zone 'UTC');
  select f.fingerprint into v_prev from chain_fingerprints f where f.day < v_day order by f.day desc limit 1;
  v_prev := coalesce(v_prev, 'start');
  select count(*)::int, coalesce(sum(h.n), 0)::int,
         encode(sha256(convert_to(coalesce(string_agg(h.issue_id::text || ':' || h.n::text || ':' || h.row_hash, E'\n' order by h.issue_id), ''), 'UTF8')), 'hex')
    into v_cases, v_events, v_digest
    from (select distinct on (e.issue_id) e.issue_id, e.chain_seq as n, e.row_hash
            from issue_events e where e.chain_seq is not null and e.chained_at < v_cut
           order by e.issue_id, e.chain_seq desc) h;
  insert into chain_fingerprints (day, cutoff_at, case_count, event_count, heads_digest, prev_fingerprint, fingerprint)
  values (v_day, v_cut, v_cases, v_events, v_digest, v_prev,
          encode(sha256(convert_to(concat_ws('|', v_prev, v_day::text, v_cases::text, v_events::text, v_digest), 'UTF8')), 'hex'))
  returning * into r;
  return r;
end $$;
revoke all on function record_chain_fingerprint(date) from public, anon, authenticated;
grant execute on function record_chain_fingerprint(date) to service_role;
