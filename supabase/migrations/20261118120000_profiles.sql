-- Migration 1: profiles
-- One row per user, linked to Supabase's built-in auth.users table.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 100),
  email text,
  username text unique check (username ~ '^[a-z0-9_]{3,30}$'),
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 64),
  created_at timestamptz not null default now()
);

comment on table public.profiles is 'One row per user. Created automatically when a user is created.';
comment on column public.profiles.email is 'Copy of auth.users.email for exact-match lookup. Kept in sync by a trigger; users cannot edit it.';

-- Row-level security: every query is filtered by these policies.
alter table public.profiles enable row level security;

-- A signed-in user can read only their own row.
create policy "profiles: select own row"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

-- A signed-in user can update only their own row.
create policy "profiles: update own row"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- No insert or delete policies: rows are created by the trigger below and removed
-- automatically when the auth user is deleted (on delete cascade).

-- Table privileges. Signed-out visitors (anon) get nothing. Signed-in users can read
-- their row and update only these three columns; email and id cannot be changed by them.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, username, timezone) on public.profiles to authenticated;

-- Create a profile row whenever a new auth user is created.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'name', '')), '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.email equal to the auth email if the user changes it.
create function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- These trigger functions must not be callable through the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_user_email_change() from public, anon, authenticated;

-- Backfill: give users that already exist (the owner) a profile row.
insert into public.profiles (id, email)
select id, email from auth.users
on conflict (id) do nothing;
