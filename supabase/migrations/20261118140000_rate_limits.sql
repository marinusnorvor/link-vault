-- Rate limits (decision 30): per-user counters for /api/metadata and the share user lookup.
-- Users can read their own counters. They can only change them through consume_rate_limit(),
-- which always uses the signed-in user's id, so nobody can reset or touch another user's limits.

create table public.rate_limits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  bucket text not null check (bucket in ('metadata', 'user_lookup')),
  window_start timestamptz not null,
  hits integer not null default 0 check (hits >= 0),
  created_at timestamptz not null default now(),
  unique (owner_id, bucket, window_start)
);

alter table public.rate_limits enable row level security;

create policy "rate_limits: select own" on public.rate_limits for select to authenticated
  using ((select auth.uid()) = owner_id);

-- No insert, update or delete for users: only the function below writes.
revoke all on public.rate_limits from anon, authenticated;
grant select on public.rate_limits to authenticated;

-- Counts one request for the signed-in user in a fixed time window.
-- Returns true while the user is within p_limit requests for the current window.
create function public.consume_rate_limit(p_bucket text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_window timestamptz;
  v_hits integer;
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_bucket is null or p_bucket not in ('metadata', 'user_lookup') then
    raise exception 'Unknown rate limit bucket' using errcode = '22023';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 1000 or p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Invalid rate limit' using errcode = '22023';
  end if;

  v_window := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  insert into public.rate_limits (owner_id, bucket, window_start, hits)
    values (v_user, p_bucket, v_window, 1)
    on conflict (owner_id, bucket, window_start) do update set hits = public.rate_limits.hits + 1
    returning hits into v_hits;

  -- Housekeeping: drop this user's counters older than a day.
  delete from public.rate_limits where owner_id = v_user and window_start < now() - interval '1 day';

  return v_hits <= p_limit;
end;
$$;

revoke execute on function public.consume_rate_limit(text, integer, integer) from public, anon;
grant execute on function public.consume_rate_limit(text, integer, integer) to authenticated;
