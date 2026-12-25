-- Evenly schema for a self-hosted Supabase.
-- Run once in Studio (SQL Editor) after the stack is up. Safe to re-run.
--
-- Matches the columns of the Supabase Cloud project as of Dec 2026.
-- migrate-from-cloud.mjs checks the new tables have every column the old rows
-- have before copying, so a mismatch is reported rather than silently lost.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tables

create table if not exists public.tabs (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique,
  title      text not null,
  currency   text not null default 'PHP',
  created_at timestamptz not null default now()
);

create table if not exists public.tab_members (
  id             uuid primary key default gen_random_uuid(),
  tab_id         uuid not null references public.tabs (id) on delete cascade,
  name           text not null,
  payment_method text,
  account_number text,
  qr_image_url   text,
  created_at     timestamptz not null default now()
);

create table if not exists public.expenses (
  id              uuid primary key default gen_random_uuid(),
  tab_id          uuid not null references public.tabs (id) on delete cascade,
  payer_member_id uuid not null references public.tab_members (id) on delete cascade,
  title           text,
  amount          numeric(12, 2) not null,
  is_income       boolean not null default false,
  created_at      timestamptz not null default now()
);

create table if not exists public.expense_splits (
  id          uuid primary key default gen_random_uuid(),
  expense_id  uuid not null references public.expenses (id) on delete cascade,
  member_id   uuid not null references public.tab_members (id) on delete cascade,
  amount_owed numeric(12, 2) not null,
  created_at  timestamptz not null default now()
);

create table if not exists public.payments (
  id          uuid primary key default gen_random_uuid(),
  tab_id      uuid not null references public.tabs (id) on delete cascade,
  payer_id    uuid not null references public.tab_members (id) on delete cascade,
  receiver_id uuid not null references public.tab_members (id) on delete cascade,
  amount      numeric(12, 2) not null,
  created_at  timestamptz not null default now()
);

-- Columns added after the first version of this file (no-ops on a fresh install).
alter table public.tabs     add column if not exists currency  text    not null default 'PHP';
alter table public.expenses add column if not exists is_income boolean not null default false;
alter table public.tabs     add column if not exists fund_holder_id uuid references public.tab_members (id) on delete set null;
alter table public.payments add column if not exists kind text check (kind is null or kind in ('settlement', 'contribution'));

create index if not exists tab_members_tab_id_idx       on public.tab_members (tab_id);
create index if not exists expenses_tab_id_idx          on public.expenses (tab_id);
create index if not exists expense_splits_expense_id_idx on public.expense_splits (expense_id);
create index if not exists payments_tab_id_idx          on public.payments (tab_id);

-- ---------------------------------------------------------------- access
-- Evenly has no accounts: anyone with a tab link can read and edit it, using
-- the public anon key. These policies say exactly that, as the cloud app did.

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete
  on public.tabs, public.tab_members, public.expenses, public.expense_splits, public.payments
  to anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['tabs', 'tab_members', 'expenses', 'expense_splits', 'payments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "public access" on public.%I', t);
    execute format(
      'create policy "public access" on public.%I for all to anon, authenticated using (true) with check (true)',
      t
    );
  end loop;
end $$;

-- ---------------------------------------------------------------- realtime
-- The tab page listens for changes to these tables.

do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['tabs', 'expenses', 'tab_members', 'payments'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------- storage
-- Public bucket for uploaded payment QR codes: anyone with the app can view,
-- upload, replace (uploads use upsert) and delete them (old QR cleanup).

insert into storage.buckets (id, name, public)
values ('qr-codes', 'qr-codes', true)
on conflict (id) do update set public = true;

drop policy if exists "qr-codes public upload" on storage.objects;
create policy "qr-codes public upload" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'qr-codes');

drop policy if exists "qr-codes public read" on storage.objects;
create policy "qr-codes public read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'qr-codes');

drop policy if exists "qr-codes public update" on storage.objects;
create policy "qr-codes public update" on storage.objects
  for update to anon, authenticated
  using (bucket_id = 'qr-codes')
  with check (bucket_id = 'qr-codes');

drop policy if exists "qr-codes public delete" on storage.objects;
create policy "qr-codes public delete" on storage.objects
  for delete to anon, authenticated
  using (bucket_id = 'qr-codes');
