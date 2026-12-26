// GL-36: emails ORMO's operators about new NHS claims and about changes in the NHS register. Drains
// nhs_operator_work(), which decides what is due. Plain TypeScript, unit-tested with stubs.
//   * Each email has its own key, so a retry can't deliver it twice.
//   * The register check only reports. The directory changes by a reviewed migration.
import { escapeHtml, type EmailMessage, type EmailResult } from "./email.ts";
import { layout, longDate } from "./email-templates.ts";
import type { DirectoryEntry, RegisterChange } from "./nhs-register.ts";

export interface NhsClaimNotice {
  id: string;
  nhs_name: string;
  claimed_by_name: string | null;
  claimed_by_email: string | null;
  claimed_at: string;
}
export interface OperatorWork {
  operators: string[];
  claims: NhsClaimNotice[];
  check: { since: string; organisations: DirectoryEntry[] } | null;
}
export interface OperatorRpc {
  rpc: (
    fn: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
}
type Rendered = { subject: string; html: string; text: string };

const FOOTER = "You received this because you are an operator of ORMO PMO.";
export const operatorLink = (appUrl: string) => `${appUrl.replace(/\/$/, "")}/operator`;

const plain = (paragraphs: string[], link: string) => [...paragraphs, link, FOOTER].join("\n\n");

export function claimEmail(claim: NhsClaimNotice, appUrl: string): Rendered {
  const who = claim.claimed_by_name?.trim() || claim.claimed_by_email || "Someone";
  const address = claim.claimed_by_email && claim.claimed_by_email !== who ? ` (${claim.claimed_by_email})` : "";
  const lines = [
    `${who}${address} set up ${claim.nhs_name} on ${longDate(claim.claimed_at)}. They're the first person from there and are its admin.`,
    "An NHS email address doesn't show where someone works. Check they work there, then confirm the claim. If they don't, release it so the right person can set it up.",
    "They can use ORMO while you check.",
  ];
  const link = operatorLink(appUrl);
  return {
    subject: `Check who set up ${claim.nhs_name}`,
    html: layout(lines[0]!, "A new NHS organisation to check", lines.map(escapeHtml), { label: "Review the claim", url: link }, FOOTER),
    text: plain(lines, link),
  };
}

export function changeLine(change: RegisterChange): string {
  const ours = change.our_name ?? change.register_name;
  const code = `(${change.ods_code})`;
  switch (change.kind) {
    case "merged":
      return `${ours} ${code} is replaced by ${change.successor_name ?? change.successor_code}${change.from ? ` from ${longDate(change.from)}` : ""}.`;
    case "closed":
      return `${ours} ${code} is marked closed.`;
    case "renamed":
      return `${ours} ${code} is now called ${change.register_name}.`;
    case "new":
      return `${change.register_name} ${code} isn't in our list.`;
  }
}

export function changesEmail(changes: RegisterChange[], appUrl: string): Rendered {
  const count = `${changes.length} ${changes.length === 1 ? "change" : "changes"}`;
  const intro = "The monthly check of the NHS register found these differences from our list:";
  const outro = "Nothing has changed in ORMO. Ask Claude to update the NHS directory with the ones that are right.";
  const items = changes.map(changeLine);
  const link = operatorLink(appUrl);
  return {
    subject: `NHS register: ${count} to review`,
    html: layout(
      `${count} to review.`,
      "Changes in the NHS register",
      [
        intro,
        items.map((item) => `&bull; ${escapeHtml(item)}`).join("<br>"),
        escapeHtml(outro),
      ],
      { label: "See the check", url: link },
      FOOTER,
    ),
    text: plain([intro, items.map((item) => `- ${item}`).join("\n"), outro], link),
  };
}

export function checkFailedEmail(reason: string, appUrl: string): Rendered {
  const lines = [
    `This month's check of the NHS register didn't work: ${reason}.`,
    "It tries up to five times a month, an hour apart, so this may put itself right. The operator page shows whether a later try worked.",
  ];
  const link = operatorLink(appUrl);
  return {
    subject: "The NHS register check didn't work",
    html: layout(lines[0]!, "The NHS register check didn't work", lines.map(escapeHtml), { label: "See the check", url: link }, FOOTER),
    text: plain(lines, link),
  };
}

export async function runNhsOperator(deps: {
  client: OperatorRpc;
  appUrl: string;
  /** Null without a Resend configuration: nothing is taken, so nothing uses up its tries. */
  send: ((message: EmailMessage) => Promise<EmailResult>) | null;
  changesSince: (directory: DirectoryEntry[], since: string) => Promise<RegisterChange[]>;
  now?: Date;
}) {
  const result = { claims: 0, emailed: 0, checked: false, changes: 0, error: null as string | null };
  const { client, appUrl, send } = deps;
  if (!send) return { ...result, error: "Email isn't configured" };
  const month = (deps.now ?? new Date()).toISOString().slice(0, 7);

  const { data, error } = await client.rpc("nhs_operator_work");
  if (error) throw new Error(error.message);
  const work = data as OperatorWork;

  /** To every operator, one email each. True when at least one was accepted. */
  const tell = async (email: Rendered, key: string, type: string) => {
    let accepted = false;
    for (const [index, to] of work.operators.entries()) {
      const { error: failed } = await send({
        to,
        ...email,
        idempotencyKey: `${key}/${index + 1}`,
        tags: [{ name: "type", value: type }],
      });
      if (!failed) accepted = true;
    }
    return accepted;
  };

  for (const claim of work.claims) {
    result.claims += 1;
    if (!(await tell(claimEmail(claim, appUrl), `nhs-claim/${claim.id}`, "nhs-claim"))) continue;
    result.emailed += 1;
    const marked = await client.rpc("mark_nhs_claim_notified", { p_claim_id: claim.id });
    if (marked.error) console.error("mark_nhs_claim_notified", marked.error);
  }

  if (work.check) {
    const { since, organisations } = work.check;
    let changes: RegisterChange[] = [];
    let problem: string | null = null;
    try {
      changes = await deps.changesSince(organisations, since);
      result.checked = true;
      if (changes.length && !(await tell(changesEmail(changes, appUrl), `nhs-register/${month}`, "nhs-register")))
        problem = "The changes couldn't be emailed";
    } catch (err) {
      problem = err instanceof Error ? err.message : String(err);
      await tell(checkFailedEmail(problem, appUrl), `nhs-register-failed/${month}`, "nhs-register");
    }
    result.changes = changes.length;
    result.error = problem;
    const recorded = await client.rpc("record_nhs_directory_check", {
      p_since: since,
      p_changes: changes,
      ...(problem ? { p_error: problem } : {}),
    });
    if (recorded.error) throw new Error(recorded.error.message);
  }
  return result;
}
