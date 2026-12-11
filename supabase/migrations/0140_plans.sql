-- BM-2: plans and office subscriptions. The price list mirrors docs/business/pricing.md and src/lib/plans.ts (launch prices, to test).
-- No payment is collected anywhere: a subscription is a record an administrator keeps.
-- Safe to run twice. NOT applied to the live database: 0140 to 0142 are numbered below 0312, which production already has, so they need the
-- out-of-order procedure (dry run, then `supabase db push --include-all` only when the list matches).
create table if not exists plans (
  key text primary key check (key ~ '^[a-z_]{2,30}$'),
  price_bdt integer check (price_bdt >= 0),
  price_bdt_max integer check (price_bdt_max >= price_bdt),
  sort smallint not null default 0
);
alter table plans enable row level security;
drop policy if exists plans_read on plans;
create policy plans_read on plans for select using (true);
revoke all on plans from anon, authenticated;
grant select on plans to anon, authenticated;

-- The paid features of each plan, named like the platform's feature flags. A feature that appears in no plan is free to every office.
create table if not exists plan_features (
  plan_key text not null references plans on delete cascade,
  feature text not null check (feature ~ '^[a-z0-9_]{2,40}$'),
  primary key (plan_key, feature)
);
alter table plan_features enable row level security;
drop policy if exists plan_features_read on plan_features;
create policy plan_features_read on plan_features for select using (true);
revoke all on plan_features from anon, authenticated;
grant select on plan_features to anon, authenticated;

insert into plans (key, price_bdt, price_bdt_max, sort) values
  ('union', 3000, null, 1), ('municipal', 15000, null, 2), ('mp_office', 20000, null, 3), ('city', 150000, 300000, 4), ('utility', null, null, 5)
on conflict (key) do nothing;

insert into plan_features (plan_key, feature)
select p.key, f from plans p cross join unnest(array['consultations','priority_ranking','surveys','commitments']) f
where p.key in ('municipal','mp_office','city')
on conflict do nothing;
insert into plan_features (plan_key, feature)
select p.key, f from plans p cross join unnest(array['participatory_budgeting','budget_transparency','open_data','rti_helper','mp_records','assisted_reporting','regional_admin']) f
where p.key in ('mp_office','city')
on conflict do nothing;

-- One row per constituency office. No row means no plan has been assigned yet, and nothing is limited.
create table if not exists office_subscriptions (
  constituency_id uuid primary key references constituencies on delete cascade,
  plan_key text not null references plans,
  status text not null check (status in ('trial','active','paused','ended')),
  starts_on date not null,
  ends_on date check (ends_on >= starts_on),
  -- The agreed monthly price at the time, so a later price change does not rewrite old agreements.
  price_bdt integer not null default 0 check (price_bdt between 0 and 10000000),
  addons text[] not null default '{}' check (addons <@ array['helper','open311_api']),
  note text check (char_length(note) <= 500),
  updated_by uuid references profiles on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table office_subscriptions enable row level security;
-- No policy on purpose: read and written only through the functions in 0142.
revoke all on office_subscriptions from anon, authenticated;
