-- Migration 2: items, tags, item_tags
-- Saved links and their tags. Every row belongs to one owner; RLS keeps each user to their own rows.

create type public.item_type as enum ('opportunity', 'article', 'book', 'paper', 'tool', 'other');
create type public.item_source as enum ('manual', 'extension', 'shared');

-- Shared helper: keep updated_at current on every update.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

------------------------------------------------------------------------------------------
-- items
------------------------------------------------------------------------------------------
create table public.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  url text not null check (url ~* '^https?://' and char_length(url) <= 2048),
  url_normalized text not null check (url_normalized ~ '^https?://' and char_length(url_normalized) <= 2048),
  title text not null check (char_length(title) between 1 and 500),
  description text check (char_length(description) <= 5000),
  image_url text check (image_url ~* '^https?://' and char_length(image_url) <= 2048),
  site_name text check (char_length(site_name) <= 200),
  type public.item_type not null default 'other',
  organization text check (char_length(organization) <= 200),
  note text check (char_length(note) <= 20000),
  favorite boolean not null default false,
  not_applying boolean not null default false,
  source public.item_source not null default 'manual',
  shared_from uuid references public.profiles (id) on delete set null,
  authors text[] check (cardinality(authors) <= 50),
  published_on date,
  publisher text check (char_length(publisher) <= 300),
  doi text check (char_length(doi) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, url_normalized)
);

comment on column public.items.url_normalized is 'Lowercased scheme and host, no fragment, tracking parameters removed. Used to detect duplicates per owner.';
comment on column public.items.shared_from is 'Set only by server code when a share is accepted (Milestone 7).';

create index items_owner_created_idx on public.items (owner_id, created_at desc);
create index items_shared_from_idx on public.items (shared_from) where shared_from is not null;

create trigger items_set_updated_at
  before update on public.items
  for each row execute function public.set_updated_at();

alter table public.items enable row level security;

create policy "items: select own" on public.items for select to authenticated
  using ((select auth.uid()) = owner_id);

-- Users create only their own manual or extension items. Items from shares are created by server code.
create policy "items: insert own" on public.items for insert to authenticated
  with check ((select auth.uid()) = owner_id and source <> 'shared' and shared_from is null);

create policy "items: update own" on public.items for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "items: delete own" on public.items for delete to authenticated
  using ((select auth.uid()) = owner_id);

-- Privileges: no access for signed-out visitors. Signed-in users cannot change owner_id, source,
-- shared_from or the timestamps of an existing item.
revoke all on public.items from anon, authenticated;
grant select, delete on public.items to authenticated;
grant insert (owner_id, url, url_normalized, title, description, image_url, site_name, type, organization, note,
  favorite, not_applying, source, authors, published_on, publisher, doi) on public.items to authenticated;
grant update (url, url_normalized, title, description, image_url, site_name, type, organization, note,
  favorite, not_applying, authors, published_on, publisher, doi) on public.items to authenticated;

------------------------------------------------------------------------------------------
-- tags
------------------------------------------------------------------------------------------
create table public.tags (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 50 and name = btrim(name)),
  created_at timestamptz not null default now()
);

-- One tag per name per owner, ignoring case.
create unique index tags_owner_name_key on public.tags (owner_id, lower(name));

alter table public.tags enable row level security;

create policy "tags: select own" on public.tags for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "tags: insert own" on public.tags for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "tags: update own" on public.tags for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "tags: delete own" on public.tags for delete to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on public.tags from anon, authenticated;
grant select, delete on public.tags to authenticated;
grant insert (owner_id, name) on public.tags to authenticated;
grant update (name) on public.tags to authenticated;

------------------------------------------------------------------------------------------
-- item_tags
------------------------------------------------------------------------------------------
create table public.item_tags (
  item_id uuid not null references public.items (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (item_id, tag_id)
);

create index item_tags_tag_idx on public.item_tags (tag_id);

alter table public.item_tags enable row level security;

-- Ownership is checked through the parent item (and the tag, so nobody can attach another user's tag).
create policy "item_tags: select own" on public.item_tags for select to authenticated
  using (exists (select 1 from public.items i where i.id = item_id and i.owner_id = (select auth.uid())));
create policy "item_tags: insert own" on public.item_tags for insert to authenticated
  with check (
    exists (select 1 from public.items i where i.id = item_id and i.owner_id = (select auth.uid()))
    and exists (select 1 from public.tags t where t.id = tag_id and t.owner_id = (select auth.uid()))
  );
create policy "item_tags: delete own" on public.item_tags for delete to authenticated
  using (exists (select 1 from public.items i where i.id = item_id and i.owner_id = (select auth.uid())));

revoke all on public.item_tags from anon, authenticated;
grant select, delete on public.item_tags to authenticated;
grant insert (item_id, tag_id) on public.item_tags to authenticated;

------------------------------------------------------------------------------------------
-- set_item_tags: replace an item's tags in one transaction.
-- Runs as the calling user (security invoker), so every RLS policy above still applies.
------------------------------------------------------------------------------------------
create function public.set_item_tags(p_item_id uuid, p_names text[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_names text[];
begin
  if not exists (select 1 from public.items where id = p_item_id) then
    raise exception 'Item not found' using errcode = 'P0002';
  end if;

  -- Trim, drop empties, and keep one spelling per name ignoring case.
  select coalesce(array_agg(name order by first_pos), '{}')
    into v_names
    from (
      select (array_agg(btrim(n) order by pos))[1] as name, min(pos) as first_pos
      from unnest(coalesce(p_names, '{}')) with ordinality as u(n, pos)
      where btrim(n) <> ''
      group by lower(btrim(n))
    ) deduped;

  if cardinality(v_names) > 20 then
    raise exception 'Too many tags' using errcode = '22023';
  end if;

  insert into public.tags (owner_id, name)
    select auth.uid(), n from unnest(v_names) as n
    on conflict (owner_id, lower(name)) do nothing;

  delete from public.item_tags where item_id = p_item_id;

  insert into public.item_tags (item_id, tag_id)
    select p_item_id, t.id
    from public.tags t
    where t.owner_id = auth.uid()
      and lower(t.name) in (select lower(n) from unnest(v_names) as n);
end;
$$;

revoke execute on function public.set_item_tags(uuid, text[]) from public, anon;
grant execute on function public.set_item_tags(uuid, text[]) to authenticated;
