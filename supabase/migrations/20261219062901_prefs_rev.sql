-- 20261219062901_prefs_rev.sql
-- QA-20 / P2-01: counts changes to a card's credit_prefs, so a tab or
-- device holding an old copy can be refused instead of overwriting newer
-- settings (lib/data/remote.ts setPrefs sends the number it last saw; the
-- update matches no row when it has moved on, and the app re-reads that
-- card and applies its change again).
--
-- Additive. Old code keeps working: it ignores the column, and the trigger
-- still bumps it. Run this BEFORE deploying the code that reads prefs_rev;
-- until then the new code falls back to a plain update.
--
-- `authenticated` already has table-level SELECT and UPDATE on user_cards,
-- so the column needs no grant. The trigger sets the number itself, so a
-- client cannot choose it. Not SECURITY DEFINER.
--
-- Run once, by hand, in the SQL Editor of project wueonwuupzupptfngxou
-- (check the ref in the dashboard URL first), after a backup. Then run
-- `npm run test:rls`.

alter table public.user_cards
  add column prefs_rev integer not null default 0;

create function public.bump_prefs_rev()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.credit_prefs is distinct from old.credit_prefs then
    new.prefs_rev := old.prefs_rev + 1;
  else
    new.prefs_rev := old.prefs_rev;
  end if;
  return new;
end;
$$;

create trigger user_cards_bump_prefs_rev
  before update on public.user_cards
  for each row execute function public.bump_prefs_rev();

-- Rollback (deploy the old code first):
-- drop trigger user_cards_bump_prefs_rev on public.user_cards;
-- drop function public.bump_prefs_rev();
-- alter table public.user_cards drop column prefs_rev;
