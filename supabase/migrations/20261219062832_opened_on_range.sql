-- 20261219062832_opened_on_range.sql
-- QA-21 / P2-04: a card cannot be opened in the future or before 1950.
-- The app refuses these dates too (lib/opened-date.ts); this is the
-- database's own guarantee. One day of slack because the server's date is
-- UTC and a user can be up to a day ahead.
--
-- NOT VALID: checked on new writes only, so no stored row is touched.
-- The Phase 2 review found no row outside the range. To confirm first:
--   select count(*) from public.user_cards
--   where opened_on < date '1950-01-01' or opened_on > current_date + 1;
--
-- Run once, by hand, in the SQL Editor of project wueonwuupzupptfngxou
-- (check the ref in the dashboard URL first), after a backup. Then run
-- `npm run test:rls`.

alter table public.user_cards
  add constraint user_cards_opened_on_range
  check (opened_on >= date '1950-01-01' and opened_on <= current_date + 1) not valid;

-- Rollback:
-- alter table public.user_cards drop constraint user_cards_opened_on_range;
