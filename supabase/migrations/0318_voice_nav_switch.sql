-- Switch for the voice navigation button that sits on every page (open a page, go back, scroll; it changes nothing). Added switched OFF.
-- The page also needs NEXT_PUBLIC_FLAG_VOICE_NAV=1 on the host, and the button stays hidden while this row is missing or off. Safe to run twice.
-- Not applied to a live database: the team applies it after review.
insert into feature_flags (key, enabled, data_status, description) values
  ('voice_nav', false, 'planned', 'The microphone button on every page: speak or type where to go')
on conflict (key) do nothing;
