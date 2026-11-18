-- Migration 5: reminders, the email-reminders setting, and the scheduled job (Milestone 6)
-- Scheduler (decision 49): Supabase Cron (pg_cron) calls the app's /api/cron/reminders every
-- 5 minutes through pg_net. The URL and CRON_SECRET are read from Supabase Vault; until the
-- owner stores them (deploy step), the job does nothing.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

------------------------------------------------------------------------------------------
-- profiles.email_reminders (decision 30): users can turn reminder emails off.
------------------------------------------------------------------------------------------
alter table public.profiles add column email_reminders boolean not null default true;
grant update (email_reminders) on public.profiles to authenticated;

------------------------------------------------------------------------------------------
-- reminders: one optional reminder per item, stored in UTC.
------------------------------------------------------------------------------------------
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null unique references public.items (id) on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  remind_at timestamptz not null,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

comment on column public.reminders.sent_at is 'Set when the reminder job claims the reminder (before sending), so a retry never sends twice.';

create index reminders_due_idx on public.reminders (remind_at) where sent_at is null;
create index reminders_owner_idx on public.reminders (owner_id);

-- Moving a reminder to a new time makes it due again.
create function public.reset_reminder_on_reschedule()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.remind_at is distinct from old.remind_at then
    new.sent_at = null;
  end if;
  return new;
end;
$$;
revoke execute on function public.reset_reminder_on_reschedule() from public, anon, authenticated;

create trigger reminders_reset_on_reschedule
  before update on public.reminders
  for each row execute function public.reset_reminder_on_reschedule();

alter table public.reminders enable row level security;

create policy "reminders: select own" on public.reminders for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy "reminders: insert own" on public.reminders for insert to authenticated
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.items i where i.id = item_id and i.owner_id = (select auth.uid()))
  );

create policy "reminders: update own" on public.reminders for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "reminders: delete own" on public.reminders for delete to authenticated
  using ((select auth.uid()) = owner_id);

-- Users set and move the time; only the reminder job sets sent_at.
revoke all on public.reminders from anon, authenticated;
grant select, delete on public.reminders to authenticated;
grant insert (owner_id, item_id, remind_at) on public.reminders to authenticated;
grant update (remind_at) on public.reminders to authenticated;

------------------------------------------------------------------------------------------
-- Claim and release, for the reminder job only (service role).
------------------------------------------------------------------------------------------
-- Claims due reminders by setting sent_at first. Rows locked by a concurrent run are skipped,
-- so two runs never claim the same reminder. Reminders more than a day overdue are left alone.
-- p_owner limits the claim to one user (used by tests); the job passes null.
create function public.claim_due_reminders(p_limit integer default 50, p_owner uuid default null)
returns table (
  reminder_id uuid,
  item_id uuid,
  remind_at timestamptz,
  claimed_at timestamptz,
  email text,
  display_name text,
  timezone text,
  email_reminders boolean,
  title text,
  url text
)
language sql
set search_path = ''
as $$
  with due as (
    select r.id
    from public.reminders r
    where r.sent_at is null
      and r.remind_at <= now()
      and r.remind_at > now() - interval '1 day'
      and (p_owner is null or r.owner_id = p_owner)
    order by r.remind_at
    limit greatest(1, least(coalesce(p_limit, 50), 200))
    for update skip locked
  ),
  claimed as (
    update public.reminders r
      set sent_at = now()
      from due
      where r.id = due.id
      returning r.id, r.item_id, r.remind_at, r.sent_at, r.owner_id
  )
  select c.id, c.item_id, c.remind_at, c.sent_at, p.email, p.display_name, p.timezone, p.email_reminders, i.title, i.url
  from claimed c
  join public.profiles p on p.id = c.owner_id
  join public.items i on i.id = c.item_id;
$$;

-- Gives a claim back after the email provider refused the message, so the next run retries.
-- Only undoes this exact claim (a newer claim or a reschedule is left alone).
create function public.release_reminder(p_id uuid, p_claimed_at timestamptz)
returns void
language sql
set search_path = ''
as $$
  update public.reminders set sent_at = null where id = p_id and sent_at = p_claimed_at;
$$;

revoke execute on function public.claim_due_reminders(integer, uuid) from public, anon, authenticated;
revoke execute on function public.release_reminder(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.claim_due_reminders(integer, uuid) to service_role;
grant execute on function public.release_reminder(uuid, timestamptz) to service_role;

------------------------------------------------------------------------------------------
-- The scheduled job: every 5 minutes, POST to the app's reminder endpoint.
-- Reads two Vault secrets the owner adds at deploy time:
--   linkvault_reminders_url  e.g. https://your-app.vercel.app/api/cron/reminders
--   linkvault_cron_secret    the same value as CRON_SECRET in the app's environment
-- Without them, the job selects nothing and sends no request.
------------------------------------------------------------------------------------------
select cron.schedule(
  'linkvault-reminders',
  '*/5 * * * *',
  $job$
    select net.http_post(
      url := s.url,
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || s.secret),
      body := '{}'::jsonb,
      timeout_milliseconds := 20000
    )
    from (
      select
        (select decrypted_secret from vault.decrypted_secrets where name = 'linkvault_reminders_url') as url,
        (select decrypted_secret from vault.decrypted_secrets where name = 'linkvault_cron_secret') as secret
    ) s
    where s.url is not null and s.secret is not null;
  $job$
);
