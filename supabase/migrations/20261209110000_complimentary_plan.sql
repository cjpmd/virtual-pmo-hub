-- Complimentary plan (09/12/2026). Proposal and decisions: docs/sql/complimentary-plan.sql.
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

-- 4. No billing emails for complimentary organisations (three filters changed).
create or replace function private.queue_billing_notices()
returns integer
language plpgsql
security definer
set search_path to ''
as $$
declare
  n integer := 0;
  k integer;
begin
  insert into public.billing_notices (organisation_id, kind, period_key, details)
  select s.organisation_id, 'trial_ending', to_char(s.trial_ends_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI"Z"'),
         jsonb_build_object('trial_ends_at', s.trial_ends_at)
  from public.organisation_subscriptions s
  where s.plan not in ('demo', 'complimentary') and s.status is null
    and s.trial_ends_at > now() and s.trial_ends_at <= now() + interval '3 days'
  on conflict (organisation_id, kind, period_key) do nothing;
  get diagnostics k = row_count; n := n + k;

  insert into public.billing_notices (organisation_id, kind, period_key, details)
  select s.organisation_id, 'trial_ended', to_char(s.trial_ends_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI"Z"'),
         jsonb_build_object('trial_ends_at', s.trial_ends_at)
  from public.organisation_subscriptions s
  where s.plan not in ('demo', 'complimentary') and s.status is null
    and s.trial_ends_at <= now() and s.trial_ends_at > now() - interval '7 days'
    and not private.organisation_is_writable(s.organisation_id)
  on conflict (organisation_id, kind, period_key) do nothing;
  get diagnostics k = row_count; n := n + k;

  insert into public.billing_notices (organisation_id, kind, period_key, details)
  select s.organisation_id, 'read_only',
         coalesce(s.stripe_subscription_id, 'no-subscription') || '/'
           || coalesce(to_char(s.current_period_end at time zone 'UTC', 'YYYY-MM-DD'), 'no-period'),
         jsonb_build_object('status', s.status, 'since', x.read_only_since)
  from public.organisation_subscriptions s
  cross join lateral (
    select case when s.status = 'past_due'
                then private.past_due_grace_ends_at(s.status_changed_at, s.current_period_end)
                else s.status_changed_at end as read_only_since
  ) x
  where s.plan not in ('demo', 'complimentary')
    and s.status in ('past_due', 'unpaid', 'canceled', 'incomplete_expired', 'paused')
    and x.read_only_since > now() - interval '7 days'
    and not private.organisation_is_writable(s.organisation_id)
  on conflict (organisation_id, kind, period_key) do nothing;
  get diagnostics k = row_count; n := n + k;

  return n;
end;
$$;

-- 5. The University of Dundee organisation ---------------------------------------------------------
update public.organisation_subscriptions s
   set plan = 'complimentary', trial_ends_at = null
 where s.organisation_id = '12798a38-5288-43ac-a520-6962b0adb5bc' and s.stripe_subscription_id is null;
