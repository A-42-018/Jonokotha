-- WP 11 hero feature: themes in what citizens said in public (public issues, ideas, questions, consultation statements). Requires 0006, 0010, 0015, 0016, 0070, 0091.
-- A theme is a short title and summary written by a model (or by the keyword baseline) and EVERY theme points back to the source texts it was made from.
-- Nothing is shown publicly until a staff member approves it (0108). People decide, AI assists. Safe to run twice.
-- 1. ai_runs may record the 'themes' agent (one value added to the allowed list; no data changes).
alter table ai_runs drop constraint if exists ai_runs_agent_check;
alter table ai_runs add constraint ai_runs_agent_check
  check (agent in ('intake','duplicate','routing','copilot','translation','insight','idea','transcription','helper','ingest','themes'));

-- 2. Tables. Writes only through the functions in 0108; signed-in staff read their own area's rows through RLS.
create sequence if not exists voice_theme_seq start 1000;
create table if not exists voice_themes (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default ('TH-' || to_char(now(), 'YYYY') || '-' || nextval('voice_theme_seq')),
  constituency_id uuid not null references constituencies,
  title text not null check (char_length(title) between 5 and 140),
  summary text not null check (char_length(summary) between 10 and 600),
  lang text not null check (lang in ('bn','en')),
  -- ai: written by the model and checked against its sources; baseline: plain keyword grouping, no model
  method text not null check (method in ('ai','baseline')),
  model text check (model is null or char_length(model) <= 80),
  -- draft: waiting for staff; approved: shown publicly; rejected: staff said no; withdrawn: replaced or taken down
  status text not null default 'draft' check (status in ('draft','approved','rejected','withdrawn')),
  edited boolean not null default false,
  batch_id uuid not null,
  generated_by uuid references profiles on delete set null,
  generated_at timestamptz not null default now(),
  reviewed_by uuid references profiles on delete set null,
  reviewed_at timestamptz,
  review_note text check (review_note is null or char_length(review_note) <= 300),
  is_demo boolean not null default false
);
create index if not exists voice_themes_area_idx on voice_themes (constituency_id, status, generated_at desc);

create table if not exists voice_theme_sources (
  theme_id uuid not null references voice_themes on delete cascade,
  kind text not null check (kind in ('issue','idea','question','statement')),
  ref text not null check (char_length(ref) between 1 and 80),
  primary key (theme_id, kind, ref)
);

alter table voice_themes enable row level security;
alter table voice_theme_sources enable row level security;
drop policy if exists voice_themes_select on voice_themes;
create policy voice_themes_select on voice_themes for select using (office_can(constituency_id, 'view', null) or is_admin());
drop policy if exists voice_theme_sources_select on voice_theme_sources;
create policy voice_theme_sources_select on voice_theme_sources for select
  using (exists (select 1 from voice_themes t where t.id = theme_id and (office_can(t.constituency_id, 'view', null) or is_admin())));
revoke all on voice_themes, voice_theme_sources from anon, authenticated;
grant select on voice_themes, voice_theme_sources to authenticated;
