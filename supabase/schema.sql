-- ============================================================================
-- Smart Business Analytics Platform — Supabase Backend Schema & Strict RLS
-- ============================================================================
-- Run this idempotent script in your Supabase Dashboard -> SQL Editor.
-- Every user-owned table uses strict Row Level Security (RLS) restricted to
-- authenticated users only, with separate SELECT, INSERT, UPDATE, and DELETE
-- policies enforcing (select auth.uid()) = user_id (or id on profiles).

-- 1. Helper trigger function for automatic updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. User Profiles Table
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  created_at timestamptz not null default now(),
  last_sign_in_at timestamptz,
  updated_at timestamptz not null default now()
);

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 3. Automatic profile creation whenever a new user signs up in auth.users
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, created_at, updated_at)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    now(),
    now()
  )
  on conflict (id) do update
  set
    email = excluded.email,
    full_name = case
      when excluded.full_name <> '' then excluded.full_name
      else public.profiles.full_name
    end,
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4. Login & Sign-Up Activity Table
create table if not exists public.login_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  event_type text not null check (event_type in ('sign_up', 'sign_in', 'session_resume')),
  created_at timestamptz not null default now()
);

create index if not exists idx_login_events_user_created
  on public.login_events (user_id, created_at desc);

alter table public.login_events enable row level security;

drop policy if exists "Users can view their own login events" on public.login_events;
create policy "Users can view their own login events"
  on public.login_events for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own login events" on public.login_events;
create policy "Users can insert their own login events"
  on public.login_events for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- 5. Business Analysis Reports Table (strict per-user ownership)
create table if not exists public.business_reports (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  is_demo boolean not null default false,
  currency text not null default 'INR',
  date_preset text not null default '30d',
  custom_start text,
  custom_end text,
  sales_file_name text,
  expenses_file_name text,
  sales_valid_rows integer not null default 0,
  expenses_valid_rows integer not null default 0,
  sales_report_summary jsonb,
  expenses_report_summary jsonb,
  analytics jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Safety guarantee if migrating an older table that lacked user_id index/FK
create index if not exists idx_business_reports_user_created
  on public.business_reports (user_id, created_at desc);

drop trigger if exists set_business_reports_updated_at on public.business_reports;
create trigger set_business_reports_updated_at
  before update on public.business_reports
  for each row execute function public.set_updated_at();

alter table public.business_reports enable row level security;

drop policy if exists "Users can view their own business reports" on public.business_reports;
create policy "Users can view their own business reports"
  on public.business_reports for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own business reports" on public.business_reports;
create policy "Users can insert their own business reports"
  on public.business_reports for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own business reports" on public.business_reports;
create policy "Users can update their own business reports"
  on public.business_reports for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own business reports" on public.business_reports;
create policy "Users can delete their own business reports"
  on public.business_reports for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 6. User Workspaces Table (per-user Sales, Expenses, and Dashboard state)
create table if not exists public.user_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  currency text not null default 'INR',
  date_preset text not null default '30d',
  custom_start text,
  custom_end text,
  sales jsonb not null default '[]'::jsonb,
  expenses jsonb not null default '[]'::jsonb,
  sales_report jsonb,
  expenses_report jsonb,
  active_history_report_id text,
  updated_at timestamptz not null default now()
);

drop trigger if exists set_user_workspaces_updated_at on public.user_workspaces;
create trigger set_user_workspaces_updated_at
  before update on public.user_workspaces
  for each row execute function public.set_updated_at();

alter table public.user_workspaces enable row level security;

drop policy if exists "Users can view their own workspace" on public.user_workspaces;
create policy "Users can view their own workspace"
  on public.user_workspaces for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own workspace" on public.user_workspaces;
create policy "Users can insert their own workspace"
  on public.user_workspaces for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own workspace" on public.user_workspaces;
create policy "Users can update their own workspace"
  on public.user_workspaces for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own workspace" on public.user_workspaces;
create policy "Users can delete their own workspace"
  on public.user_workspaces for delete
  to authenticated
  using ((select auth.uid()) = user_id);
