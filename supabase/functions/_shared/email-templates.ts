// Work package 2.1 emails: invitation and join request. Plain inline-styled HTML (email clients
// ignore stylesheets) plus a text version. Every value from the database is escaped. GL-6
// billing notices (billing-notices.ts) reuse layout. The button's label sits in a white span as
// well as the link's own colour: some clients (Outlook, link scanners' previews) repaint links in
// their link or visited colour, which left purple text on the blue button.
import { escapeHtml } from "./email.ts";

type Rendered = { subject: string; html: string; text: string };

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  pmo: "PMO",
  manager: "Manager",
  contributor: "Contributor",
  viewer: "Viewer (free, read-only)",
};
export const roleLabel = (role: string) => ROLE_LABELS[role] ?? role;

/** "5 November 2026", in UK time. */
export const longDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/London",
  }).format(new Date(iso));

export function layout(
  preheader: string,
  heading: string,
  paragraphs: string[],
  button: { label: string; url: string },
  footer: string,
) {
  const body = paragraphs
    .map(
      (p) => `<p style="margin:0 0 16px;font-size:16px;line-height:24px;color:#1f2933;">${p}</p>`,
    )
    .join("");
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(heading)}</title></head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:8px;">
<tr><td style="padding:24px 32px 0;font-size:14px;font-weight:700;letter-spacing:0.04em;color:#334e68;">ORMO PMO</td></tr>
<tr><td style="padding:16px 32px 8px;">
<h1 style="margin:0 0 16px;font-size:22px;line-height:30px;color:#102a43;">${escapeHtml(heading)}</h1>
${body}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;"><tr>
<td bgcolor="#1f4e8c" style="border-radius:6px;background:#1f4e8c;"><a href="${escapeHtml(button.url)}" target="_blank" style="display:inline-block;padding:12px 22px;border:1px solid #1f4e8c;border-radius:6px;font-size:16px;font-weight:600;line-height:20px;color:#ffffff !important;text-decoration:none;"><span style="color:#ffffff;">${escapeHtml(button.label)}</span></a></td>
</tr></table>
<p style="margin:0 0 16px;font-size:13px;line-height:20px;color:#52606d;">If the button doesn't work, copy this link into your browser:<br><a href="${escapeHtml(button.url)}" style="color:#1f4e8c;word-break:break-all;">${escapeHtml(button.url)}</a></p>
</td></tr>
<tr><td style="padding:16px 32px 24px;border-top:1px solid #e4e7eb;font-size:12px;line-height:18px;color:#7b8794;">${footer}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

export function inviteEmail(input: {
  organisationName: string;
  inviterName: string | null;
  role: string;
  link: string;
  expiresAt: string;
}): Rendered {
  const org = input.organisationName;
  const inviter = input.inviterName?.trim() || "An admin";
  const role = roleLabel(input.role);
  const expires = longDate(input.expiresAt);
  const subject = `${inviter} invited you to ${org} on ORMO PMO`;
  const html = layout(
    `Join ${org} on ORMO PMO as ${role}. The invitation expires on ${expires}.`,
    `Join ${org} on ORMO PMO`,
    [
      `${escapeHtml(inviter)} has invited you to join <strong>${escapeHtml(org)}</strong> on ORMO PMO as <strong>${escapeHtml(role)}</strong>.`,
      `Accept with this email address. You can sign in with Microsoft or with an email and password, or create an account if you don't have one.`,
      `This invitation expires on <strong>${escapeHtml(expires)}</strong> and can be used once.`,
    ],
    { label: "Accept invitation", url: input.link },
    `You received this because someone at ${escapeHtml(org)} invited this address to ORMO PMO. If you weren't expecting it, you can ignore this email: nothing happens unless you accept.`,
  );
  const text = [
    `${inviter} has invited you to join ${org} on ORMO PMO as ${role}.`,
    "",
    "Accept the invitation:",
    input.link,
    "",
    "Accept with this email address. You can sign in with Microsoft or with an email and password, or create an account if you don't have one.",
    `This invitation expires on ${expires} and can be used once.`,
    "",
    "If you weren't expecting this, you can ignore this email: nothing happens unless you accept.",
  ].join("\n");
  return { subject, html, text };
}

