-- Demo: no real people's names or addresses (09/12/2026). Approved and applied 09/12/2026 as migration 20261209133602_demo_people_privacy.
--
-- The demo is public. The demo's resources (People, owners, assignees, forum chairs) include five
-- that name real people: four created automatically when the team joined the demo (named after
-- their sign-in addresses) and one sample person named "Chris McDonald". This renames them to
-- fictional people and gives them fictional addresses, in the demo organisation only. Data change
-- only (updates, nothing deleted); the records they own or are assigned to keep pointing at them.
-- The team's own accounts and their demo memberships are unchanged; guests already can't see
-- members' profiles (migration 20261209092555_demo_guest_access).

update public.resources r
   set name = v.name, email = v.email
  from (values
    ('a1ff5243-7a14-45fe-9a76-7af45b587c26'::uuid, 'Alex Morgan',  'alex.morgan@university.ac.uk'),
    ('d74d5d4c-84f0-469f-855d-1db57e9ab4cd'::uuid, 'Jordan Ellis', 'jordan.ellis@university.ac.uk'),
    ('454eaeb8-6083-45c4-af24-fed1913d19cf'::uuid, 'Sam Taylor',   'sam.taylor@university.ac.uk'),
    ('31b650cf-c67f-467e-9fa9-72efcecc136f'::uuid, 'Robin Hayes',  'robin.hayes@university.ac.uk'),
    ('6b5fc70f-1ce2-b791-5bb2-4db90fed2e32'::uuid, 'Callum Ross',  'callum.ross@university.ac.uk')
  ) as v(id, name, email)
 where r.id = v.id
   and r.organisation_id = (select o.id from public.organisations o where o.is_demo order by o.created_at limit 1);

-- ---------------------------------------------------------------------------------------------
-- Part 2 (added 09/12/2026, from Chris's screenshot): guests see the full member list.
-- Settings › Members reads public.list_organisation_members, a SECURITY DEFINER function that
-- returns every member's name and email to any member, so the guest rule on the
-- organisation_members policy (20261209092555) doesn't reach it. project_tier_history (also
-- definer) returns the name of whoever changed a project's tier. For a guest session:
-- list_organisation_members returns only their own row; project_tier_history leaves out who.
-- Both replaced with that one change each (definitions copied from production).

create or replace function public.list_organisation_members(p_organisation_id uuid)
returns table(profile_id uuid, display_name text, email text, role public.app_role, tier text,
              providers text[], joined_at timestamptz, last_sign_in_at timestamptz)
language sql stable security definer set search_path = '' as $function$
  select m.profile_id,
         p.display_name,
         coalesce(u.email, p.email),
         m.role,
         case when m.role = 'admin' then 'admin'
              when private.is_paid_member(m.organisation_id, m.profile_id) then 'member'
              else 'viewer' end,
         array(select jsonb_array_elements_text(coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb))),
         m.created_at,
         case when private.has_org_role(p_organisation_id, 'admin') then u.last_sign_in_at end
  from public.organisation_members m
  join public.profiles p on p.id = m.profile_id
  left join auth.users u on u.id = m.profile_id
  where m.organisation_id = p_organisation_id
    and p_organisation_id = any (private.my_org_ids())
    and (not private.is_guest_session() or m.profile_id = (select auth.uid()))  -- demo guests: only themselves
  order by lower(p.display_name);
$function$;

create or replace function public.project_tier_history(p_project uuid)
returns table(changed_at timestamptz, from_tier public.project_tier, to_tier public.project_tier,
              reason text, changed_by text)
language sql stable security definer set search_path = '' as $function$
  select a.created_at,
         (a.detail -> 'tier' ->> 'from')::public.project_tier,
         (a.detail -> 'tier' ->> 'to')::public.project_tier,
         nullif(a.detail ->> 'reason', ''),
         case when private.is_guest_session() then null else pr.display_name end  -- demo guests: no names
  from public.projects p
  join public.audit_log a
    on a.entity_table = 'projects' and a.entity_id = p.id and a.action = 'update'
   and a.detail ? 'tier'
  left join public.profiles pr on pr.id = a.actor_id
  where p.id = p_project
    and private.is_workspace_member(p.workspace_id)
  order by a.created_at desc;
$function$;
