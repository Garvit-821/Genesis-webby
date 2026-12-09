-- Genesis Hacks: rate limits for the certificate lookup form, shared by every server instance.
--
-- /api/certificate matches an email + phone pair against a hashed participant list. To stop
-- anyone using it to learn who attended, attempts are limited per IP (15 per 10 minutes) and
-- per email (6 per hour). Kept in memory those limits reset on every cold start and are not
-- shared between instances; with this table every instance counts the same attempts.
--
-- Nothing personal is stored: the IP and the email are salted SHA-256 hashes (FORM_IP_SALT),
-- and whether the lookup matched is not recorded. Rows are only needed for the limit windows,
-- so they can be purged after a week.
--
-- Safe to run more than once.

create table if not exists public.certificate_lookups (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  event       text not null check (char_length(event) between 1 and 80),
  ip_hash     text check (ip_hash is null or char_length(ip_hash) = 64),
  email_hash  text check (email_hash is null or char_length(email_hash) = 64)
);

comment on table public.certificate_lookups is
  'One row per certificate lookup attempt, for rate limiting. Salted hashes only; written by /api/certificate with the service role key.';

create index if not exists certificate_lookups_ip_recent_idx
  on public.certificate_lookups (ip_hash, created_at desc)
  where ip_hash is not null;
create index if not exists certificate_lookups_email_recent_idx
  on public.certificate_lookups (email_hash, created_at desc)
  where email_hash is not null;

alter table public.certificate_lookups enable row level security;
alter table public.certificate_lookups force row level security;
revoke all on table public.certificate_lookups from anon, authenticated;
grant select, insert, delete on table public.certificate_lookups to service_role;

-- Run on a schedule (e.g. pg_cron: select cron.schedule('purge-certificate-lookups', '30 3 * * *',
-- $$select public.purge_certificate_lookups()$$);) or by hand.
create or replace function public.purge_certificate_lookups(retain interval default interval '7 days')
returns integer
language sql
security definer
set search_path = ''
as $$
  with deleted as (
    delete from public.certificate_lookups
    where created_at < now() - retain
    returning 1
  )
  select count(*)::integer from deleted;
$$;

revoke execute on function public.purge_certificate_lookups(interval) from public, anon, authenticated;
