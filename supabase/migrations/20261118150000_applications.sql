-- Migration 4: applications and checklist_entries (Milestone 4)
-- An application tracks applying for one saved opportunity item. Owner-only, like everything else.

create type public.application_status as enum ('preparing', 'applied', 'interview', 'offer', 'rejected');

------------------------------------------------------------------------------------------
-- applications
------------------------------------------------------------------------------------------
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null unique references public.items (id) on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  status public.application_status not null default 'preparing',
  deadline timestamptz,
  applied_on date,
  notes text check (char_length(notes) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index applications_owner_idx on public.applications (owner_id);

create trigger applications_set_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

alter table public.applications enable row level security;

create policy "applications: select own" on public.applications for select to authenticated
  using ((select auth.uid()) = owner_id);

-- The item must belong to the same user (foreign keys alone would accept anyone's item id).
create policy "applications: insert own" on public.applications for insert to authenticated
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.items i where i.id = item_id and i.owner_id = (select auth.uid()))
  );

create policy "applications: update own" on public.applications for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "applications: delete own" on public.applications for delete to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on public.applications from anon, authenticated;
grant select, delete on public.applications to authenticated;
grant insert (owner_id, item_id, status, deadline, applied_on, notes) on public.applications to authenticated;
grant update (status, deadline, applied_on, notes) on public.applications to authenticated;

------------------------------------------------------------------------------------------
-- checklist_entries
------------------------------------------------------------------------------------------
create table public.checklist_entries (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 300),
  done boolean not null default false,
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now()
);

create index checklist_entries_application_idx on public.checklist_entries (application_id, position);

alter table public.checklist_entries enable row level security;

create policy "checklist_entries: select own" on public.checklist_entries for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy "checklist_entries: insert own" on public.checklist_entries for insert to authenticated
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.applications a where a.id = application_id and a.owner_id = (select auth.uid()))
  );

create policy "checklist_entries: update own" on public.checklist_entries for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "checklist_entries: delete own" on public.checklist_entries for delete to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on public.checklist_entries from anon, authenticated;
grant select, delete on public.checklist_entries to authenticated;
grant insert (owner_id, application_id, label, done, position) on public.checklist_entries to authenticated;
grant update (label, done, position) on public.checklist_entries to authenticated;

-- Checklist changes count as an update of the application ("Last updated" in the table).
-- Security definer because users have no update privilege on applications.updated_at; it only
-- touches the parent application of the row that changed.
create function public.touch_application_from_checklist()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.applications
    set updated_at = now()
    where id = coalesce(new.application_id, old.application_id);
  return null;
end;
$$;
revoke execute on function public.touch_application_from_checklist() from public, anon, authenticated;

create trigger checklist_entries_touch_application
  after insert or update or delete on public.checklist_entries
  for each row execute function public.touch_application_from_checklist();
