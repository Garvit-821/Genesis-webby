-- Genesis Hacks: forms on the November 2026 site.
--
-- The site still writes every form to public.form_submissions (20261013120000). Its forms send
-- a few fields under new names, and the six-step organiser application posts as `collaborate`
-- with `application = 'event_partner'`. This migration:
--   1. raises the payload size cap, so a long organiser application can never fail to save;
--   2. rebuilds the per-form views for the new field names (rows saved under the old names
--      still show);
--   3. adds a view for organiser applications and one inbox view across every form.
--
-- What each form sends in `payload` (anything else is in the shared columns):
--   contact           role
--   partner           website, partnershipType, eventOfInterest, goals[], budgetBand, timeline
--   collaborate       collaborationType, website                      (Collaborate page)
--   collaborate       application = 'event_partner' and ~35 more      (six-step organiser form)
--   work_with_us      areaOfWork, experience, city, portfolio
--   delhi_interest    city, tracks[], team
--
-- Safe to run more than once.

-- ─── 1. Payload cap: 32 KB → 128 KB ────────────────────────────────────
-- The API keeps at most 40 fields of at most 2,000 characters each, so the organiser
-- application (35 fields) can exceed 32 KB. Drop whichever size check exists, then add one.

do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.form_submissions'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%pg_column_size(payload)%'
  loop
    execute format('alter table public.form_submissions drop constraint %I', c.conname);
  end loop;
end
$$;

alter table public.form_submissions
  add constraint form_submissions_payload_shape
  check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 131072);

comment on column public.form_submissions.payload is
  'Form-specific fields. contact: role. partner: website, partnershipType, eventOfInterest, goals[], budgetBand, timeline. collaborate: collaborationType, website; organiser applications also carry application = event_partner and the six-step answers. work_with_us: areaOfWork, experience, city, portfolio. delhi_interest: city, tracks[], team.';

-- ─── 2. Helpers for readable views ─────────────────────────────────────
-- Payload values come from the public internet, so the views never cast blindly: a malformed
-- value becomes null instead of making the whole view fail to load.

create or replace function public.form_date(value text)
returns date
language plpgsql
immutable
set search_path = ''
as $$
begin
  if value is null or value !~ '^\d{4}-\d{2}-\d{2}$' then
    return null;
  end if;
  return value::date;
exception when others then
  return null;
end;
$$;

