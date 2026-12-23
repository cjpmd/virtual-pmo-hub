-- RUNBOOK (23/12/2026): let admins delete an empty workspace that has had members. Not applied:
-- run it in the Supabase SQL editor. Same SQL as migration 20261223160000_delete_used_workspace.
--
-- Additive: one new function and one new trigger; nothing is dropped or deleted when you run it.
-- The function contains a DELETE, which runs only when an admin deletes a workspace: it removes
-- that workspace's memberships, which already go with it today.

-- The problem: audit_log.workspace_id references workspaces with no delete action, and adding or
-- removing a member writes an audit row. So a workspace that ever had a member could never be
-- deleted, even when empty, and Settings said it "still holds records".
--
-- The fix: a BEFORE DELETE trigger on workspaces. It removes the memberships first (they already
-- cascade, but later, writing audit rows for a workspace that is gone), then moves the workspace's
-- audit rows to the organisation, keeping the workspace's id and name in detail.workspace. No audit
-- row is deleted. It also records the deletion itself, which wasn't audited before.
--
-- Unchanged: a workspace holding anything else is still refused by its own foreign keys, and the
-- whole statement, this trigger's work included, rolls back. Who may delete is still decided by
-- RLS and workspace_lifecycle_guard (which runs first, by name). Audit rows without a workspace
-- are read by organisation PMO and admins.
create or replace function private.release_workspace_audit()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if private.in_purge() then return old; end if;  -- GL-11: the purge handles its own rows
  delete from public.workspace_members where workspace_id = old.id;
  update public.audit_log
     set workspace_id = null,
         detail = detail || jsonb_build_object('workspace', jsonb_build_object('id', old.id, 'name', old.name))
   where workspace_id = old.id and organisation_id = old.organisation_id;
  perform private.write_audit(old.organisation_id, 'delete', 'workspaces', old.id,
    jsonb_build_object('row', to_jsonb(old)));
  return old;
end;
$$;
revoke execute on function private.release_workspace_audit() from public, anon, authenticated;

create or replace trigger workspaces_20_release_audit
  before delete on public.workspaces
  for each row execute function private.release_workspace_audit();

-- Check: one row, enabled ('O').
select tgname, tgenabled from pg_trigger where tgname = 'workspaces_20_release_audit';
