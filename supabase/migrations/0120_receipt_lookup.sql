-- WP 2: public lookup for the receipt check page (/verify). Returns only what a receipt may show: the reference, the filing DATE (not the time),
-- and, for a public report only, the category, the area name and a coarse status. A private report returns the reference and date alone.
-- No reporter, no text, no location. "withdrawn" is true when the report has an event of type 'withdrawn' (written when a citizen withdraws it).
-- Safe to run twice. NOT applied to the live database: apply in order after review.
create or replace function public.receipt_lookup(p_ref text)
returns table (ref text, filed_on date, is_public boolean, category text, area text, status text, withdrawn boolean)
language sql stable security definer set search_path = public as $$
  select i.ref,
         (i.created_at at time zone 'Asia/Dhaka')::date,
         i.public_visibility,
         case when i.public_visibility then i.category end,
         case when i.public_visibility then i.area end,
         case when i.public_visibility then issue_to_legacy_status(i.status)::text end,
         exists (select 1 from issue_events e where e.issue_id = i.id and e.event_type = 'withdrawn')
  from issues i
  where i.ref = p_ref and p_ref ~ '^[A-Za-z0-9-]{3,40}$'
$$;
revoke all on function public.receipt_lookup(text) from public;
grant execute on function public.receipt_lookup(text) to anon, authenticated;
