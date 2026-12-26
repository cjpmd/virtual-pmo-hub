-- GL-36 NHS claims: run this whole file once in the Supabase SQL editor. One transaction: it all
-- applies or nothing does. Same SQL as migration 20261226210000_gl_36_nhs_claims, then two rows of set-up.
-- No email is sent until the edge function nhs-operator is deployed.
begin;

-- GL-36: checking who claims each NHS organisation, and keeping the directory current.
-- Last part of docs/nhs-signup-plan.md. Two new private tables, five new columns on
-- private.nhs_claims, new functions and one scheduled job. No drop, delete or truncate. The only
-- existing rows changed: 33 directory entries get their official code (section 6).
--
-- How it works:
--   * private.platform_operators lists the people who run ORMO (SQL editor only). They get the emails
--     and the operator page. The database, not the page, decides: every operator function checks the
--     list AND that this sign-in is through Microsoft or has a two-step code.
--   * Every 15 minutes vpmo-nhs-operator looks for something to do: a claim nobody has been told about, or
--     the monthly check of the NHS register. Only then does it call the edge function nhs-operator, which
--     sends the email. It does nothing until the Vault secret nhs_operator_url exists.
--   * Releasing a claim unlinks the organisation from the directory. Its data, members and trial are
--     untouched, and confirming it again puts the link back.
--   * The register check only reports. The directory changes by a reviewed migration, never by itself.

-- 1. Operators ----------------------------------------------------------------------------------------
create table private.platform_operators (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  note text,
  added_at timestamptz not null default now()
);
alter table private.platform_operators enable row level security;
revoke all on private.platform_operators from public, anon, authenticated;
comment on table private.platform_operators is
  'GL-36: people who run ORMO itself: they confirm NHS claims and get the operator emails. Changed only in the SQL editor.';

-- What the operator page shows: 'none' (not an operator), 'stronger_sign_in' (an operator on a
-- password-only sign-in) or 'ok'.
create function public.nhs_operator_access()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not exists (select 1 from private.platform_operators o
                     join public.profiles p on p.id = o.profile_id and p.closed_at is null
                     join private.auth_email() e on e.confirmed
                     where o.profile_id = (select auth.uid())) then 'none'
    when coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2' or private.session_is_microsoft() then 'ok'
    else 'stronger_sign_in'
  end;
$$;
revoke execute on function public.nhs_operator_access() from public, anon;
grant execute on function public.nhs_operator_access() to authenticated;

create function private.assert_operator()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_access text := public.nhs_operator_access();
begin
  if v_access = 'stronger_sign_in' then
    raise exception 'Sign in with Microsoft, or with your authenticator code, to use this page'
      using errcode = '42501', hint = 'operator_sign_in';
  elsif v_access is distinct from 'ok' then
    raise exception 'Only ORMO''s operators can do this' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function private.assert_operator() from public, anon, authenticated;

-- 2. Claims: who decided, and whether the operators have been told ---------------------------------------
alter table private.nhs_claims
  add column decided_by uuid references public.profiles (id) on delete set null,
  add column note text check (length(note) <= 500),
  add column notified_at timestamptz,
  add column notify_attempts integer not null default 0,
  add column notify_tried_at timestamptz;
create index nhs_claims_decided_by_idx on private.nhs_claims (decided_by);

