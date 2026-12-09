-- Invitation address clarity (09/12/2026). Proposal: not applied.
--
-- Problem: the invitation page showed only "Sent to e•••@dundee.ac.uk". A Dundee user invited
-- as ebotes001@ created their account as ebotes@ (both fit the hint), so accept_invite refused
-- the address and they were left with no organisation.
--
-- Change: get_invite_preview also returns the invited address in full ('email'), only while the
-- invitation is still open (status 'valid'). The page can then say exactly which address to
-- use, and the sign-up form opened from an invitation fills it in and warns if it's changed.
--
-- Why the full address is safe to show: the preview needs the invitation token, which only the
-- email sent to that address carries. Whoever holds the link already has the address it was sent
-- to. Accepted, revoked and expired invitations keep returning the hint only. accept_invite is
-- unchanged: it still checks the signed-in address against the invitation.
--
-- Same function, same signature and grants (anon and authenticated may execute, as today);
-- only the returned object gains one key. Not destructive.

create or replace function public.get_invite_preview(p_token text)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare
  v_inv public.organisation_invites;
  v_org text;
  v_inviter text;
  v_my_email text;
  v_confirmed boolean;
  v_status text;
begin
  if p_token is null or length(p_token) not between 32 and 128 then
    return jsonb_build_object('status', 'not_found');
  end if;
  select * into v_inv from public.organisation_invites i
  where i.token_hash = sha256(convert_to(p_token, 'UTF8'));
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;
  select o.name into v_org from public.organisations o where o.id = v_inv.organisation_id;
  select p.display_name into v_inviter from public.profiles p where p.id = v_inv.invited_by;
  select e.email, e.confirmed into v_my_email, v_confirmed from private.auth_email() e;
  v_status := case
    when v_inv.accepted_at is not null then 'accepted'
    when v_inv.revoked_at is not null then 'revoked'
    when v_inv.expires_at <= now() then 'expired'
    else 'valid' end;
  return jsonb_build_object(
    'status', v_status,
    'organisation_name', v_org,
    'role', v_inv.role,
    'inviter_name', v_inviter,
    'email_hint', left(v_inv.email, 1) || '•••@' || private.email_domain(v_inv.email),
    -- The invited address in full, only while the invitation can still be accepted.
    'email', case when v_status = 'valid' then v_inv.email end,
    'expires_at', v_inv.expires_at,
    'accepted_by_me', v_inv.accepted_by is not null and v_inv.accepted_by = (select auth.uid()),
    'email_matches', case when v_my_email is null then null else v_my_email = v_inv.email end,
    'email_confirmed', v_confirmed);
end;
$function$;