create or replace function public.form_number(value jsonb)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(value) = 'number' then (value #>> '{}')::numeric end
$$;

-- Lists (goals, tracks, ...) as "a, b, c"; a single value as itself.
create or replace function public.form_list(value jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(value) = 'array' then (select string_agg(t.item, ', ') from jsonb_array_elements_text(value) as t(item))
    when jsonb_typeof(value) in ('string', 'number', 'boolean') then value #>> '{}'
  end
$$;

revoke execute on function public.form_date(text), public.form_number(jsonb), public.form_list(jsonb)
  from public, anon, authenticated;
-- The updated_at trigger (20261013120000) needs no caller privileges; triggers fire regardless.
revoke execute on function public.set_updated_at() from public, anon, authenticated;
grant execute on function public.form_date(text), public.form_number(jsonb), public.form_list(jsonb)
  to service_role;

-- ─── 3. Per-form views ─────────────────────────────────────────────────
-- Dropped and recreated because columns change. security_invoker = true makes each view obey
-- the table's RLS, so the public API still sees nothing.

drop view if exists
  public.form_inbox,
  public.contact_messages,
  public.partner_inquiries,
  public.collaboration_requests,
  public.event_partner_applications,
  public.crew_applications,
  public.delhi_interest_signups;

create view public.form_inbox with (security_invoker = true) as
select
  id, created_at, status,
  case
    when form_type = 'collaborate' and payload ->> 'application' = 'event_partner' then 'Event partner application'
    when form_type = 'partner' then 'Sponsor inquiry'
    when form_type = 'collaborate' then 'Collaboration request'
    when form_type = 'contact' then 'Contact message'
    when form_type = 'work_with_us' then 'Crew application'
    when form_type = 'delhi_interest' then 'Delhi 2027 interest'
  end                                                         as form,
  name, email, phone, organization,
  left(regexp_replace(coalesce(message, ''), '\s+', ' ', 'g'), 240) as preview,
  attachment_name is not null                                 as has_attachment,
  page, notes
from public.form_submissions
order by created_at desc;

create view public.contact_messages with (security_invoker = true) as
select
  id, created_at, status,
  name, email,
  payload ->> 'role'                                          as reaching_out_as,
  message,
  page, notes
from public.form_submissions
where form_type = 'contact';

create view public.partner_inquiries with (security_invoker = true) as
select
  id, created_at, status,
  name, email, phone,
  organization                                                as company,
  payload ->> 'website'                                       as website,
  payload ->> 'partnershipType'                               as partnership_type,
  public.form_list(payload -> 'goals')                        as goals,
  payload ->> 'eventOfInterest'                               as event_of_interest,
  payload ->> 'budgetBand'                                    as budget_band,
  payload ->> 'timeline'                                      as timeline,
  message                                                     as details,
  attachment_name, attachment_path,
  page, notes
from public.form_submissions
where form_type = 'partner';

-- The Collaborate page only; organiser applications have their own view below.
create view public.collaboration_requests with (security_invoker = true) as
select
  id, created_at, status,
  name, email, phone,
  organization                                                as organization_or_event,
  coalesce(payload ->> 'collaborationType', payload ->> 'partnershipType') as collaboration_type,
  payload ->> 'website'                                       as website,
  message                                                     as details,
  page, notes
from public.form_submissions
where form_type = 'collaborate'
  and coalesce(payload ->> 'application', '') <> 'event_partner';

-- The six-step "Partner your event" application on /partner.
create view public.event_partner_applications with (security_invoker = true) as
select
  id, created_at, status,
  name                                                        as lead_organiser,
  email, phone,
  payload ->> 'role'                                          as organiser_role,
  payload ->> 'teamEmail'                                     as team_email,
  organization,
  payload ->> 'eventName'                                     as event_name,
  payload ->> 'edition'                                       as edition,
  payload ->> 'website'                                       as website,
  payload ->> 'eventType'                                     as event_type,
  payload ->> 'format'                                        as format,
  public.form_date(payload ->> 'startDate')                   as start_date,
  public.form_date(payload ->> 'endDate')                     as end_date,
  public.form_number(payload -> 'attendees')                  as expected_attendees,
  public.form_number(payload -> 'registrations')              as expected_registrations,
  payload ->> 'openOutside'                                   as open_to_outside_students,
  public.form_list(payload -> 'eligibility')                  as eligibility,
  public.form_list(payload -> 'focus')                        as focus,
  case when jsonb_typeof(payload -> 'exclusive') = 'boolean'
       then (payload ->> 'exclusive')::boolean end            as exclusive_to_a_group,
  payload ->> 'entryFee'                                      as entry_fee,
  payload ->> 'description'                                   as description,
  payload ->> 'city'                                          as city,
  payload ->> 'state'                                         as state,
  payload ->> 'venue'                                         as venue,
  payload ->> 'shipping'                                      as shipping_address,
  payload ->> 'dayOf'                                         as day_of_timings,
  payload ->> 'registrationPlatform'                          as registration_platform,
  payload ->> 'submissionPlatform'                            as submission_platform,
  payload ->> 'submissionUrl'                                 as submission_url,
  payload ->> 'chatUrl'                                       as chat_url,
  public.form_number(payload -> 'budgetInr')                  as budget_inr,
  public.form_number(payload -> 'securedInr')                 as secured_inr,
  public.form_list(payload -> 'support')                      as support_wanted,
  payload ->> 'questions'                                     as questions,
  payload ->> 'anythingElse'                                  as anything_else,
  payload ->> 'deckLink'                                      as deck_link,
  payload ->> 'howHeard'                                      as how_heard,
  message                                                     as full_application,
  page, notes
from public.form_submissions
where form_type = 'collaborate'
  and payload ->> 'application' = 'event_partner';

create view public.crew_applications with (security_invoker = true) as
select
  id, created_at, status,
  name, email, phone,
  coalesce(payload ->> 'areaOfWork', payload ->> 'role')      as area,
  payload ->> 'city'                                          as city,
  payload ->> 'experience'                                    as experience,
  payload ->> 'portfolio'                                     as portfolio,
  message                                                     as why_genesis,
  page, notes
from public.form_submissions
where form_type = 'work_with_us';

create view public.delhi_interest_signups with (security_invoker = true) as
select
  id, created_at, status,
  name, email, phone,
  organization                                                as college_or_organisation,
  payload ->> 'city'                                          as city,
  public.form_list(payload -> 'tracks')                       as tracks,
  coalesce(payload ->> 'team', payload ->> 'teamStatus')      as team_status,
  page, notes
from public.form_submissions
where form_type = 'delhi_interest';

comment on view public.form_inbox is 'Every form, newest first, with a readable form name and a short preview.';
comment on view public.event_partner_applications is 'The six-step "Partner your event" application from /partner, one column per answer.';
comment on view public.collaboration_requests is 'The Collaborate page form (co-host, run a track, judge, mentor). Excludes organiser applications.';

-- New views inherit Supabase's default grants; take them back from the public roles.
revoke all on table
  public.form_inbox,
  public.contact_messages,
  public.partner_inquiries,
  public.collaboration_requests,
  public.event_partner_applications,
  public.crew_applications,
  public.delhi_interest_signups
from anon, authenticated;

grant select on table
  public.form_inbox,
  public.contact_messages,
  public.partner_inquiries,
  public.collaboration_requests,
  public.event_partner_applications,
  public.crew_applications,
  public.delhi_interest_signups
to service_role;
