// GL-36: confirming who claims each NHS organisation (ORMO's operators only) and the merger notice an
// organisation's admins see. The database decides who is an operator.
import { supabase } from "@/integrations/supabase/client";
import { rpc } from "./members";

export type OperatorAccess = "none" | "stronger_sign_in" | "ok";
export type NhsClaimStatus = "unconfirmed" | "confirmed" | "released";

export interface NhsClaim {
  id: string;
  status: NhsClaimStatus;
  nhsKey: string;
  nhsName: string;
  /** The entry has closed (a merger): the claim needs moving to a successor. */
  closed: boolean;
  successors: string[];
  organisationName: string;
  claimedByName: string | null;
  claimedByEmail: string | null;
  claimedAt: string;
  decidedAt: string | null;
  note: string | null;
  members: number;
  workspaces: number;
  writable: boolean;
}

export interface NhsRegisterChange {
  kind: "new" | "renamed" | "merged" | "closed";
  ods_code: string;
  our_name: string | null;
  register_name: string;
  successor_code?: string;
  successor_name?: string | null;
}

export interface NhsRegisterCheck {
  ranAt: string;
  since: string;
  changes: NhsRegisterChange[];
  error: string | null;
}

export const getOperatorAccess = async (): Promise<OperatorAccess> =>
  ((await rpc(supabase.rpc("nhs_operator_access"), "Checking your access")) ??
    "none") as OperatorAccess;

export async function listNhsClaims(): Promise<NhsClaim[]> {
  const rows = await rpc(supabase.rpc("operator_nhs_claims"), "Loading the claims");
  return (rows ?? []).map((row) => ({
    id: row.id,
    status: row.status as NhsClaimStatus,
    nhsKey: row.nhs_key,
    nhsName: row.nhs_name,
    closed: row.directory_status === "closed",
    successors: row.successors,
    organisationName: row.organisation_name,
    claimedByName: row.claimed_by_name,
    claimedByEmail: row.claimed_by_email,
    claimedAt: row.claimed_at,
    decidedAt: row.decided_at,
    note: row.note,
    members: row.members,
    workspaces: row.workspaces,
    writable: row.writable,
  }));
}

export type NhsClaimDecision =
  { kind: "confirm" } | { kind: "release" } | { kind: "move"; nhsKey: string };

export const decideNhsClaim = (claimId: string, decision: NhsClaimDecision, note = "") =>
  rpc(
    supabase.rpc("operator_decide_nhs_claim", {
      p_claim_id: claimId,
      p_decision: decision.kind,
      ...(decision.kind === "move" ? { p_nhs_key: decision.nhsKey } : {}),
      ...(note.trim() ? { p_note: note.trim() } : {}),
    }),
    "Saving the decision",
  );

export async function listNhsRegisterChecks(): Promise<NhsRegisterCheck[]> {
  const rows = await rpc(supabase.rpc("operator_nhs_checks"), "Loading the register checks");
  return (rows ?? []).map((row) => ({
    ranAt: row.ran_at,
    since: row.since,
    changes: row.changes as unknown as NhsRegisterChange[],
    error: row.error,
  }));
}

/** One change in a sentence, as in the email. */
export function describeRegisterChange(change: NhsRegisterChange): string {
  const ours = `${change.our_name ?? change.register_name} (${change.ods_code})`;
  if (change.kind === "merged")
    return `${ours} is replaced by ${change.successor_name ?? change.successor_code}.`;
  if (change.kind === "closed") return `${ours} is marked closed.`;
  if (change.kind === "renamed") return `${ours} is now called ${change.register_name}.`;
  return `${ours} isn't in our list.`;
}

export interface NhsMergerNotice {
  nhsName: string;
  successors: string[];
}

/** Set when the organisation's NHS entry has closed in a merger. Admins only, by the database. */
export async function getNhsMergerNotice(orgId: string): Promise<NhsMergerNotice | null> {
  const rows = await rpc(supabase.rpc("nhs_merger_notice", { p_organisation_id: orgId }));
  const row = rows?.[0];
  return row ? { nhsName: row.nhs_name, successors: row.successors } : null;
}
