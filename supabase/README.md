# Supabase: storage for every form

Every form on the site posts to `/api/submit-form`, which writes one row to `public.form_submissions`. The certificate lookup (`/api/certificate`) records each attempt, as salted hashes only, so its rate limit holds across every server instance.

| Migration | What it does |
|---|---|
| `20261013120000_form_submissions.sql` | The `form_submissions` table, indexes, `updated_at` trigger, Row Level Security, a retention function and the private `partner-decks` bucket (3 MB, PDF/PPT/PPTX). |
| `20261210120000_nov_2026_forms.sql` | For the November 2026 site: raises the payload cap to 128 KB, rebuilds the readable views for the new field names, adds `event_partner_applications` and `form_inbox`. |
| `20261210120100_certificate_lookups.sql` | `certificate_lookups` for the certificate form's shared rate limit, plus a purge function. |

All three are safe to run more than once, in order.

## Which form lands where

| Form | `form_type` | View in Table Editor |
|---|---|---|
| Sponsor form (/partner) | `partner` | `partner_inquiries` |
| Partner your event, six steps (/partner) | `collaborate`, `application = event_partner` | `event_partner_applications` |
| Collaborate page | `collaborate` | `collaboration_requests` |
| Contact page | `contact` | `contact_messages` |
| Join the crew (/careers) | `work_with_us` | `crew_applications` |
| Register interest (Delhi '27) | `delhi_interest` | `delhi_interest_signups` |
| Certificate lookup | not stored | `certificate_lookups` (hashes only, for rate limits) |

`form_inbox` lists every form, newest first. Track follow-up with `status` (`new`, `in_progress`, `replied`, `closed`, `spam`) and `notes` on `form_submissions`. Uploaded sponsor decks are in **Storage → partner-decks**.

## Apply

**With the Supabase CLI** (records what has run):

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

**From the dashboard**: SQL Editor → New query → paste each file, oldest first → Run.

Then set the site's environment (Vercel → Settings → Environment Variables) and redeploy:

| Variable | Where it comes from |
|---|---|
| `SUPABASE_URL` | Project Settings → API → Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Project Settings → API → service_role (or a `sb_secret_…` key) |
| `FORM_IP_SALT` | Any long random string. Used to hash IPs and emails; keep it stable. |

The service role key bypasses Row Level Security: server-side only, never in a `VITE_` variable.

## Check it worked

```sql
select table_name, table_type from information_schema.tables
where table_schema = 'public'
  and table_name in ('form_submissions', 'certificate_lookups', 'form_inbox', 'partner_inquiries',
                     'event_partner_applications', 'collaboration_requests', 'contact_messages',
                     'crew_applications', 'delhi_interest_signups');

select relname, relrowsecurity, relforcerowsecurity from pg_class
where relname in ('form_submissions', 'certificate_lookups');   -- all true

select public, file_size_limit from storage.buckets where id = 'partner-decks';   -- false, 3145728
```

Then send one test submission per form from the live site and look for it in `form_inbox`.

## Access

Row Level Security is on and forced, with no policies for `anon` or `authenticated`, so the public API can neither read nor write. The views use `security_invoker`, so they obey the same rules. Only the site's server functions (service role) and the dashboard can see submissions.

## Retention

Keep personal data only as long as needed (DPDP Act, 2023). Run by hand or on a schedule with `pg_cron`:

```sql
select public.purge_expired_form_submissions();            -- older than 24 months (confirm the period)
select public.purge_expired_form_submissions('12 months');
select public.purge_certificate_lookups();                 -- lookup hashes older than 7 days
```
