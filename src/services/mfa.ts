// Two-step verification with an authenticator app (GL-28), through Supabase Auth's TOTP factors.
// Setting it up: enrol (QR code + secret) then verify one code. Signing in: after a password
// sign-in, a person with a verified factor enters a code to raise the session to aal2, which an
// organisation that requires two-step checks in the database (private.org_access_problem).
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { ServiceError, fromAuth } from "./service-error";

export interface TotpFactor {
  id: string;
  name: string;
  verified: boolean;
  createdAt: string;
}

export interface Enrolment {
  factorId: string;
  /** SVG data URL of the QR code to scan. */
  qrCode: string;
  /** The secret, for typing into the app by hand. */
  secret: string;
}

export interface Assurance {
  /** The session's level now: aal1 (one step) or aal2 (with a code). */
  current: "aal1" | "aal2" | null;
  /** The highest level this person can reach (aal2 when they have a verified factor). */
  next: "aal1" | "aal2" | null;
}

const authError = (error: unknown, context: string): ServiceError => {
  if (error && typeof error === "object" && "status" in error) {
    const base = fromAuth(error as Parameters<typeof fromAuth>[0]);
    // A wrong or expired code reads better as Supabase words it.
    const message = (error as { message?: string }).message;
    if (base.kind === "unknown" && message)
      return new ServiceError("invalid", `${context}: ${message}`);
    return new ServiceError(base.kind, `${context}: ${base.message}`, { cause: error });
  }
  return new ServiceError("unknown", `${context}: Something went wrong. Please try again.`, {
    cause: error,
  });
};

/** The person's authenticator apps (verified and half-set-up ones). */
export async function listTotpFactors(): Promise<TotpFactor[]> {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw authError(error, "Loading two-step verification");
  return (data?.all ?? [])
    .filter((factor) => factor.factor_type === "totp")
    .map((factor) => ({
      id: factor.id,
      name: factor.friendly_name || "Authenticator app",
      verified: factor.status === "verified",
      createdAt: factor.created_at,
    }));
}

export async function getAssurance(): Promise<Assurance> {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) throw authError(error, "Checking two-step verification");
  const level = (value: string | null | undefined) =>
    value === "aal1" || value === "aal2" ? value : null;
  return { current: level(data?.currentLevel), next: level(data?.nextLevel) };
}

/**
 * Starts setting up an authenticator app. Any earlier half-finished set-up is removed first,
 * so retrying never fails on a name already in use.
 */
export async function startTotpEnrolment(): Promise<Enrolment> {
  const existing = await listTotpFactors();
  for (const factor of existing.filter((item) => !item.verified)) {
    await supabase.auth.mfa.unenroll({ factorId: factor.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: `Authenticator app ${new Date().toISOString().slice(0, 16).replace("T", " ")}`,
  });
  if (error || !data) throw authError(error, "Setting up two-step verification");
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

/** Checks a 6-digit code for a factor: finishes set-up, or raises this session to aal2. */
export async function verifyTotp(factorId: string, code: string) {
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
  if (error) throw authError(error, "Checking the code");
  // The session now carries aal2; refresh so every later request sends the new token.
  await supabase.auth.refreshSession();
}

export async function removeTotpFactor(factorId: string) {
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) throw authError(error, "Removing the authenticator app");
}

/** The claims of an access token (not verified: the server does that), or null if unreadable. */
function tokenClaims(token: string): { aal?: unknown; amr?: unknown } | null {
  try {
    const part = token.split(".")[1] ?? "";
    return JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/"))) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Whether this session still has to enter a code: the person has set up an authenticator app and
 * signed in with a password (or an emailed link) without using it. Microsoft sign-ins are left to
 * the organisation's own checks, as in the database. An unreadable token asks for the code.
 */
export function needsTwoStepCode(session: Pick<Session, "access_token" | "user">): boolean {
  if (!session.user.factors?.some((factor) => factor.status === "verified")) return false;
  const claims = tokenClaims(session.access_token);
  if (claims?.aal === "aal2") return false;
  const methods = Array.isArray(claims?.amr)
    ? claims.amr.map((entry: { method?: unknown } | string) =>
        typeof entry === "string" ? entry : entry?.method,
      )
    : [];
  return !(methods.length > 0 && methods.every((method) => method === "oauth"));
}

/** Query key for the signed-in person's authenticator apps. */
export const twoStepFactorsKey = ["me", "mfa", "factors"] as const;

/** A code as people type it: six digits, spaces allowed. */
export const isTotpCode = (text: string) => /^\d{6}$/.test(text.replace(/\s/g, ""));
