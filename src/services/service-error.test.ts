import { describe, expect, it } from "vitest";
import type { PostgrestError } from "@supabase/supabase-js";
import {
  fromPostgrest,
  fromStorageUpload,
  isAccessRuleError,
  isReadOnlyError,
} from "./service-error";

const READ_ONLY_MESSAGE =
  "This organisation is read-only because its trial or subscription has ended. An admin can subscribe in Settings › Subscription to restore editing.";

const pgError = (fields: Partial<PostgrestError>): PostgrestError =>
  ({ code: "", message: "", details: "", hint: "", ...fields }) as PostgrestError;

describe("read-only refusals (GL-4)", () => {
  it("maps the org_read_only hint to a read_only error with the friendly message", () => {
    const error = fromPostgrest(
      pgError({ code: "P0001", message: READ_ONLY_MESSAGE, hint: "org_read_only" }),
      "Saving the project",
    );
    expect(error.kind).toBe("read_only");
    expect(error.message).toBe(`Saving the project: ${READ_ONLY_MESSAGE}`);
    expect(error.code).toBe("P0001");
  });

  it("GL-11: keeps the database's sentence for a pending deletion (it has the date)", () => {
    const deletion =
      "This organisation is scheduled for deletion on 10 December 2026, so it is read-only. An admin can cancel the deletion in Settings › Organisation.";
    const error = fromPostgrest(
      pgError({ code: "P0001", message: deletion, hint: "org_read_only" }),
      "Saving the project",
    );
    expect(error.kind).toBe("read_only");
    expect(error.message).toBe(`Saving the project: ${deletion}`);
    expect(isReadOnlyError({ message: deletion })).toBe(true);
    expect(fromStorageUpload({ message: deletion }, "Uploading", "unknown").message).toBe(
      `Uploading: ${deletion}`,
    );
  });

  it("works without a context", () => {
    const error = fromPostgrest(pgError({ code: "P0001", message: "x", hint: "org_read_only" }));
    expect(error.kind).toBe("read_only");
    expect(error.message).toBe(READ_ONLY_MESSAGE);
  });

  it("leaves other trigger messages as invalid", () => {
    const error = fromPostgrest(
      pgError({ code: "P0001", message: "Attach the acceptance evidence first", hint: "other" }),
    );
    expect(error.kind).toBe("invalid");
    expect(error.message).toBe("Attach the acceptance evidence first");
  });

  it("recognises a storage upload refused by the read-only check (message only)", () => {
    expect(isReadOnlyError({ message: READ_ONLY_MESSAGE })).toBe(true);
    const error = fromStorageUpload(
      { message: READ_ONLY_MESSAGE },
      "Uploading the logo",
      "forbidden",
    );
    expect(error.kind).toBe("read_only");
    expect(error.message).toBe(`Uploading the logo: ${READ_ONLY_MESSAGE}`);
  });

  it("keeps other storage errors as the caller's kind", () => {
    expect(isReadOnlyError({ message: "new row violates row-level security policy" })).toBe(false);
    const error = fromStorageUpload(
      { message: "new row violates row-level security policy" },
      "Uploading the logo",
      "forbidden",
    );
    expect(error.kind).toBe("forbidden");
    expect(error.message).toBe("Uploading the logo: new row violates row-level security policy");
  });

  it("is false for no error", () => {
    expect(isReadOnlyError(null)).toBe(false);
    expect(isReadOnlyError(undefined)).toBe(false);
  });
});

describe("Microsoft sign-in required (GL-23)", () => {
  const DB_MESSAGE =
    "This organisation requires Microsoft sign-in. Sign out, then sign in with Microsoft.";

  it("maps the microsoft_signin_required hint to its own kind", () => {
    const error = fromPostgrest(
      pgError({ code: "42501", message: DB_MESSAGE, hint: "microsoft_signin_required" }),
      "Saving the risk",
    );
    expect(error.kind).toBe("microsoft_signin_required");
    expect(error.message).toBe(`Saving the risk: ${DB_MESSAGE}`);
    expect(error.code).toBe("42501");
  });

  it("isn't mistaken for a read-only refusal", () => {
    const error = fromPostgrest(
      pgError({ code: "42501", message: DB_MESSAGE, hint: "microsoft_signin_required" }),
    );
    expect(isReadOnlyError({ message: DB_MESSAGE, hint: "microsoft_signin_required" })).toBe(false);
    expect(error.kind).not.toBe("read_only");
  });

  it("leaves the switch's own refusals as readable rule messages", () => {
    const error = fromPostgrest(
      pgError({
        code: "P0001",
        message:
          "Sign in with Microsoft, from your organisation's tenant, before switching this on.",
        hint: "microsoft_session_needed",
      }),
      "Saving the sign-in setting",
    );
    expect(error.kind).toBe("invalid");
    expect(error.message).toBe(
      "Saving the sign-in setting: Sign in with Microsoft, from your organisation's tenant, before switching this on.",
    );
  });
});

describe("session and two-step refusals (GL-24, GL-28)", () => {
  it("maps two_step_required and session_expired to their own kinds", () => {
    const twoStep = fromPostgrest(
      pgError({ code: "42501", message: "x", hint: "two_step_required" }),
      "Saving",
    );
    expect(twoStep.kind).toBe("two_step_required");
    expect(twoStep.message).toMatch(/authenticator app/);
    const expired = fromPostgrest(
      pgError({ code: "42501", message: "x", hint: "session_expired" }),
    );
    expect(expired.kind).toBe("session_expired");
    expect(expired.message).toMatch(/Sign in again/);
    expect(isAccessRuleError(expired)).toBe(true);
    expect(isAccessRuleError(fromPostgrest(pgError({ code: "42501", message: "x" })))).toBe(false);
  });
});
