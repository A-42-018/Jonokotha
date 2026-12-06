-- WP 5: two read-only helpers for the report screens. No table is created, so no new row level security is needed.
--   * report_reply_target(constituency key, category slug): the office's configured acknowledgement and update targets in hours
--     (the same sla_policies the office timers use, most specific policy wins). Returns NO ROW when no active policy exists, so the
--     citizen is told plainly that no target exists. A target is a goal the office set, never a promise; the screens say so.
--   * report_nearby_similar(lat, lng, category, limit): open PUBLIC reports of the same category close to a point, for "me too".
--     Private reports (public_visibility = false) never appear. The exact coordinates of a report are never read: the match uses the
--     approximate public point (a grid-cell centre), and the answer carries no coordinates at all, only the title, the area name,
--     the category, the public "me too" count and the filing date.
-- Safe to run twice. NOT applied to the live database: apply in order after review.

create or replace function public.report_reply_target(p_constituency text, p_category text)
returns table (ack_target_hours integer, update_target_hours integer)
language sql stable security definer set search_path = public as $$
  select p.ack_target_hours, p.update_target_hours
  from (select (sla_policy_for(
          (select c.id from constituencies c where c.key = p_constituency limit 1),
          (select k.id from issue_categories k where k.slug = p_category limit 1))).*) p
  where p.id is not null
$$;
revoke all on function public.report_reply_target(text, text) from public;
grant execute on function public.report_reply_target(text, text) to anon, authenticated;

create or replace function public.report_nearby_similar(p_lat double precision, p_lng double precision, p_category text, p_limit integer default 3)
returns table (ref text, title text, area text, category text, affected_count integer, filed_on date)
language sql stable security definer set search_path = public as $$
  select i.ref, i.title, i.area, i.category,
         (select count(*)::int from issue_affected a where a.issue_id = i.id),
         (i.created_at at time zone 'Asia/Dhaka')::date
  from issues i
  where i.public_visibility
    and valid_bd_point(p_lat, p_lng)
    and i.public_lat is not null and i.public_lng is not null
    and i.category = p_category
    and i.status::text not in ('resolved', 'closed', 'rejected', 'duplicate', 'out_of_jurisdiction')
    and i.public_lat between p_lat - 1.0 / 111.0 and p_lat + 1.0 / 111.0
    and 2 * 6371 * asin(sqrt(power(sin(radians(i.public_lat - p_lat) / 2), 2)
        + cos(radians(p_lat)) * cos(radians(i.public_lat)) * power(sin(radians(i.public_lng - p_lng) / 2), 2))) <= 1.0
  order by i.created_at desc
  limit least(greatest(coalesce(p_limit, 3), 1), 5)
$$;
revoke all on function public.report_nearby_similar(double precision, double precision, text, integer) from public;
grant execute on function public.report_nearby_similar(double precision, double precision, text, integer) to anon, authenticated;
