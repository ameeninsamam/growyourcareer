-- Phase 4: candidate profiles, private CV storage and an audit log.
--
-- HOW TO RUN: Supabase dashboard -> SQL Editor -> New query -> paste this whole
-- file -> Run. It is safe to run more than once.
--
-- Security model (Row Level Security):
--   * Each signed-in user can only read and change their OWN profile, CVs and
--     audit entries. Nobody else (not even other signed-in users) can see them.
--   * CV files live in a PRIVATE storage bucket, inside a folder named after the
--     user's id. Storage rules only allow a user into their own folder.
--   * Deleting a user account deletes all of their rows automatically (cascade).

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  user_id             uuid primary key references auth.users (id) on delete cascade,
  full_name           text check (char_length(full_name) <= 200),
  headline            text check (char_length(headline) <= 200),
  location_country    text check (location_country ~ '^[A-Z]{2}$'),
  location_city       text check (char_length(location_city) <= 100),
  years_experience    numeric(4, 1) check (years_experience >= 0 and years_experience <= 70),
  summary             text check (char_length(summary) <= 5000),
  skills              text[] not null default '{}' check (cardinality(skills) <= 200),
  target_titles       text[] not null default '{}' check (cardinality(target_titles) <= 20),
  preferred_countries text[] not null default '{}' check (cardinality(preferred_countries) <= 30),
  remote_preference   text not null default 'any' check (remote_preference in ('any', 'remote', 'hybrid', 'onsite')),
  education           text[] not null default '{}' check (cardinality(education) <= 30),
  certifications      text[] not null default '{}' check (cardinality(certifications) <= 50),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users manage their own profile" on public.profiles;
create policy "Users manage their own profile" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.profiles from anon;
grant select, insert, update, delete on public.profiles to authenticated;
grant all on public.profiles to service_role;

-- ------------------------------------------------------------ cv_documents
create table if not exists public.cv_documents (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  storage_path   text not null unique,
  file_name      text not null check (char_length(file_name) <= 255),
  mime_type      text not null check (mime_type in (
                   'application/pdf',
                   'application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
  size_bytes     integer not null check (size_bytes > 0 and size_bytes <= 5242880),
  extracted_text text check (char_length(extracted_text) <= 200000),
  created_at     timestamptz not null default now(),
  -- The file must sit inside the owner's own folder.
  check (storage_path like user_id::text || '/%')
);

create index if not exists cv_documents_user_idx on public.cv_documents (user_id, created_at desc);

alter table public.cv_documents enable row level security;

drop policy if exists "Users manage their own CVs" on public.cv_documents;
create policy "Users manage their own CVs" on public.cv_documents
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.cv_documents from anon;
grant select, insert, delete on public.cv_documents to authenticated;
grant all on public.cv_documents to service_role;

-- ---------------------------------------------------------------- audit_log
-- Records important actions (CV uploaded, profile saved, data exported...).
-- Users can read their own entries; entries can only be written through
-- log_event(), so nobody can edit or fake history.
create table if not exists public.audit_log (
  id         bigint generated always as identity primary key,
  user_id    uuid references auth.users (id) on delete cascade,
  action     text not null check (char_length(action) <= 64),
  details    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_log_user_idx on public.audit_log (user_id, created_at desc);

alter table public.audit_log enable row level security;

drop policy if exists "Users read their own audit log" on public.audit_log;
create policy "Users read their own audit log" on public.audit_log
  for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;
grant all on public.audit_log to service_role;

create or replace function public.log_event(p_action text, p_details jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  insert into public.audit_log (user_id, action, details)
  values (auth.uid(), left(p_action, 64), coalesce(p_details, '{}'::jsonb));
end;
$$;

revoke all on function public.log_event(text, jsonb) from public, anon;
grant execute on function public.log_event(text, jsonb) to authenticated;

-- ------------------------------------------------------ private CV storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cvs', 'cvs', false, 5242880, array[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users read their own CV files" on storage.objects;
create policy "Users read their own CV files" on storage.objects
  for select to authenticated
  using (bucket_id = 'cvs' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users upload into their own CV folder" on storage.objects;
create policy "Users upload into their own CV folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'cvs' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users delete their own CV files" on storage.objects;
create policy "Users delete their own CV files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'cvs' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Tell the Supabase API about the new tables straight away.
notify pgrst, 'reload schema';
