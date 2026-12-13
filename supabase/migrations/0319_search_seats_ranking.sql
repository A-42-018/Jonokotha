-- Area search: put the seats whose own name (or seat number) matches first, then old spellings, district and town, and the division name last.
-- Before, "ঢাকা" or "Dhaka" also matched the Dhaka DIVISION, the rows were ordered by seat number and cut at 20, so no Dhaka seat was ever shown.
-- Same arguments, columns, filters and grants as 0026; only the order changes. Safe to run twice.
create or replace function search_constituencies(p_q text)
returns table (key text, name_bn text, name_en text, district text, upazila_or_city text, is_demo boolean, seat_no integer, seat_status text, district_bn text, division text)
language sql stable security definer set search_path = public as $$
  with q as (select search_fold(btrim(p_q)) as s)
  select c.key, c.name_bn, c.name_en, c.district, c.upazila_or_city, c.is_demo, c.seat_no, c.seat_status, c.district_bn, c.division
  from constituencies c, q
  where c.is_active and char_length(btrim(p_q)) between 1 and 80 and (char_length(btrim(p_q)) >= 2 or q.s ~ '^[0-9]$')
    and (search_fold(c.name_bn) like '%' || q.s || '%' or search_fold(c.name_en) like '%' || q.s || '%' or c.seat_no::text = q.s
         or search_fold(array_to_string(c.aliases, ' ')) like '%' || q.s || '%'
         or search_fold(c.district) like '%' || q.s || '%' or search_fold(c.district_bn) like '%' || q.s || '%'
         or search_fold(c.upazila_or_city) like '%' || q.s || '%' or search_fold(c.ward_or_union) like '%' || q.s || '%'
         or search_fold(c.division) like '%' || q.s || '%' or search_fold(c.division_bn) like '%' || q.s || '%')
  order by (c.seat_no::text = q.s) desc nulls last,
           case
             when search_fold(c.name_bn) like '%' || q.s || '%' or search_fold(c.name_en) like '%' || q.s || '%' then 0
             when search_fold(array_to_string(c.aliases, ' ')) like '%' || q.s || '%'
               or search_fold(c.district) like '%' || q.s || '%' or search_fold(c.district_bn) like '%' || q.s || '%'
               or search_fold(c.upazila_or_city) like '%' || q.s || '%' or search_fold(c.ward_or_union) like '%' || q.s || '%' then 1
             else 2
           end,
           c.is_demo, c.seat_no nulls last, c.name_en limit 20 $$;
revoke all on function search_constituencies(text) from public;
grant execute on function search_constituencies(text) to anon, authenticated;
