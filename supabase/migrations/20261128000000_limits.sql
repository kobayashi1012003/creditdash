-- Security audit, batch 2 (28 November 2026): SEC-02, SEC-10, SEC-11.
--
-- Run once in the SQL Editor of the CreditDash project
-- (wueonwuupzupptfngxou: check the ref in the dashboard URL), then
-- `npm run test:rls`.
--
-- 1. Shapes. Ids and period keys must look like the ones the app writes.
--    NOT VALID: rows already stored are left alone (none are known to be
--    wrong); every new or changed row is checked.
-- 2. Per-user row caps, far above real use, so one account cannot fill the
--    free plan's 500 MB with junk sent straight to the API.
-- 3. The free card limit no longer runs for a row that names another user
--    (SEC-10): it used to lock that user's profile and reveal their plan
--    before Row Level Security refused the row.
-- 4. New tables and functions are closed to signed-in users by default too
--    (SEC-11), as they already were to signed-out visitors. A migration
--    that adds a table must now grant `authenticated` what it needs, as the
--    notes migration already does.

-- --- 1. Shapes ---------------------------------------------------------------

-- Catalog ids: lowercase letters, digits and hyphens (data/cards.seed.ts,
-- data/programs.ts). Period keys: lib/credits/reset.ts, windowKey.
alter table public.user_cards
  add constraint user_cards_card_id_shape
    check (card_id ~ '^[a-z0-9][a-z0-9-]{0,63}$') not valid;

alter table public.credit_usage
  add constraint credit_usage_credit_id_shape
    check (credit_id ~ '^[a-z0-9][a-z0-9-]{0,63}$') not valid,
  add constraint credit_usage_period_key_shape
    check (period_key ~ '^([0-9]{4}(-(H[12]|Q[1-4]|0[1-9]|1[0-2]))?|a[0-9]{4}-(0[1-9]|1[0-2])(:(H[12]|Q[1-4]|M(0[1-9]|1[0-2])))?)$') not valid,
  add constraint credit_usage_amount_cap
    check (amount_used <= 10000) not valid;

alter table public.point_balances
  add constraint point_balances_program_shape
    check (program ~ '^[a-z0-9][a-z0-9-]{0,31}$') not valid,
  add constraint point_balances_balance_cap
    check (balance <= 10000000000) not valid;

alter table public.valuations
  add constraint valuations_program_shape
    check (program ~ '^[a-z0-9][a-z0-9-]{0,31}$') not valid;

alter table public.notes
  add constraint notes_key_shape
    check (note_key ~ '^(general|[a-z0-9][a-z0-9-]{0,63}:[a-z0-9][a-z0-9-]{0,63})$') not valid;

-- --- 2. Per-user row caps ----------------------------------------------------

-- One function for every table; the cap is the trigger's argument. Counts
-- only the signed-in user's own rows: a row naming anyone else is left for
-- Row Level Security to refuse, and the server and the SQL Editor (no
-- auth.uid()) are not capped. The advisory lock makes one user's inserts
-- take turns, so two at once cannot both slip under the cap. A multi-row
-- insert is counted row by row, so a bulk insert past the cap fails whole.
create or replace function public.enforce_row_cap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  cap integer := tg_argv[0]::integer;
  owned integer;
begin
  if new.user_id is distinct from (select auth.uid()) then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(tg_table_name || ':' || new.user_id::text, 0));
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name)
    into owned using new.user_id;
  if owned >= cap then
    raise exception 'This account has reached its limit of % rows in %.', cap, tg_table_name
      using errcode = 'P0001', hint = 'row_limit';
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_row_cap() from public, anon, authenticated;

-- A heavy Premium wallet today: 20 cards, about 1,500 usage rows a year.
create trigger cap_rows before insert on public.user_cards
  for each row execute function public.enforce_row_cap('100');
create trigger cap_rows before insert on public.credit_usage
  for each row execute function public.enforce_row_cap('20000');
create trigger cap_rows before insert on public.point_balances
  for each row execute function public.enforce_row_cap('100');
create trigger cap_rows before insert on public.valuations
  for each row execute function public.enforce_row_cap('100');
create trigger cap_rows before insert on public.notes
  for each row execute function public.enforce_row_cap('500');

-- --- 3. Free card limit acts on the caller's own rows only (SEC-10) -------

create or replace function public.enforce_card_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_plan text;
  owned integer;
begin
  -- A row for someone else is refused by Row Level Security after this;
  -- looking at that person's plan first would tell the caller what it is.
  if new.user_id is distinct from (select auth.uid()) then
    return new;
  end if;
  -- Locking the profile row serialises this user's inserts, so two cards
  -- added at the same moment cannot both see none and both pass.
  select plan into user_plan from public.profiles
    where user_id = new.user_id for update;
  if coalesce(user_plan, 'free') = 'free' then
    select count(*) into owned from public.user_cards where user_id = new.user_id;
    if owned >= 1 then
      raise exception 'The free plan holds 1 card.' using errcode = 'P0001', hint = 'card_limit';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_card_limit() from public, anon, authenticated;

-- --- 4. Closed by default for signed-in users too (SEC-11) ----------------

alter default privileges in schema public revoke all on tables from authenticated;
alter default privileges in schema public revoke all on sequences from authenticated;
alter default privileges in schema public revoke execute on functions from authenticated;

-- Again for tables made since the 2 November migration (notes).
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

-- For `npm run test:rls`: every public table without Row Level Security.
-- The server key only; the test fails unless this returns nothing.
create or replace function public.tables_without_rls()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select c.relname::text
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity;
$$;

revoke execute on function public.tables_without_rls() from public, anon, authenticated;
grant execute on function public.tables_without_rls() to service_role;
