-- Migration 6: invites and shares (Milestone 7)

------------------------------------------------------------------------------------------
-- invites: single-use, expire after 7 days, stored hashed (decision 2).
------------------------------------------------------------------------------------------
create type public.invite_status as enum ('unused', 'used', 'revoked');

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  status public.invite_status not null default 'unused',
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references public.profiles (id) on delete set null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

comment on column public.invites.token_hash is 'SHA-256 (hex) of the invite token. The raw token is only ever in the link shown once to the creator.';

create index invites_created_by_idx on public.invites (created_by, created_at desc);

alter table public.invites enable row level security;

create policy "invites: select own" on public.invites for select to authenticated
  using ((select auth.uid()) = created_by);

create policy "invites: insert own" on public.invites for insert to authenticated
  with check ((select auth.uid()) = created_by and status = 'unused');

-- The only change a creator can make: revoke one of their own unused invites.
create policy "invites: revoke own unused" on public.invites for update to authenticated
  using ((select auth.uid()) = created_by and status = 'unused')
  with check ((select auth.uid()) = created_by and status = 'revoked');

-- Users choose only the hash; the expiry is always the 7-day default. Redemption is server-only.
revoke all on public.invites from anon, authenticated;
grant select on public.invites to authenticated;
grant insert (created_by, token_hash) on public.invites to authenticated;
grant update (status) on public.invites to authenticated;

-- Redemption steps, for server code with the secret key only.
-- claim_invite: one atomic statement, so of two simultaneous redemptions exactly one wins.
create function public.claim_invite(p_token_hash text)
returns uuid
language sql
set search_path = ''
as $$
  update public.invites
    set status = 'used', used_at = now()
    where token_hash = p_token_hash and status = 'unused' and expires_at > now()
    returning id;
$$;

-- Gives a claimed invite back when creating the account failed (only if nobody was attached).
create function public.release_invite(p_id uuid)
returns void
language sql
set search_path = ''
as $$
  update public.invites set status = 'unused', used_at = null
    where id = p_id and status = 'used' and used_by is null and expires_at > now();
$$;

create function public.complete_invite(p_id uuid, p_user uuid)
returns void
language sql
set search_path = ''
as $$
  update public.invites set used_by = p_user where id = p_id and status = 'used' and used_by is null;
$$;

revoke execute on function public.claim_invite(text) from public, anon, authenticated;
revoke execute on function public.release_invite(uuid) from public, anon, authenticated;
revoke execute on function public.complete_invite(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_invite(text) to service_role;
grant execute on function public.release_invite(uuid) to service_role;
grant execute on function public.complete_invite(uuid, uuid) to service_role;

------------------------------------------------------------------------------------------
-- shares: a snapshot of a link sent from one user to another (decision 7).
------------------------------------------------------------------------------------------
create type public.share_status as enum ('pending', 'accepted', 'declined');

create table public.shares (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object' and octet_length(snapshot::text) <= 60000),
  message text check (char_length(message) <= 1000),
  status public.share_status not null default 'pending',
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  check (recipient_id <> sender_id)
);

create index shares_recipient_idx on public.shares (recipient_id, created_at desc);
create index shares_sender_idx on public.shares (sender_id, created_at desc);

alter table public.shares enable row level security;

create policy "shares: sender or recipient can read" on public.shares for select to authenticated
  using ((select auth.uid()) = sender_id or (select auth.uid()) = recipient_id);

create policy "shares: send as yourself" on public.shares for insert to authenticated
  with check ((select auth.uid()) = sender_id and status = 'pending' and responded_at is null);

-- The recipient answers a share; they can only move it out of pending.
create policy "shares: recipient responds" on public.shares for update to authenticated
  using ((select auth.uid()) = recipient_id)
  with check ((select auth.uid()) = recipient_id and status <> 'pending');

revoke all on public.shares from anon, authenticated;
grant select on public.shares to authenticated;
grant insert (sender_id, recipient_id, snapshot, message) on public.shares to authenticated;
grant update (status, responded_at) on public.shares to authenticated;
