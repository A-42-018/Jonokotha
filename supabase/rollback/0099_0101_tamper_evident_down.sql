-- ROLLBACK for migrations 0099, 0100 and 0101 (WP 10, tamper-evident history). Run by hand, as the database owner, after review.
-- It removes the chain, the fingerprints and the open log, and returns the event table to its state before 0099.
-- WARNING: the fingerprints table is the only record of the daily fingerprints. If any were published, keep that copy first:
--   copy (select * from chain_fingerprints order by day) to stdout with csv header;
-- The history rows themselves (issue_events) are NOT deleted: only the four chain columns on them are dropped.
-- Order matters: functions and triggers first, then tables, then columns. Safe to run twice.
-- Then delete the three migration files (0099, 0100, 0101) or mark them reverted in your migration history, and remove the schedule
-- (vercel.json entry for /api/internal/audit/fingerprint and the path in .github/workflows/jobs.yml) so the job does not call a missing function.

begin;
drop function if exists issue_openers(text);
drop function if exists record_case_open(text);
drop table if exists issue_opens;

drop function if exists record_chain_fingerprint(date);
drop table if exists chain_fingerprints;     -- its append-only triggers go with it

drop trigger if exists issue_events_zz_chain on issue_events;
drop function if exists issue_events_chain();
drop function if exists export_issue_chain(uuid, uuid, integer);
drop function if exists verify_issue_chain(uuid);
drop function if exists chain_row_hash(text, issue_events);
drop table if exists issue_chain_heads;
drop index if exists issue_events_chain_uq;
drop table if exists chain_meta;

-- issue_events refuses UPDATE, but dropping a column is DDL, not an UPDATE.
alter table issue_events drop column if exists row_hash;
alter table issue_events drop column if exists prev_hash;
alter table issue_events drop column if exists chained_at;
alter table issue_events drop column if exists chain_seq;
commit;
