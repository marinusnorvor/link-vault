-- Migration 7: profile_entries (Milestone 8)
-- Reusable text the user copies when applying (bio, essay answers). Owner-only.

create table public.profile_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 200),
  body text not null check (char_length(body) between 1 and 20000),
  category text check (char_length(category) between 1 and 50),
  created_at timestamptz not null default now()
);

create index profile_entries_owner_idx on public.profile_entries (owner_id, created_at desc);

alter table public.profile_entries enable row level security;

create policy "profile_entries: select own" on public.profile_entries for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "profile_entries: insert own" on public.profile_entries for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "profile_entries: update own" on public.profile_entries for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "profile_entries: delete own" on public.profile_entries for delete to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on public.profile_entries from anon, authenticated;
grant select, delete on public.profile_entries to authenticated;
grant insert (owner_id, label, body, category) on public.profile_entries to authenticated;
grant update (label, body, category) on public.profile_entries to authenticated;
