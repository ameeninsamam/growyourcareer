-- Workspace: saved jobs, application tracker, resume versions, saved searches,
-- settings, and a few extra profile preferences used by the matching engine.
--
-- HOW TO RUN: Supabase dashboard -> SQL Editor -> New query -> paste this whole
-- file -> Run. Safe to run more than once. Run 0002_profiles.sql first.
--
-- Security: every table is private to its owner (Row Level Security), and is
-- deleted automatically when the account is deleted.

-- ------------------------------------------------- extra profile preferences
alter table public.profiles add column if not exists industries text[] not null default '{}';
alter table public.profiles add column if not exists seniority text;
alter table public.profiles add column if not exists salary_expectation numeric(12, 2);
alter table public.profiles add column if not exists salary_currency text;
alter table public.profiles add column if not exists salary_period text not null default 'month';

do $$ begin
  alter table public.profiles add constraint profiles_industries_len check (cardinality(industries) <= 10);
  alter table public.profiles add constraint profiles_seniority_ok check (seniority in ('entry','mid','senior','manager','director','executive'));
  alter table public.profiles add constraint profiles_salary_ok check (salary_expectation > 0 and salary_expectation < 100000000);
  alter table public.profiles add constraint profiles_currency_ok check (salary_currency ~ '^[A-Z]{3}$');
  alter table public.profiles add constraint profiles_period_ok check (salary_period in ('year','month'));
exception when duplicate_object then null; end $$;

-- A helper so each table below gets the same "owner only" rule.
create or replace function pg_temp.owner_only(tbl text) returns void language plpgsql as $$
begin
  execute format('alter table public.%I enable row level security', tbl);
  execute format('drop policy if exists "Owner only" on public.%I', tbl);
  execute format('create policy "Owner only" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', tbl);
  execute format('revoke all on public.%I from anon', tbl);
  execute format('grant select, insert, update, delete on public.%I to authenticated', tbl);
  execute format('grant all on public.%I to service_role', tbl);
end $$;

-- ----------------------------------------------- saved / not-relevant jobs
create table if not exists public.job_marks (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  job_id       text not null check (char_length(job_id) <= 300),
  mark         text not null check (mark in ('saved', 'hidden')),
  job_snapshot jsonb not null default '{}'::jsonb check (pg_column_size(job_snapshot) < 20000),
  created_at   timestamptz not null default now(),
  primary key (user_id, job_id)
);
select pg_temp.owner_only('job_marks');

-- ------------------------------------------------------- application tracker
create table if not exists public.applications (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  job_id         text not null check (char_length(job_id) <= 300),
  job_snapshot   jsonb not null default '{}'::jsonb check (pg_column_size(job_snapshot) < 60000),
  stage          text not null default 'interested' check (stage in
                   ('interested','shortlisted','cv_tailored','ready','applied','assessment','interview','offer','rejected')),
  applied_on     date,
  contact_name   text check (char_length(contact_name) <= 200),
  contact_email  text check (char_length(contact_email) <= 254),
  follow_up_on   date,
  notes          text check (char_length(notes) <= 20000),
  resume_version_id uuid,
  cover_letter   text check (char_length(cover_letter) <= 20000),
  history        jsonb not null default '[]'::jsonb check (jsonb_typeof(history) = 'array' and pg_column_size(history) < 20000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, job_id)
);
create index if not exists applications_user_idx on public.applications (user_id, updated_at desc);
select pg_temp.owner_only('applications');

-- --------------------------------------------------------- resume versions
create table if not exists public.resume_versions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  job_id       text check (char_length(job_id) <= 300),
  job_snapshot jsonb not null default '{}'::jsonb check (pg_column_size(job_snapshot) < 60000),
  title        text not null check (char_length(title) <= 200),
  base_text    text not null check (char_length(base_text) <= 200000),
  changes      jsonb not null default '[]'::jsonb check (jsonb_typeof(changes) = 'array' and pg_column_size(changes) < 200000),
  status       text not null default 'draft' check (status in ('draft', 'approved')),
  cover_letter text not null default '' check (char_length(cover_letter) <= 20000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
-- (for databases where an earlier draft of this file was run)
alter table public.resume_versions add column if not exists cover_letter text not null default '' check (char_length(cover_letter) <= 20000);
create index if not exists resume_versions_user_idx on public.resume_versions (user_id, updated_at desc);
select pg_temp.owner_only('resume_versions');

-- ---------------------------------------------------------- saved searches
create table if not exists public.search_profiles (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  filters    jsonb not null default '{}'::jsonb check (pg_column_size(filters) < 4000),
  created_at timestamptz not null default now()
);
select pg_temp.owner_only('search_profiles');

-- ---------------------------------------------------------------- settings
create table if not exists public.user_settings (
  user_id       uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  automation    jsonb not null default '{}'::jsonb check (pg_column_size(automation) < 4000),
  notifications jsonb not null default '{}'::jsonb check (pg_column_size(notifications) < 4000),
  last_seen_at  timestamptz,
  updated_at    timestamptz not null default now()
);
select pg_temp.owner_only('user_settings');

notify pgrst, 'reload schema';
