-- Links from an idea to the consultations, polls and budget options that follow it up (webbook c-journey).
-- The office adds or removes a link through audited functions; the public sees only links whose target is itself public, on ideas that are public.
-- Writes: no direct grant. Nothing is invented: a link exists only because an office member made it.

create table if not exists idea_links (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references ideas on delete cascade,
  kind text not null check (kind in ('consultation','poll','budget_option')),
  -- consultation: CN-… ; poll: PL-… ; budget_option: the participatory-budget cycle (PB-…), with option_position naming one option of it
  target_ref text not null check (target_ref ~ '^[A-Za-z0-9._-]{3,64}$'),
  option_position integer check (option_position is null or option_position between 1 and 30),
  note text check (note is null or char_length(note) <= 200),
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  check (kind = 'budget_option' or option_position is null)
);
create unique index if not exists idea_links_unique on idea_links (idea_id, kind, target_ref, coalesce(option_position, 0));
create index if not exists idea_links_idea_idx on idea_links (idea_id);
alter table idea_links enable row level security;
drop policy if exists idea_links_select on idea_links;
create policy idea_links_select on idea_links for select using (
  exists (select 1 from ideas i where i.id = idea_id and (office_can(i.constituency_id, 'view', null) or is_admin())));
revoke all on idea_links from anon, authenticated;
grant select on idea_links to authenticated;

-- Public view: the title of the target comes from the target's own public view, so a draft or cancelled target never shows.
create or replace view public_idea_links with (security_invoker = false) as
  select i.ref as idea_ref, l.kind, l.target_ref, l.option_position, l.note, l.created_at,
         case l.kind when 'consultation' then c.question when 'poll' then p.question when 'budget_option' then coalesce(o.title, b.title) end as target_title,
         case l.kind when 'consultation' then c.status when 'poll' then p.status when 'budget_option' then b.status end as target_status
  from idea_links l
  join ideas i on i.id = l.idea_id and i.status in ('published','under_consideration','planned','declined')
  left join consultations c on l.kind = 'consultation' and c.ref = l.target_ref and c.constituency_id = i.constituency_id and c.status in ('open','closed','reported')
  left join polls p on l.kind = 'poll' and p.ref = l.target_ref and p.constituency_id = i.constituency_id and p.status in ('open','closed')
  left join pb_cycles b on l.kind = 'budget_option' and b.ref = l.target_ref and b.constituency_id = i.constituency_id and b.status in ('open','closed')
  left join pb_options o on l.kind = 'budget_option' and o.cycle_id = b.id and o.position = l.option_position
  where (l.kind = 'consultation' and c.id is not null) or (l.kind = 'poll' and p.id is not null) or (l.kind = 'budget_option' and b.id is not null and (l.option_position is null or o.id is not null));
revoke all on public_idea_links from anon, authenticated;
grant select on public_idea_links to anon, authenticated;

-- Adds a link. The target must exist, be public and belong to the idea's own area. Needs the right to decide on ideas (the same as answering one).
create or replace function link_idea(p_idea text, p_kind text, p_target text, p_position integer default null, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v ideas%rowtype; ok boolean := false; n text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into v from ideas where ref = p_idea and status in ('published','under_consideration','planned','declined');
  if not found or (not office_can(v.constituency_id, 'view', null) and not office_can(v.constituency_id, 'decide', null)) then raise exception 'idea not found' using errcode = 'JK404'; end if;
  if not office_can(v.constituency_id, 'decide', null) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_kind not in ('consultation','poll','budget_option') then raise exception 'kind' using errcode = 'JK002', detail = 'kind'; end if;
  if p_target is null or p_target !~ '^[A-Za-z0-9._-]{3,64}$' then raise exception 'target' using errcode = 'JK002', detail = 'target'; end if;
  if n is not null and char_length(n) > 200 then raise exception 'note' using errcode = 'JK002', detail = 'note'; end if;
  if p_kind <> 'budget_option' and p_position is not null then raise exception 'position' using errcode = 'JK002', detail = 'position'; end if;
  if p_kind = 'consultation' then
    ok := exists (select 1 from consultations where ref = p_target and constituency_id = v.constituency_id and status in ('open','closed','reported'));
  elsif p_kind = 'poll' then
    ok := exists (select 1 from polls where ref = p_target and constituency_id = v.constituency_id and status in ('open','closed'));
  else
    ok := exists (select 1 from pb_cycles b where b.ref = p_target and b.constituency_id = v.constituency_id and b.status in ('open','closed')
                   and (p_position is null or exists (select 1 from pb_options o where o.cycle_id = b.id and o.position = p_position)));
  end if;
  if not ok then raise exception 'target' using errcode = 'JK002', detail = 'target'; end if;
  insert into idea_links (idea_id, kind, target_ref, option_position, note, created_by) values (v.id, p_kind, p_target, p_position, n, auth.uid())
    on conflict (idea_id, kind, target_ref, (coalesce(option_position, 0))) do nothing;
  perform audit_write('idea.link', 'idea', v.ref, null, jsonb_build_object('kind', p_kind, 'target', p_target, 'position', p_position));
  return jsonb_build_object('idea', v.ref, 'kind', p_kind, 'target', p_target, 'position', p_position);
end $$;

-- Removes a link (the target itself is untouched).
create or replace function unlink_idea(p_idea text, p_kind text, p_target text, p_position integer default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v ideas%rowtype; gone integer;
begin
  select * into v from ideas where ref = p_idea;
  if not found or (not office_can(v.constituency_id, 'view', null) and not office_can(v.constituency_id, 'decide', null)) then raise exception 'idea not found' using errcode = 'JK404'; end if;
  if not office_can(v.constituency_id, 'decide', null) then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from idea_links where idea_id = v.id and kind = p_kind and target_ref = p_target and coalesce(option_position, 0) = coalesce(p_position, 0);
  get diagnostics gone = row_count;
  if gone = 0 then raise exception 'link not found' using errcode = 'JK404'; end if;
  perform audit_write('idea.unlink', 'idea', v.ref, jsonb_build_object('kind', p_kind, 'target', p_target, 'position', p_position), null);
  return jsonb_build_object('idea', v.ref, 'removed', true);
end $$;

-- What an office member can pick from: public consultations, polls and budget cycles of the idea's own area (titles only).
create or replace function idea_link_choices(p_idea text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v ideas%rowtype;
begin
  select * into v from ideas where ref = p_idea;
  if not found or not office_can(v.constituency_id, 'view', null) then raise exception 'idea not found' using errcode = 'JK404'; end if;
  return jsonb_build_object(
    'consultation', coalesce((select jsonb_agg(jsonb_build_object('ref', c.ref, 'title', c.question) order by c.created_at desc) from consultations c where c.constituency_id = v.constituency_id and c.status in ('open','closed','reported')), '[]'::jsonb),
    'poll', coalesce((select jsonb_agg(jsonb_build_object('ref', p.ref, 'title', p.question) order by p.created_at desc) from polls p where p.constituency_id = v.constituency_id and p.status in ('open','closed')), '[]'::jsonb),
    'budget_option', coalesce((select jsonb_agg(jsonb_build_object('ref', b.ref, 'title', b.title) order by b.opened_at desc nulls last) from pb_cycles b where b.constituency_id = v.constituency_id and b.status in ('open','closed')), '[]'::jsonb));
end $$;

revoke all on function link_idea(text, text, text, integer, text), unlink_idea(text, text, text, integer), idea_link_choices(text) from public, anon;
grant execute on function link_idea(text, text, text, integer, text), unlink_idea(text, text, text, integer), idea_link_choices(text) to authenticated;
