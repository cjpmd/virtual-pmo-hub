-- GL-27: identity hardening. Applied by Claude after local tests (approved 07/12/2026).
--
-- profiles.email could be changed by its owner (authenticated had table-wide UPDATE on profiles).
-- private.link_profile_to_resource matches a new member to an existing resource by profiles.email,
-- so someone could set their profile email to a colleague's address and be linked to that
-- colleague's resource (their assignments, forum roles and the report access that follows).
-- The email column is now written only by private.sync_profile_email (from auth.users, after
-- Supabase Auth has confirmed the address). People keep updating what the app lets them change.
--
-- Checked 07/12/2026: the app updates only display_name (Settings › Account) and
-- last_organisation_id (organisation switcher); preferences go through set_my_notification_preferences;
-- updated_at is set by trigger. accept_invite, find_joinable_organisations and the join-request
-- checks already read auth.users.email (confirmed) through private.auth_email().

revoke update on public.profiles from authenticated;
grant update (display_name, avatar_path, last_organisation_id, preferences) on public.profiles to authenticated;