export function joinRequestEmail(input: {
  organisationName: string;
  requesterName: string | null;
  requesterEmail: string;
  matchedBy: string;
  /** GL-35: they picked the organisation from the NHS directory. */
  viaNhsDirectory?: boolean;
  message: string | null;
  /** GL-32: the existing team they asked to join, or the new team they asked to start. */
  workspaceName?: string | null;
  newWorkspaceName?: string | null;
  link: string;
}): Rendered {
  const org = input.organisationName;
  const team = input.newWorkspaceName
    ? {
        html: `They asked to start a new team, <strong>${escapeHtml(input.newWorkspaceName)}</strong>, which they would run as its admin.`,
        text: `They asked to start a new team, ${input.newWorkspaceName}, which they would run as its admin.`,
      }
    : input.workspaceName
      ? {
          html: `They asked to join the <strong>${escapeHtml(input.workspaceName)}</strong> workspace.`,
          text: `They asked to join the ${input.workspaceName} workspace.`,
        }
      : null;
  const who = input.requesterName?.trim() || input.requesterEmail;
  const how = input.viaNhsDirectory
    ? "they have an NHS email address and chose your organisation from the NHS list. An NHS address doesn't show where someone works, so check you know them before you approve"
    : input.matchedBy === "entra_tenant"
      ? "they signed in with your organisation's Microsoft account"
      : "their email address is on one of your organisation's domains";
  const subject = `${who} asked to join ${org} on ORMO PMO`;
  const paragraphs = [
    `<strong>${escapeHtml(who)}</strong> (${escapeHtml(input.requesterEmail)}) asked to join <strong>${escapeHtml(org)}</strong>. They can ask because ${how}.`,
  ];
  if (team) paragraphs.push(team.html);
  if (input.message) paragraphs.push(`Their message: &ldquo;${escapeHtml(input.message)}&rdquo;`);
  paragraphs.push(
    "Nobody joins until an admin approves. Approve with a role, or decline, on the Members page.",
  );
  const html = layout(
    `${who} asked to join ${org}. Approve or decline on the Members page.`,
    "New request to join",
    paragraphs,
    { label: "Review the request", url: input.link },
    `You received this because you are an admin of ${escapeHtml(org)} on ORMO PMO, and join requests are switched on in Settings › Members.`,
  );
  const text = [
    `${who} (${input.requesterEmail}) asked to join ${org}. They can ask because ${how}.`,
    ...(team ? ["", team.text] : []),
    ...(input.message ? ["", `Their message: "${input.message}"`] : []),
    "",
    "Nobody joins until an admin approves. Approve with a role, or decline, on the Members page:",
    input.link,
    "",
    `You received this because you are an admin of ${org} on ORMO PMO, and join requests are switched on in Settings › Members.`,
  ].join("\n");
  return { subject, html, text };
}

/** GL-32: tells a person their request to join was approved, and which teams they're in. */
export function joinApprovedEmail(input: {
  organisationName: string;
  requesterName: string | null;
  role: string;
  approvedBy: string | null;
  newWorkspaceName: string | null;
  workspaceNames: string[];
  link: string;
}): Rendered {
  const org = input.organisationName;
  const role = roleLabel(input.role);
  const by = input.approvedBy?.trim() || "An admin";
  const greeting = input.requesterName?.trim() ? `Hi ${input.requesterName.trim()},` : "Hello,";
  const subject = `You've joined ${org} on ORMO PMO`;
  // With a new team they manage, the organisation-wide role (often Viewer) would only confuse.
  const roleSentence = input.newWorkspaceName
    ? null
    : { html: `Your role is <strong>${escapeHtml(role)}</strong>.`, text: `Your role is ${role}.` };
  const others = input.workspaceNames.filter((name) => name !== input.newWorkspaceName);
  const list = (names: string[]) =>
    names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  const teamText = input.newWorkspaceName
    ? `Your new team, ${input.newWorkspaceName}, has been set up and you're its admin, so you can run its projects and add colleagues to it (Settings › Workspaces).${others.length ? ` You're also in ${list(others)}.` : ""}`
    : input.workspaceNames.length
      ? `You're in ${list(input.workspaceNames)}.`
      : null;
  const teamHtml = input.newWorkspaceName
    ? `Your new team, <strong>${escapeHtml(input.newWorkspaceName)}</strong>, has been set up and you're its admin, so you can run its projects and add colleagues to it (Settings › Workspaces).${others.length ? ` You're also in ${escapeHtml(list(others))}.` : ""}`
    : input.workspaceNames.length
      ? `You're in <strong>${escapeHtml(list(input.workspaceNames))}</strong>.`
      : null;
  const paragraphs = [
    escapeHtml(greeting),
    `${escapeHtml(by)} approved your request to join <strong>${escapeHtml(org)}</strong> on ORMO PMO.${roleSentence ? ` ${roleSentence.html}` : ""}`,
    ...(teamHtml ? [teamHtml] : []),
    "Sign in with the same account you used to ask, and you'll go straight in.",
  ];
  const html = layout(
    `${by} approved your request to join ${org}. Sign in to get started.`,
    `You've joined ${org}`,
    paragraphs,
    { label: "Open ORMO PMO", url: input.link },
    `You received this because you asked to join ${escapeHtml(org)} on ORMO PMO.`,
  );
  const text = [
    greeting,
    "",
    `${by} approved your request to join ${org} on ORMO PMO.${roleSentence ? ` ${roleSentence.text}` : ""}`,
    ...(teamText ? ["", teamText] : []),
    "",
    "Sign in with the same account you used to ask, and you'll go straight in:",
    input.link,
    "",
    `You received this because you asked to join ${org} on ORMO PMO.`,
  ].join("\n");
  return { subject, html, text };
}
