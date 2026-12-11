-- The audit log must never hold a citizen's own words (the rule stated in 0010). 0116 started refreshing issues.search_key when the
-- title, description or area changes; search_key is built from that text, and audit_issues() copied its old and new value into
-- audit_logs. This redefines audit_issues() only: search_key is derived, so it is left out altogether, and the two free-text columns
-- added by 0032 (duration_text, affected_who) are treated like the other content columns (their names are recorded, never their text).
-- Rows already in audit_logs are not rewritten: the log is append-only. Needs 0010, 0032 and 0035. Safe to run twice.
create or replace function audit_issues() returns trigger language plpgsql security definer set search_path = public as $$
declare
  o jsonb; n jsonb; k text; b jsonb := '{}'; a jsonb := '{}'; content text[] := '{}'; act text;
  skip constant text[] := array['updated_at','search_key','title','description','area','duration_text','affected_who','ai_summary','ai_similar','ai_confidence'];
begin
  if tg_op = 'INSERT' then
    perform audit_write('issue.create', 'issue', new.id::text, null,
      jsonb_build_object('ref', new.ref, 'status', new.status, 'constituency_id', new.constituency_id, 'category', new.category, 'reporter_id', new.reporter_id));
    return new;
  elsif tg_op = 'DELETE' then
    perform audit_write('issue.delete', 'issue', old.id::text,
      jsonb_build_object('ref', old.ref, 'status', old.status, 'constituency_id', old.constituency_id, 'reporter_id', old.reporter_id), null);
    return old;
  end if;
  o := to_jsonb(old); n := to_jsonb(new);
  for k in select key from jsonb_each(n) where o -> key is distinct from n -> key loop
    if k = any (skip) then
      if k not in ('updated_at', 'search_key') then content := content || k; end if;
    else
      b := b || jsonb_build_object(k, o -> k); a := a || jsonb_build_object(k, n -> k);
    end if;
  end loop;
  if b = '{}' and cardinality(content) = 0 then return new; end if;
  act := case when new.status is distinct from old.status then 'issue.status_change'
              when new.assigned_to is distinct from old.assigned_to then 'issue.assign' else 'issue.update' end;
  perform audit_write(act, 'issue', new.id::text, b, a || jsonb_build_object('ref', new.ref),
    case when cardinality(content) > 0 then jsonb_build_object('content_columns_changed', to_jsonb(content)) else '{}' end);
  return new;
end $$;
