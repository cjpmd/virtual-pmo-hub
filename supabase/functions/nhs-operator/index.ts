// GL-36: tells ORMO's operators about new NHS claims, and once a month checks the NHS register for
// changes. Service role only: called by the pg_cron job vpmo-nhs-operator (migration
// 20261226210000_gl_36_nhs_claims) when there is something to do.
// {"test": true} only reads the register for the last 30 days and says how many changes it saw: it sends
// and records nothing.
// Secrets: RESEND_API_KEY, RESEND_FROM, APP_URL.
import { APP_URL, adminClient, json, serve } from "../_shared/http.ts";
import { sendEmail } from "../_shared/email.ts";
import { runNhsOperator } from "../_shared/nhs-operator.ts";
import { registerChanges } from "../_shared/nhs-register.ts";
import { isServiceRoleRequest } from "../_shared/service-role.ts";

serve("nhs-operator", async (req) => {
  // verify_jwt is on: the gateway checked the signature; this checks it is the service role.
  if (!isServiceRoleRequest(req.headers.get("Authorization"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")))
    return json({ error: "Service role only." }, 403);
  const body = await req.json().catch(() => ({}));
  if (body?.test === true) {
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
    const changes = await registerChanges([], since);
    return json({ test: true, since, unlisted: changes.length });
  }
  const admin = adminClient();
  const configured = Boolean(Deno.env.get("RESEND_API_KEY") && Deno.env.get("RESEND_FROM"));
  const result = await runNhsOperator({
    client: { rpc: (fn, args) => admin.rpc(fn, args) },
    appUrl: APP_URL,
    send: configured ? sendEmail : null,
    changesSince: (directory, since) => registerChanges(directory, since),
  });
  console.log("nhs-operator", result);
  return json(result);
});
