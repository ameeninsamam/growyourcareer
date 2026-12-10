-- =====================================================================
-- Phase 3: job storage
-- Paste this whole file into Supabase > SQL Editor > New query, then Run.
-- It is safe to run more than once.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Jobs collected from all sources
-- ---------------------------------------------------------------------
create table if not exists public.jobs (
  id                      text primary key,             -- "<source>:<source job id>"
  source_id               text not null,
  source_name             text not null,
  source_job_id           text not null,
  title                   text not null,
  company                 text not null,
  country_code            text check (country_code ~ '^[A-Z]{2}$'),
  city                    text,
  region                  text,
  remote_type             text not null check (remote_type in ('onsite','hybrid','remote','unspecified')),
  employment_type         text not null check (employment_type in ('full_time','part_time','contract','temporary','internship','unspecified')),
  seniority               text not null check (seniority in ('entry','mid','senior','manager','director','executive','unspecified')),
  industry                text not null,
  description             text not null default '',
  description_is_excerpt  boolean not null default false,
  skills                  text[] not null default '{}',
  salary                  jsonb,                        -- {min,max,currency,period,isPublishedByEmployer}
  posted_at               timestamptz not null,
  expires_at              timestamptz,
  apply_url               text not null check (apply_url ~* '^https?://'),
  first_seen_at           timestamptz not null default now(),
  last_seen_at            timestamptz not null default now()
);

create index if not exists jobs_posted_at_idx   on public.jobs (posted_at desc);
create index if not exists jobs_last_seen_idx   on public.jobs (last_seen_at);
create index if not exists jobs_expires_at_idx  on public.jobs (expires_at);
create index if not exists jobs_source_idx      on public.jobs (source_id);

-- ---------------------------------------------------------------------
-- 2. Import log (audit trail of every fetch from every source)
-- ---------------------------------------------------------------------
create table if not exists public.job_import_runs (
  id              bigint generated always as identity primary key,
  source_id       text not null,
  started_at      timestamptz not null default now(),
  finished_at     timestamptz,
  status          text not null check (status in ('running','success','failed')),
  jobs_received   integer,
  error           text
);
create index if not exists job_import_runs_source_idx on public.job_import_runs (source_id, started_at desc);

-- ---------------------------------------------------------------------
-- 3. Row Level Security
--    The public may READ open jobs. Nobody may write through the public API.
--    Only our server, using the secret key, can write (it bypasses RLS).
-- ---------------------------------------------------------------------
alter table public.jobs            enable row level security;
alter table public.job_import_runs enable row level security;

drop policy if exists "Anyone can read open jobs" on public.jobs;
create policy "Anyone can read open jobs"
  on public.jobs for select
  to anon, authenticated
  using (expires_at is null or expires_at > now());

-- Table permissions (RLS above further limits which rows the public can see).
grant select on public.jobs to anon, authenticated;
revoke insert, update, delete on public.jobs from anon, authenticated;
grant all on public.jobs, public.job_import_runs to service_role;

-- No policies on job_import_runs: it is private to the server.
revoke all on public.job_import_runs from anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. begin_job_import: decides whether a source is due for a refresh,
--    and records the start of the import. A lock makes sure two visitors
--    arriving at the same moment cannot start the same import twice.
--    Returns the new run id, or NULL when no import is needed yet.
-- ---------------------------------------------------------------------
create or replace function public.begin_job_import(
  p_source        text,
  p_min_interval  interval default '1 hour',      -- wait this long after a success
  p_retry_after   interval default '5 minutes',   -- wait this long after a failure
  p_stale_after   interval default '10 minutes'   -- a "running" import older than this is assumed dead
) returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  run_id bigint;
begin
  perform pg_advisory_xact_lock(hashtext('job_import:' || p_source));

  if exists (
    select 1 from public.job_import_runs r
    where r.source_id = p_source
      and (
        (r.status = 'success' and r.started_at > now() - p_min_interval) or
        (r.status = 'failed'  and r.started_at > now() - p_retry_after) or
        (r.status = 'running' and r.started_at > now() - p_stale_after)
      )
  ) then
    return null;
  end if;

  insert into public.job_import_runs (source_id, status)
  values (p_source, 'running')
  returning id into run_id;
  return run_id;
end;
$$;

revoke execute on function public.begin_job_import(text, interval, interval, interval) from public, anon, authenticated;
grant execute on function public.begin_job_import(text, interval, interval, interval) to service_role;

-- ---------------------------------------------------------------------
-- 5. Housekeeping: remove long-expired jobs and stale import logs.
--    Jobs without a closing date are kept for 45 days after we last saw them.
-- ---------------------------------------------------------------------
create or replace function public.cleanup_old_jobs() returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  removed integer;
begin
  delete from public.jobs
  where (expires_at is not null and expires_at < now() - interval '30 days')
     or last_seen_at < now() - interval '45 days';
  get diagnostics removed = row_count;

  delete from public.job_import_runs where started_at < now() - interval '90 days';
  return removed;
end;
$$;

revoke execute on function public.cleanup_old_jobs() from public, anon, authenticated;
grant execute on function public.cleanup_old_jobs() to service_role;

-- ---------------------------------------------------------------------
-- 6. Tell the Data API about the new tables and functions straight away.
-- ---------------------------------------------------------------------
notify pgrst, 'reload schema';
