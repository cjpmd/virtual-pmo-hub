-- Complimentary plan (09/12/2026). PROPOSAL for Chris's approval; not applied.
--
-- Decided with Chris 09/12/2026: University of Dundee people use ORMO free of charge, with no seat cap.
-- Dundee people either ask to join the "University of Dundee" organisation (admins approve) or set up
-- their own organisation (a corporate PM team, say), which is then free too.
--
-- How
--   * A new plan value 'complimentary' on organisation_subscriptions (plan is free text; no constraint
--     changes). It is writable forever (like 'demo'), has no trial end, no seat cap, can't be taken to
--     Stripe checkout, and gets no billing emails.
--   * private.complimentary_sponsors lists who qualifies: an email domain (dundee.ac.uk, and its
--     subdomains) or a Microsoft Entra tenant (the University's: ae323139-…-5d334bcd9019). Only Chris,
--     in the SQL editor, can add to it (no grants to authenticated or anon).
--   * When someone creates an organisation, a BEFORE INSERT trigger on organisation_subscriptions makes
--     it complimentary if the creator's confirmed sign-in email is on a sponsor domain, or they signed in
--     with Microsoft from a sponsor tenant. Same identity sources as find_joinable_organisations, so a
--     typed-in or unconfirmed address never qualifies. Guests (anonymous) never qualify.
--   * Existing: the "University of Dundee" organisation (12798a38-…, Chris's) becomes complimentary.
--   * The plan sticks with the organisation: if a non-Dundee person later joins it, it stays free. A
--     Dundee person invited into another customer's organisation takes that customer's seat as usual.
--
-- Join requests (no SQL): in the University of Dundee organisation, Settings › Members & invitations,
-- add "dundee.ac.uk" and the Microsoft organisation, and switch on "Let people ask to join". Then Dundee
-- sign-ups see "Ask to join University of Dundee" on organisation setup, next to "set up your own".
--
-- Not changed: Stripe (no customer is created for a complimentary organisation; checkout and the
-- subscription functions refuse it, front end and edge functions in the same PR).
--
-- Tests (local Postgres): supabase/tests/complimentary_plan.sql.

-- 1. Who is sponsored -----------------------------------------------------------------------------
create table private.complimentary_sponsors (
  kind text not null check (kind in ('email_domain', 'entra_tenant')),
  value text not null check (value = lower(value) and value <> ''),
  note text,
  created_at timestamptz not null default now(),
  primary key (kind, value)
);
alter table private.complimentary_sponsors enable row level security;
revoke all on private.complimentary_sponsors from public, anon, authenticated;

insert into private.complimentary_sponsors (kind, value, note) values
  ('email_domain', 'dundee.ac.uk', 'University of Dundee (agreed 09/12/2026)'),
  ('entra_tenant', 'ae323139-093a-4d2a-81a6-5d334bcd9019', 'University of Dundee Microsoft tenant');

-- True when the signed-in person (not a guest) qualifies through a sponsor.
create or replace function private.caller_is_complimentary()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null
    and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
    and exists (
      select 1
      from private.complimentary_sponsors s
      left join private.auth_email() e on true
      where (s.kind = 'email_domain' and e.confirmed
             and (private.email_domain(e.email) = s.value
                  or private.email_domain(e.email) like '%.' || s.value))
         or (s.kind = 'entra_tenant' and s.value = private.auth_entra_tenant())
    )
$$;
revoke execute on function private.caller_is_complimentary() from public, anon;

-- 2. New organisations from sponsored people start complimentary ----------------------------------
create or replace function private.subscription_complimentary_on_create()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.plan = 'trial' and new.stripe_subscription_id is null and private.caller_is_complimentary() then
    new.plan := 'complimentary';
    new.trial_ends_at := null;
  end if;
  return new;
end $$;
revoke execute on function private.subscription_complimentary_on_create() from public, anon;
create trigger organisation_subscriptions_00_complimentary before insert on public.organisation_subscriptions
  for each row execute function private.subscription_complimentary_on_create();

-- 3. Complimentary is writable and has no seat cap --------------------------------------------------
-- organisation_is_writable and seat_limit: one change each, 'complimentary' next to 'demo'.
create or replace function private.organisation_is_writable(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $function$
  select not exists (select 1 from public.organisation_deletions d
                     where d.organisation_id = p_org and d.cancelled_at is null)  -- GL-11
    and coalesce((
    select
      (s.plan in ('demo', 'complimentary')) is true
      or (s.status in ('trialing', 'active')) is true
      or (s.status = 'past_due'
          and private.past_due_grace_ends_at(s.status_changed_at, s.current_period_end) > now()) is true  -- GL-6
      or (coalesce(s.status, '') not in ('canceled', 'unpaid', 'incomplete_expired', 'past_due')
          and s.trial_ends_at > now()) is true
    from public.organisation_subscriptions s
    where s.organisation_id = p_org
  ), true);
$function$;

-- 1,000,000 stands for "no cap" (the app shows it as Unlimited).
create or replace function private.seat_limit(p_org uuid)
returns integer language sql stable security definer set search_path = '' as $function$
  select coalesce((
    select case
      when s.plan = 'complimentary' then 1000000
      when s.plan = 'demo' then s.seats_total
      when s.stripe_subscription_id is not null
           and s.status in ('active', 'trialing', 'past_due', 'unpaid', 'incomplete')
        then least(s.seats_total, coalesce(s.scheduled_seats, s.seats_total))
      when s.stripe_subscription_id is null then s.trial_seat_allowance
      else 0
    end
    from public.organisation_subscriptions s
    where s.organisation_id = p_org
  ), 0);
$function$;

-- 4. No billing emails for complimentary organisations ----------------------------------------------
-- queue_billing_notices: its three "s.plan <> 'demo'" filters become "s.plan not in ('demo',
-- 'complimentary')". (Complimentary rows have no trial end and stay writable, so none would match
-- today; this keeps it explicit.) Full replacement in the migration, copied from production with only
-- those three lines changed.

-- 5. The University of Dundee organisation ---------------------------------------------------------
update public.organisation_subscriptions s
   set plan = 'complimentary', trial_ends_at = null
 where s.organisation_id = '12798a38-5288-43ac-a520-6962b0adb5bc' and s.stripe_subscription_id is null;
