-- Demo: no real people's names or addresses (09/12/2026). PROPOSAL for Chris's approval; not applied.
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
