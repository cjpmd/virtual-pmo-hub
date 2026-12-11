// GL-32. Emails a person that their request to join an organisation was approved. The admin's app
// calls this straight after approving (decide_join_request or approve_join_request_new_workspace).
// claim_join_approval_notification (service role) succeeds only for an admin of the request's
// organisation, within a day of the approval, and only once, so the person is emailed at most once.
// Addresses Resend last reported as bounced or suppressed are skipped (private.email_bounced).
// Secrets: RESEND_API_KEY, RESEND_FROM, APP_URL. SUPABASE_* are provided by the platform.
import { APP_URL, UUID, adminClient, json, serve, signedIn } from "../_shared/http.ts";
import { sendEmail } from "../_shared/email.ts";
import { joinApprovedEmail } from "../_shared/email-templates.ts";

type Claim = {
  organisation_name: string;
  requester_name: string | null;
  requester_email: string;
  email_bounced: boolean;
  role: string;
  approved_by: string | null;
  new_workspace_name: string | null;
  workspace_names: string[];
};

serve("notify-join-approved", async (req) => {
  const caller = await signedIn(req);
  if (!caller) return json({ error: "Sign in again." }, 401);
  const body = await req.json().catch(() => ({}));
  const requestId = String(body.requestId ?? "");
  if (!UUID.test(requestId)) return json({ error: "Invalid request." }, 400);

  const { data, error } = await adminClient().rpc("claim_join_approval_notification", {
    p_request_id: requestId,
    p_actor: caller.user.id,
  });
  if (error) {
    console.error("notify-join-approved: claim", error);
    return json({ error: "Couldn't email the person." }, 500);
  }
  const claim = data as Claim | null;
  if (!claim) return json({ notified: 0, alreadyNotified: true });
  if (claim.email_bounced) return json({ notified: 0, skipped: "bounced" });

  const email = joinApprovedEmail({
    organisationName: claim.organisation_name,
    requesterName: claim.requester_name,
    role: claim.role,
    approvedBy: claim.approved_by,
    newWorkspaceName: claim.new_workspace_name,
    workspaceNames: claim.workspace_names ?? [],
    link: `${APP_URL}/login?next=${encodeURIComponent("/portfolio")}`,
  });
  const { error: sendError } = await sendEmail({
    to: claim.requester_email,
    ...email,
    idempotencyKey: `join-approved/${requestId}`,
    tags: [{ name: "type", value: "join-approved" }],
  });
  if (sendError) return json({ notified: 0, error: "Couldn't send the email." }, 502);
  return json({ notified: 1 });
});
