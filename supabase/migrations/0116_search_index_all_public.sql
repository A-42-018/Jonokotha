-- WP 17 (b): the Banglish search index covers every public record, and stays correct when a record is edited.
--   * Before: search_public() looked at public issues and published ideas only, and the stored search key was written on INSERT only,
--     so an edited title or description kept its old key and a search could find the old words or miss the new ones.
--   * Now: the key is also rewritten on UPDATE of the searched columns, and public questions, published announcements and projects
--     are searched too. The function keeps its name, arguments and result columns (kind, ref, title, constituency_key, created_at),
--     so the route and the MCP/RLS tests are unchanged.
-- What can be found is exactly what the public views already show: issues with public_visibility, ideas in a published state,
-- questions with visibility 'public' that passed review (open, answered, closed), announcements with status 'published', projects.
-- Private reports, private questions, drafts, hidden or withdrawn items and unreviewed items are never returned, and no personal
-- data is returned (only reference, title, area key and date). The function is SECURITY DEFINER only to read the key column,
-- which no role can select directly; every branch repeats the public condition of its public view.
-- Safe to run twice. NOT applied to any database yet.

alter table questions add column if not exists search_key text;
alter table announcements add column if not exists search_key text;
alter table projects add column if not exists search_key text;

create or replace function set_search_key() returns trigger language plpgsql as $$
begin
  if tg_table_name = 'issues' then new.search_key := search_skeleton(new.title || ' ' || new.description || ' ' || coalesce(new.area, ''));
  elsif tg_table_name = 'ideas' then new.search_key := search_skeleton(new.title || ' ' || new.body);
  elsif tg_table_name = 'questions' then new.search_key := search_skeleton(new.title || ' ' || new.body);
  elsif tg_table_name = 'announcements' then new.search_key := search_skeleton(new.title || ' ' || new.body);
  elsif tg_table_name = 'projects' then new.search_key := search_skeleton(new.title || ' ' || coalesce(new.description, ''));
  end if;
  return new;
end $$;

drop trigger if exists issues_search_key_trg on issues;
create trigger issues_search_key_trg before insert or update of title, description, area on issues for each row execute function set_search_key();
drop trigger if exists ideas_search_key_trg on ideas;
create trigger ideas_search_key_trg before insert or update of title, body on ideas for each row execute function set_search_key();
drop trigger if exists questions_search_key_trg on questions;
create trigger questions_search_key_trg before insert or update of title, body on questions for each row execute function set_search_key();
drop trigger if exists announcements_search_key_trg on announcements;
create trigger announcements_search_key_trg before insert or update of title, body on announcements for each row execute function set_search_key();
drop trigger if exists projects_search_key_trg on projects;
create trigger projects_search_key_trg before insert or update of title, description on projects for each row execute function set_search_key();

-- Fill the new keys, and repair stale ones. Only rows whose key is missing or out of date are written (normally none for issues and ideas).
update questions set search_key = search_skeleton(title || ' ' || body) where search_key is distinct from search_skeleton(title || ' ' || body);
update announcements set search_key = search_skeleton(title || ' ' || body) where search_key is distinct from search_skeleton(title || ' ' || body);
update projects set search_key = search_skeleton(title || ' ' || coalesce(description, '')) where search_key is distinct from search_skeleton(title || ' ' || coalesce(description, ''));
update issues set search_key = search_skeleton(title || ' ' || description || ' ' || coalesce(area, '')) where search_key is distinct from search_skeleton(title || ' ' || description || ' ' || coalesce(area, ''));
update ideas set search_key = search_skeleton(title || ' ' || body) where search_key is distinct from search_skeleton(title || ' ' || body);

create index if not exists questions_search_key_idx on questions using gin (search_key gin_trgm_ops) where visibility = 'public';
create index if not exists announcements_search_key_idx on announcements using gin (search_key gin_trgm_ops) where status = 'published';
create index if not exists projects_search_key_idx on projects using gin (search_key gin_trgm_ops);

-- Every query token (as a skeleton) must occur in the item's key. PUBLIC items only. Needs at least two skeleton letters in total,
-- the same rule the on-screen filter uses, so one stray letter does not match everything.
create or replace function search_public(p_q text, p_constituency text default null, p_limit integer default 20)
returns table (kind text, ref text, title text, constituency_key text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare toks text[]; q text := btrim(coalesce(p_q, ''));
begin
  if char_length(q) not between 2 and 100 then raise exception 'query' using errcode = 'JK002', detail = 'q'; end if;
  toks := array(select t from unnest(string_to_array(search_skeleton(q), ' ')) t where t <> '');
  if coalesce(array_length(toks, 1), 0) = 0 or char_length(array_to_string(toks, '')) < 2 then return; end if;
  return query
  select * from (
    select 'issue'::text k, i.ref, i.title, i.constituency_key, i.created_at from issues i
     where i.public_visibility and (p_constituency is null or i.constituency_key = p_constituency)
       and not exists (select 1 from unnest(toks) t where i.search_key not like '%' || t || '%')
    union all
    select 'idea', d.ref, d.title, c.key, d.created_at from ideas d join constituencies c on c.id = d.constituency_id
     where d.status in ('published','under_consideration','planned','declined') and (p_constituency is null or c.key = p_constituency)
       and not exists (select 1 from unnest(toks) t where d.search_key not like '%' || t || '%')
    union all
    select 'question', qu.ref, qu.title, c.key, qu.created_at from questions qu join constituencies c on c.id = qu.constituency_id
     where qu.visibility = 'public' and qu.status in ('open','answered','closed') and (p_constituency is null or c.key = p_constituency)
       and not exists (select 1 from unnest(toks) t where qu.search_key not like '%' || t || '%')
    union all
    select 'announcement', a.ref, a.title, c.key, coalesce(a.published_at, a.created_at) from announcements a join constituencies c on c.id = a.constituency_id
     where a.status = 'published' and (p_constituency is null or c.key = p_constituency)
       and not exists (select 1 from unnest(toks) t where a.search_key not like '%' || t || '%')
    union all
    select 'project', p.ref, p.title, c.key, p.created_at from projects p join constituencies c on c.id = p.constituency_id
     where (p_constituency is null or c.key = p_constituency)
       and not exists (select 1 from unnest(toks) t where p.search_key not like '%' || t || '%')
  ) r order by r.created_at desc limit least(greatest(p_limit, 1), 50);
end $$;
revoke all on function search_public(text, text, integer) from public;
grant execute on function search_public(text, text, integer) to anon, authenticated;
