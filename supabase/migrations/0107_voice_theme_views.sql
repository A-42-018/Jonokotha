-- WP 11: public views for themes. Requires 0106. Safe to run twice.
-- public_voice_items: the texts a theme may be built from. Every row is already public elsewhere (public issue, published idea, public question, approved
-- consultation statement); there is NO author column. Signed-in users only (staff use it to generate, the source links are served through public_theme_sources).
create or replace view public_voice_items with (security_invoker = false) as
  select 'issue'::text as kind, c.ref::text as ref, c.ref::text as link_ref, c.constituency_key::text as constituency_key, c.title::text as title, coalesce(c.description, '')::text as body, c.created_at
    from public_cases c where c.constituency_key is not null
  union all
  select 'idea'::text, i.ref::text, i.ref::text, i.constituency_key::text, i.title::text, i.body::text, i.created_at from public_ideas i
  union all
  select 'question'::text, q.ref::text, q.ref::text, q.constituency_key::text, q.title::text, q.body::text, q.created_at from public_questions q
  union all
  select 'statement'::text, s.id::text, cn.ref::text, k.key::text, null::text, s.body::text, s.created_at
    from consultation_statements s join consultations cn on cn.id = s.consultation_id join constituencies k on k.id = cn.constituency_id
    where s.status = 'approved' and cn.status in ('open','closed','reported');
revoke all on public_voice_items from anon;
grant select on public_voice_items to authenticated;

-- The source links of APPROVED themes, joined live to the public texts: a source that was hidden or withdrawn disappears from here at once.
create or replace view public_theme_sources with (security_invoker = false) as
  select t.ref as theme_ref, s.kind, s.ref, v.link_ref, v.title, left(v.body, 280) as excerpt, v.created_at
  from voice_theme_sources s
  join voice_themes t on t.id = s.theme_id and t.status = 'approved'
  join constituencies k on k.id = t.constituency_id
  join public_voice_items v on v.kind = s.kind and v.ref = s.ref and v.constituency_key = k.key;

-- Approved themes only. A theme with fewer than 2 sources still public is not shown. The exact count is given only from 5 up (small-count rule); below that it is null.
create or replace view public_themes with (security_invoker = false) as
  select t.ref, k.key as constituency_key, t.title, t.summary, t.lang, t.method, t.edited, t.generated_at, t.reviewed_at, t.is_demo,
         case when n.cnt >= 5 then n.cnt end as source_count
  from voice_themes t
  join constituencies k on k.id = t.constituency_id
  cross join lateral (select count(*)::int as cnt from public_theme_sources p where p.theme_ref = t.ref) n
  where t.status = 'approved' and n.cnt >= 2;
grant select on public_theme_sources, public_themes to anon, authenticated;
