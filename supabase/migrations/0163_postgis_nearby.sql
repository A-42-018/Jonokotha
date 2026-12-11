-- P5-18: a spatial index for "reports near me". Where PostGIS can be switched on, the search uses it; elsewhere this migration changes
-- nothing and the plain distance search from 0015 stays. Only the APPROXIMATE public point is indexed, never the exact one.
-- Safe to run twice. NOT applied to the live database, and the PostGIS branch has not been run against a database that has PostGIS:
-- try it on a branch or staging database first.
do $migration$
begin
  if not exists (select 1 from pg_available_extensions where name = 'postgis') then
    raise notice 'PostGIS is not available here: the nearby search is left as it is';
    return;
  end if;

  create schema if not exists extensions;
  create extension if not exists postgis with schema extensions;
  perform set_config('search_path', 'public, extensions', true);

  execute $sql$
    create index if not exists issues_public_geo_idx on issues
      using gist ((st_setsrid(st_makepoint(public_lng, public_lat), 4326)::geography))
      where public_visibility and public_lat is not null
  $sql$;

  execute $sql$
    create or replace function public_issue_refs_near(p_lat double precision, p_lng double precision, p_km double precision)
    returns table (ref text)
    language sql stable security definer set search_path = public, extensions as $body$
      select i.ref from issues i
      where i.public_visibility and i.public_lat is not null and valid_bd_point(p_lat, p_lng) and p_km between 0.1 and 50
        and st_dwithin(st_setsrid(st_makepoint(i.public_lng, i.public_lat), 4326)::geography,
                       st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography, p_km * 1000)
      order by i.created_at desc limit 1000
    $body$
  $sql$;
end $migration$;
