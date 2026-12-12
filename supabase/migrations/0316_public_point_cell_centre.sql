-- Fix: the public map point leaked the exact latitude. The longitude cell width was computed from the exact latitude
-- (cos(new.lat)), so the public longitude moved with the exact latitude inside one cell. The width is now computed from
-- the latitude of the cell centre, so every exact point in one cell gets the same public point.
create or replace function issues_location_before() returns trigger
language plpgsql set search_path = public as $$
declare m double precision; g double precision; gl double precision; clat double precision;
begin
  if new.lat is null or new.lng is null then
    new.lat := null; new.lng := null; new.public_lat := null; new.public_lng := null; return new;
  end if;
  m := greatest(100, coalesce((select (value #>> '{}')::double precision from app_settings where key = 'public_location_precision_m'), 300));
  g := m / 111320.0;
  clat := floor(new.lat / g) * g + g / 2;
  gl := g / greatest(0.2, cos(radians(clat)));
  new.public_lat := round(clat::numeric, 5);
  new.public_lng := round((floor(new.lng / gl) * gl + gl / 2)::numeric, 5);
  return new;
end $$;

-- Re-derive the public point of existing rows with the same rule. Only the public columns are set, so the
-- "before update of lat, lng" trigger does not fire and the exact point is not touched.
update issues i
   set public_lat = round(c.clat::numeric, 5),
       public_lng = round((floor(i.lng / c.gl) * c.gl + c.gl / 2)::numeric, 5)
  from (select id,
               floor(lat / g.g) * g.g + g.g / 2 as clat,
               g.g / greatest(0.2, cos(radians(floor(lat / g.g) * g.g + g.g / 2))) as gl
          from issues,
               (select (greatest(100, coalesce((select (value #>> '{}')::double precision from app_settings where key = 'public_location_precision_m'), 300)) / 111320.0) as g) g
         where lat is not null and lng is not null) c
 where i.id = c.id and i.lat is not null and i.lng is not null;
