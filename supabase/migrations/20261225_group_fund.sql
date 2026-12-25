-- Group fund: remember who holds the fund, and tell contributions apart from
-- debt settlements. Run once in the Supabase SQL Editor. Safe to re-run.

alter table public.tabs
  add column if not exists fund_holder_id uuid references public.tab_members (id) on delete set null;

alter table public.payments
  add column if not exists kind text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'payments_kind_check') then
    alter table public.payments
      add constraint payments_kind_check check (kind is null or kind in ('settlement', 'contribution'));
  end if;
end $$;

-- Existing payments keep kind = null ("recorded before payment types existed").
-- The app counts those as contributions only when they went to the fund holder,
-- which is how the old version counted them.

notify pgrst, 'reload schema';
