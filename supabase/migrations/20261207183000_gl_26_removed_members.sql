-- GL-26: removing a member stops all of their access at once. Applied by Claude after local tests
-- (approved 07/12/2026).
--
-- Found by supabase/tests/removed_member.sql: a few rules grant access by ownership alone, without
-- checking the person is still a member. After removal:
--   - a report's creator could still read the report and its published snapshots (can_view_report,
--     and can_edit_report for their drafts);
--   - a project request's author could start a business case for it (my_authored_request_ids);
--   - an uploader could delete their unfinished uploads (my_incomplete_document_ids);
--   - an owner could edit or delete their own dashboards and saved views, and remove favourites.
-- Each now also requires current membership. my_org_ids / my_workspace_ids carry GL-23 and GL-24's
-- access rules, so the creator branch of the report checks no longer needs its own copy of them.
-- Functions are their live definitions (07/12/2026) with only the marked change; policies keep their
-- existing condition and add "and still a member of the row's organisation". Nothing is dropped.

CREATE OR REPLACE FUNCTION private.can_edit_report(p_report uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((
    select r.status in ('draft', 'in_review') and (
      (r.workspace_id is null and r.organisation_id = any (private.my_org_ids('pmo')))
      or r.workspace_id = any (private.my_workspace_ids('pmo'))
      or (r.forum_id is not null and private.forum_role_of(r.forum_id) in ('chair', 'secretary'))
      or (r.status = 'draft' and r.created_by = (select auth.uid())
          and r.organisation_id = any (private.my_org_ids())))  -- GL-26: still a member (GL-23's rules come with my_org_ids)
    from public.reports r where r.id = p_report), false);
$function$
;
CREATE OR REPLACE FUNCTION private.can_view_report(p_report uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r record;
  mine uuid[];
begin
  select rep.id, rep.organisation_id, rep.workspace_id, rep.forum_id, rep.status, rep.created_by, rep.scope_type, rep.scope_entity_id,
    f.published_pack_visibility
    into r from public.reports rep left join public.forums f on f.id = rep.forum_id where rep.id = p_report;
  if r.id is null then return false; end if;
  if (r.workspace_id is null and r.organisation_id = any (private.my_org_ids('pmo')))
    or r.workspace_id = any (private.my_workspace_ids('pmo')) then return true; end if;
  if r.forum_id is not null and private.forum_role_of(r.forum_id) in ('chair', 'secretary') then return true; end if;
  if r.created_by = (select auth.uid()) and r.organisation_id = any (private.my_org_ids()) then return true; end if;  -- GL-26: still a member (GL-23's rules come with my_org_ids)
  if r.status in ('draft', 'in_review', 'approved') then
    return private.can_edit_report(p_report);
  end if;
  -- published / withdrawn
  mine := private.my_org_ids();
  if r.forum_id is not null then
    if private.forum_role_of(r.forum_id) is not null then return true; end if;
    if r.published_pack_visibility = 'organisation' and r.organisation_id = any (mine) then return true; end if;
  end if;
  return exists (
    select 1 from public.entity_shares s
    where s.partner_organisation_id = any (mine)
      and ((s.entity_type = 'report' and s.entity_id = r.id)
        or (s.entity_type = 'forum' and s.entity_id = r.forum_id)
        or (s.entity_type = r.scope_type and s.entity_id = r.scope_entity_id)));
end;
$function$
;
CREATE OR REPLACE FUNCTION private.my_authored_request_ids()
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(array_agg(r.id), '{}')
  from public.project_requests r
  where (r.created_by = (select auth.uid()) or r.requester_id = any (private.my_resource_ids()))
    and r.workspace_id = any (private.my_workspace_ids())  -- GL-26: still a member
    and private.workspace_is_active(r.workspace_id);
$function$
;
CREATE OR REPLACE FUNCTION private.my_incomplete_document_ids()
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(array_agg(d.id), '{}')
  from public.documents d
  where d.uploaded_by = (select auth.uid())
    and d.workspace_id = any (private.my_workspace_ids())  -- GL-26: still a member
    and not exists (select 1 from storage.objects o where o.bucket_id = 'documents' and o.name = d.storage_path);
$function$
;

-- dashboards_delete
alter policy dashboards_delete on public.dashboards
  using ((((owner_id = ( SELECT auth.uid() AS uid)) OR (is_shared AND
CASE
    WHEN (workspace_id IS NULL) THEN (organisation_id = ANY (( SELECT private.my_org_ids('pmo'::app_role) AS my_org_ids)::uuid[]))
    ELSE (workspace_id = ANY (( SELECT private.my_workspace_ids('pmo'::app_role) AS my_workspace_ids)::uuid[]))
END))) and organisation_id = any ((select private.my_org_ids())::uuid[]));
-- dashboards_update
alter policy dashboards_update on public.dashboards
  using ((((owner_id = ( SELECT auth.uid() AS uid)) OR (is_shared AND
CASE
    WHEN (workspace_id IS NULL) THEN (organisation_id = ANY (( SELECT private.my_org_ids('pmo'::app_role) AS my_org_ids)::uuid[]))
    ELSE (workspace_id = ANY (( SELECT private.my_workspace_ids('pmo'::app_role) AS my_workspace_ids)::uuid[]))
END))) and organisation_id = any ((select private.my_org_ids())::uuid[]))
  with check (((((owner_id = ( SELECT auth.uid() AS uid)) OR (is_shared AND
CASE
    WHEN (workspace_id IS NULL) THEN (organisation_id = ANY (( SELECT private.my_org_ids('pmo'::app_role) AS my_org_ids)::uuid[]))
    ELSE (workspace_id = ANY (( SELECT private.my_workspace_ids('pmo'::app_role) AS my_workspace_ids)::uuid[]))
END)) AND ((NOT is_shared) OR ( SELECT private.is_paid_member(dashboards.organisation_id, ( SELECT auth.uid() AS uid)) AS is_paid_member)))) and organisation_id = any ((select private.my_org_ids())::uuid[]));
-- saved_views_delete
alter policy saved_views_delete on public.saved_views
  using (((((owner_id = ( SELECT auth.uid() AS uid)) AND (NOT (is_shared AND is_default))) OR (is_shared AND
CASE
    WHEN (workspace_id IS NULL) THEN (organisation_id = ANY (( SELECT private.my_org_ids('pmo'::app_role) AS my_org_ids)::uuid[]))
    ELSE (workspace_id = ANY (( SELECT private.my_workspace_ids('pmo'::app_role) AS my_workspace_ids)::uuid[]))
END))) and organisation_id = any ((select private.my_org_ids())::uuid[]));
-- saved_views_update
alter policy saved_views_update on public.saved_views
  using (((((owner_id = ( SELECT auth.uid() AS uid)) AND (NOT (is_shared AND is_default))) OR (is_shared AND
CASE
    WHEN (workspace_id IS NULL) THEN (organisation_id = ANY (( SELECT private.my_org_ids('pmo'::app_role) AS my_org_ids)::uuid[]))
    ELSE (workspace_id = ANY (( SELECT private.my_workspace_ids('pmo'::app_role) AS my_workspace_ids)::uuid[]))
END))) and organisation_id = any ((select private.my_org_ids())::uuid[]))
  with check (((((owner_id = ( SELECT auth.uid() AS uid)) OR is_shared) AND (((NOT is_shared) AND (owner_id = ( SELECT auth.uid() AS uid))) OR ((NOT is_default) AND (owner_id = ( SELECT auth.uid() AS uid))) OR
CASE
    WHEN (workspace_id IS NULL) THEN (organisation_id = ANY (( SELECT private.my_org_ids('pmo'::app_role) AS my_org_ids)::uuid[]))
    ELSE (workspace_id = ANY (( SELECT private.my_workspace_ids('pmo'::app_role) AS my_workspace_ids)::uuid[]))
END) AND ((NOT is_shared) OR ( SELECT private.is_paid_member(saved_views.organisation_id, ( SELECT auth.uid() AS uid)) AS is_paid_member)))) and organisation_id = any ((select private.my_org_ids())::uuid[]));
-- user_favourites_delete
alter policy user_favourites_delete on public.user_favourites
  using (((profile_id = ( SELECT auth.uid() AS uid))) and organisation_id = any ((select private.my_org_ids())::uuid[]));