create function public.operator_nhs_claims()
returns table (id uuid, status text, nhs_key text, nhs_name text, directory_status text, successors text[],
               organisation_id uuid, organisation_name text, claimed_by_name text, claimed_by_email text,
               claimed_at timestamptz, decided_at timestamptz, note text,
               members integer, workspaces integer, writable boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_operator();
  return query
  select c.id, c.status, d.key, d.name, d.status,
         coalesce((select array_agg(s.name order by s.name) from private.nhs_directory s where s.key = any (d.successor_keys)), '{}'),
         o.id, o.name, p.display_name, u.email::text, c.claimed_at, c.decided_at, c.note,
         (select count(*)::integer from public.organisation_members m where m.organisation_id = o.id),
         (select count(*)::integer from public.workspaces w where w.organisation_id = o.id and w.archived_at is null),
         private.organisation_is_writable(o.id)
  from private.nhs_claims c
  join private.nhs_directory d on d.key = c.nhs_key
  join public.organisations o on o.id = c.organisation_id
  left join public.profiles p on p.id = c.claimed_by
  left join auth.users u on u.id = c.claimed_by
  order by (c.status = 'unconfirmed') desc, c.claimed_at desc;
end;
$$;
revoke execute on function public.operator_nhs_claims() from public, anon;
grant execute on function public.operator_nhs_claims() to authenticated;

-- confirm: this is the right organisation (also puts a released claim back, if its place is still free).
-- release: unlink it; someone else can then be the first. Nothing is deleted.
-- move: link it to another entry, after a merger or when the wrong one was picked. Counts as confirmed.
create function public.operator_decide_nhs_claim(p_claim_id uuid, p_decision text, p_nhs_key text default null,
                                                 p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claim private.nhs_claims;
  v_key text;
begin
  perform private.assert_operator();
  if p_decision is null or p_decision not in ('confirm', 'release', 'move') then
    raise exception 'Choose confirm, release or move' using errcode = '22023';
  end if;
  if length(p_note) > 500 then
    raise exception 'Keep the note under 500 characters' using errcode = '22023';
  end if;
  select * into v_claim from private.nhs_claims c where c.id = p_claim_id for update;
  if not found then
    raise exception 'That claim no longer exists' using errcode = 'P0002';
  end if;
  if p_decision <> 'confirm' and v_claim.status = 'released' then
    raise exception 'That claim has already been released' using errcode = 'P0001', hint = 'nhs_claim_released';
  end if;
  v_key := v_claim.nhs_key;

  if p_decision = 'move' then
    -- The same lock as create_nhs_organisation, so nobody can become the first at the same moment.
    select d.key into v_key from private.nhs_directory d where d.key = p_nhs_key and d.status = 'open' for update;
    if not found then
      raise exception 'That NHS organisation isn''t in the list' using errcode = 'P0002', hint = 'nhs_org_unknown';
    end if;
  elsif p_decision = 'confirm' then
    perform 1 from private.nhs_directory d where d.key = v_key for update;
  end if;
  if p_decision <> 'release' and exists (
    select 1 from private.nhs_claims c
    where c.id <> v_claim.id and c.status <> 'released'
      and (c.nhs_key = v_key or c.organisation_id = v_claim.organisation_id)
  ) then
    raise exception 'Another organisation already holds that place. Release it first.'
      using errcode = 'P0001', hint = 'nhs_place_taken';
  end if;

  update private.nhs_claims c
     set status = case when p_decision = 'release' then 'released' else 'confirmed' end,
         nhs_key = v_key, decided_at = now(), decided_by = (select auth.uid()),
         note = coalesce(nullif(btrim(p_note), ''), c.note),
         notified_at = coalesce(c.notified_at, now())  -- decided, so no email is needed any more
   where c.id = v_claim.id;
  perform private.write_audit(v_claim.organisation_id, 'update', 'organisations', v_claim.organisation_id,
    jsonb_strip_nulls(jsonb_build_object(
      'event', 'nhs.claim_' || case p_decision when 'confirm' then 'confirmed' when 'release' then 'released' else 'moved' end,
      'nhs_key', v_key, 'from_nhs_key', case when p_decision = 'move' then v_claim.nhs_key end)));
end;
$$;
revoke execute on function public.operator_decide_nhs_claim(uuid, text, text, text) from public, anon;
grant execute on function public.operator_decide_nhs_claim(uuid, text, text, text) to authenticated;

-- 3. The monthly check of the NHS register ----------------------------------------------------------------
create table private.nhs_directory_checks (
  id uuid primary key default gen_random_uuid(),
  ran_at timestamptz not null default now(),
  since date not null,
  changes jsonb not null default '[]' check (jsonb_typeof(changes) = 'array' and pg_column_size(changes) <= 262144),
  error text
);
create index nhs_directory_checks_ran_at_idx on private.nhs_directory_checks (ran_at desc);
alter table private.nhs_directory_checks enable row level security;
revoke all on private.nhs_directory_checks from public, anon, authenticated;
comment on table private.nhs_directory_checks is
  'GL-36: what the monthly check of the NHS register found. Reports only: the directory changes by migration.';

create function public.operator_nhs_checks()
returns table (ran_at timestamptz, since date, changes jsonb, error text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_operator();
  return query select k.ran_at, k.since, k.changes, k.error
               from private.nhs_directory_checks k order by k.ran_at desc limit 12;
end;
$$;
revoke execute on function public.operator_nhs_checks() from public, anon;
grant execute on function public.operator_nhs_checks() to authenticated;

-- Due from 08:00 London on the 1st, until it has succeeded that month. A failure is retried hourly, at
-- most five times that month.
create function private.nhs_check_due(p_now timestamptz default now())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with m as (select date_trunc('month', p_now at time zone 'Europe/London') at time zone 'Europe/London' as start)
  select p_now >= m.start + interval '8 hours'
     -- The directory was checked by hand when it was loaded, so the first check is the month after.
     and m.start > (select max(d.checked_at) from private.nhs_directory d)
     and not exists (select 1 from private.nhs_directory_checks k where k.ran_at >= m.start and k.error is null)
     and (select count(*) from private.nhs_directory_checks k where k.ran_at >= m.start) < 5
     and not exists (select 1 from private.nhs_directory_checks k where k.ran_at > p_now - interval '55 minutes')
  from m;
$$;
revoke execute on function private.nhs_check_due(timestamptz) from public, anon, authenticated;

-- 4. What the edge function nhs-operator reads and records (service role only) -------------------------------
-- Hands out each new claim at most five times, ten minutes or more apart; the email's own key stops a retry
-- being delivered twice.
create function public.nhs_operator_work()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_emails jsonb;
  v_claims jsonb;
begin
  select jsonb_agg(u.email order by u.email) into v_emails
  from private.platform_operators o
  join public.profiles p on p.id = o.profile_id and p.closed_at is null
  join auth.users u on u.id = o.profile_id and u.email_confirmed_at is not null;
  if v_emails is null then
    return jsonb_build_object('operators', '[]'::jsonb, 'claims', '[]'::jsonb, 'check', null);
  end if;

  with handed as (
    update private.nhs_claims c set notify_attempts = c.notify_attempts + 1, notify_tried_at = now()
    where c.id in (
      select n.id from private.nhs_claims n
      where n.notified_at is null and n.status = 'unconfirmed' and n.notify_attempts < 5
        and (n.notify_tried_at is null or n.notify_tried_at < now() - interval '10 minutes')
      order by n.claimed_at limit 20 for update skip locked)
    returning c.*
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', h.id, 'nhs_name', d.name, 'claimed_by_name', p.display_name, 'claimed_by_email', u.email,
           'claimed_at', h.claimed_at) order by h.claimed_at), '[]'::jsonb)
    into v_claims
  from handed h
  join private.nhs_directory d on d.key = h.nhs_key
  left join public.profiles p on p.id = h.claimed_by
  left join auth.users u on u.id = h.claimed_by;

  return jsonb_build_object('operators', v_emails, 'claims', v_claims, 'check',
    case when private.nhs_check_due() then jsonb_build_object(
      -- A day's overlap, so nothing falls between two checks.
      'since', coalesce((select max(k.ran_at)::date - 1 from private.nhs_directory_checks k where k.error is null),
                        (select max(d.checked_at) from private.nhs_directory d)),
      'organisations', (select jsonb_agg(jsonb_build_object('key', d.key, 'ods_code', d.ods_code, 'name', d.name,
                                                            'status', d.status) order by d.key)
                        from private.nhs_directory d where d.ods_code is not null)) end);
end;
$$;

create function public.mark_nhs_claim_notified(p_claim_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update private.nhs_claims set notified_at = now() where id = p_claim_id and notified_at is null;
$$;

create function public.record_nhs_directory_check(p_since date, p_changes jsonb, p_error text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.nhs_directory_checks (since, changes, error)
  values (p_since, coalesce(p_changes, '[]'::jsonb), left(nullif(btrim(p_error), ''), 1000));
$$;
revoke execute on function public.nhs_operator_work(), public.mark_nhs_claim_notified(uuid),
  public.record_nhs_directory_check(date, jsonb, text) from public, anon, authenticated;
grant execute on function public.nhs_operator_work(), public.mark_nhs_claim_notified(uuid),
  public.record_nhs_directory_check(date, jsonb, text) to service_role;

-- 5. The scheduled job ----------------------------------------------------------------------------------------
create function private.run_nhs_operator()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_key text;
  v_request bigint;
begin
  -- People who asked to join through the directory, when the organisation has since been released: withdraw
  -- the request, so they can find the right one. Done here because it is a system write: the operator
  -- isn't a member, and a lapsed organisation or one with sign-in rules would refuse theirs.
  with withdrawn as (
    update public.organisation_join_requests r set status = 'withdrawn'
    where r.status = 'pending' and r.nhs_key is not null
      and exists (select 1 from private.nhs_claims c where c.organisation_id = r.organisation_id)
      and not exists (select 1 from private.nhs_claims c
                      where c.organisation_id = r.organisation_id and c.status <> 'released')
    returning r.id, r.organisation_id
  )
  insert into public.audit_log (organisation_id, action, entity_table, entity_id, detail)
  select w.organisation_id, 'join_request.withdrawn', 'organisation_join_requests', w.id,
         jsonb_build_object('reason', 'nhs_claim_released')
  from withdrawn w;

  if not exists (select 1 from private.platform_operators) or not (
       private.nhs_check_due()
       or exists (select 1 from private.nhs_claims c
                  where c.notified_at is null and c.status = 'unconfirmed' and c.notify_attempts < 5)) then
    return null;
  end if;
  if to_regnamespace('net') is null or to_regclass('vault.decrypted_secrets') is null then
    return null;
  end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_url using 'nhs_operator_url';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_key using 'report_notify_service_key';
  if v_url is null or v_key is null then
    raise warning 'nhs-operator: Vault secrets nhs_operator_url / report_notify_service_key are not set';
    return null;
  end if;
  execute 'select net.http_post(url := $1, headers := $2, body := $3, timeout_milliseconds := 60000)'
    into v_request
    using v_url, jsonb_build_object('Authorization', 'Bearer ' || v_key, 'Content-Type', 'application/json'), '{}'::jsonb;
  return v_request;
end;
$$;
revoke execute on function private.run_nhs_operator() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('vpmo-nhs-operator', '*/15 * * * *', 'select private.run_nhs_operator()');
  end if;
end $$;

-- 6. Official codes that were missing: read from the NHS register (ODS) by name on 26/12/2026 ------------------
-- Only Scotland's seven national bodies still have none. The keys don't change, so nothing that points at them does either.
update private.nhs_directory d set ods_code = v.code
from (values
  ('ENG-NHS-BLOOD-AND-TRANSPLANT', 'T1460'), ('ENG-NHS-BUSINESS-SERVICES-AUTHORITY', 'T1450'),
  ('ENG-NHS-COUNTER-FRAUD-AUTHORITY', 'T1540'), ('ENG-NHS-RESOLUTION', 'T1150'),
  ('WAL-BETSI-CADWALADR', '7A1'), ('WAL-HYWEL-DDA', '7A2'), ('WAL-SWANSEA-BAY', '7A3'),
  ('WAL-CARDIFF-AND-VALE', '7A4'), ('WAL-CWM-TAF-MORGANNWG', '7A5'), ('WAL-ANEURIN-BEVAN', '7A6'),
  ('WAL-POWYS', '7A7'), ('WAL-DIGITAL-HEALTH-AND-CARE-WALES', 'L5X6M'),
  ('WAL-HEALTH-EDUCATION-AND-IMPROVEMENT-WALES', 'T1530'),
  ('NIR-BELFAST', 'ZT001'), ('NIR-NORTHERN', 'ZT002'), ('NIR-SOUTHERN', 'ZT003'),
  ('NIR-SOUTH-EASTERN', 'ZT004'), ('NIR-WESTERN', 'ZT005'), ('NIR-AMBULANCE', 'Z1990'),
  ('SCT-AYRSHIRE-AND-ARRAN', 'SA9'), ('SCT-BORDERS', 'SB9'), ('SCT-FIFE', 'SF9'),
  ('SCT-GREATER-GLASGOW-AND-CLYDE', 'SG9'), ('SCT-HIGHLAND', 'SH9'), ('SCT-LANARKSHIRE', 'SL9'),
  ('SCT-GRAMPIAN', 'SN9'), ('SCT-ORKNEY', 'SR9'), ('SCT-LOTHIAN', 'SS9'), ('SCT-TAYSIDE', 'ST9'),
  ('SCT-FORTH-VALLEY', 'SV9'), ('SCT-WESTERN-ISLES', 'SW9'), ('SCT-DUMFRIES-AND-GALLOWAY', 'SY9'),
  ('SCT-SHETLAND', 'SZ9')
) v (key, code)
where d.key = v.key and d.ods_code is null;

-- 7. Mergers ------------------------------------------------------------------------------------------------------
-- Used by a later directory migration: marks an entry closed, with the entries that replace it. People stop
-- finding it at sign-up; an ORMO organisation linked to it carries on, and its admins see a notice until the
-- operator moves the link.
create function private.close_nhs_organisation(p_key text, p_successor_keys text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_key = any (coalesce(p_successor_keys, '{}')) or exists (
    select 1 from unnest(coalesce(p_successor_keys, '{}')) k
    where not exists (select 1 from private.nhs_directory d where d.key = k and d.status = 'open')) then
    raise exception 'Every successor must be another open entry in the directory' using errcode = '22023';
  end if;
  update private.nhs_directory d
     set status = 'closed', successor_keys = coalesce(p_successor_keys, '{}'), checked_at = current_date
   where d.key = p_key;
  if not found then
    raise exception 'No NHS organisation with key %', p_key using errcode = 'P0002';
  end if;
end;
$$;
revoke execute on function private.close_nhs_organisation(text, text[]) from public, anon, authenticated;

-- For the banner: the organisation's admins only. No row when there is nothing to say.
create function public.nhs_merger_notice(p_organisation_id uuid)
returns table (nhs_name text, successors text[])
language sql
stable
security definer
set search_path = ''
as $$
  select d.name,
         coalesce((select array_agg(s.name order by s.name) from private.nhs_directory s where s.key = any (d.successor_keys)), '{}')
  from private.nhs_claims c
  join private.nhs_directory d on d.key = c.nhs_key and d.status = 'closed'
  where c.organisation_id = p_organisation_id and c.status <> 'released'
    and p_organisation_id = any ((select private.my_org_ids('admin'))::uuid[]);
$$;
revoke execute on function public.nhs_merger_notice(uuid) from public, anon;
grant execute on function public.nhs_merger_notice(uuid) to authenticated;

-- Set-up for this project only (not in the migration) ---------------------------------------------------------
-- The operator: Chris's originoverthrow.co.uk account, which signs in with Microsoft. Emails go to that address.
insert into private.platform_operators (profile_id, note)
select p.id, 'Chris McDonald' from public.profiles p where p.id = '68bac864-1b40-4c16-897b-fbafaebc9396'
on conflict (profile_id) do nothing;

-- Where the scheduled job finds the edge function (an address, not a password).
select vault.create_secret('https://xvdlmtkzfmbcegkmampz.supabase.co/functions/v1/nhs-operator', 'nhs_operator_url')
where not exists (select 1 from vault.secrets where name = 'nhs_operator_url');

-- Record it in the migration history, as the repo's file.
insert into supabase_migrations.schema_migrations (version, name)
values ('20261226210000', 'gl_36_nhs_claims')
on conflict (version) do nothing;

commit;

-- After it commits, run this check.
select 'operators' as check, count(*)::text as result from private.platform_operators
union all select 'entries without a code', count(*)::text from private.nhs_directory where ods_code is null
union all select 'NHS organisations', count(*)::text from private.nhs_directory
union all select 'scheduled job', count(*)::text from cron.job where jobname = 'vpmo-nhs-operator'
union all select 'function address', count(*)::text from vault.secrets where name = 'nhs_operator_url'
union all select 'new public functions', count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('nhs_operator_access', 'operator_nhs_claims', 'operator_decide_nhs_claim',
   'operator_nhs_checks', 'nhs_merger_notice', 'nhs_operator_work', 'mark_nhs_claim_notified', 'record_nhs_directory_check')
union all select 'anon can run any of them', bool_or(has_function_privilege('anon', p.oid, 'execute'))::text
 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('nhs_operator_access', 'operator_nhs_claims', 'operator_decide_nhs_claim',
   'operator_nhs_checks', 'nhs_merger_notice', 'nhs_operator_work', 'mark_nhs_claim_notified', 'record_nhs_directory_check')
union all select 'history row', count(*)::text from supabase_migrations.schema_migrations where version = '20261226210000';
-- Expected: operators 1, entries without a code 7, NHS organisations 284, scheduled job 1, function address 1,
-- new public functions 8, anon false, history row 1.
