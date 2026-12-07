import { describe, expect, it } from "vitest";
import {
  describeUserAgent,
  filterMembers,
  idleState,
  isAccessBlockReason,
  parseRuleValue,
  SESSION_IDLE_MINUTES_RANGE,
  SESSION_MAX_HOURS_RANGE,
  sessionExpiresAt,
  signInEventLabel,
  signInEventsCsv,
  signInMethodLabel,
} from "./access";
import { isTotpCode } from "./mfa";

describe("idleState (GL-24)", () => {
  const start = Date.UTC(2026, 11, 7, 9, 0, 0);
  it("is quiet well before the limit", () => {
    const state = idleState(60, start, start + 30 * 60_000);
    expect(state).toMatchObject({ warning: false, expired: false });
    expect(state.signOutIn).toBe(30 * 60_000);
  });
  it("warns in the last minute", () => {
    const state = idleState(60, start, start + 59 * 60_000 + 10_000);
    expect(state.warning).toBe(true);
    expect(state.expired).toBe(false);
    expect(state.signOutIn).toBe(50_000);
  });
  it("expires at the limit", () => {
    expect(idleState(60, start, start + 60 * 60_000).expired).toBe(true);
  });
  it("warns at half the limit when the limit is very short", () => {
    // 5 minutes is the shortest allowed: the warning still comes one minute before.
    expect(idleState(5, start, start + 4 * 60_000 + 1).warning).toBe(true);
    expect(idleState(5, start, start + 3 * 60_000).warning).toBe(false);
  });
});

describe("sessionExpiresAt (GL-24)", () => {
  it("adds the hours to the session start", () => {
    expect(sessionExpiresAt({ maxHours: 12, sessionStartedAt: "2026-12-07T08:00:00Z" })).toBe(
      Date.parse("2026-12-07T20:00:00Z"),
    );
  });
  it("is null without a limit or a start", () => {
    expect(
      sessionExpiresAt({ maxHours: null, sessionStartedAt: "2026-12-07T08:00:00Z" }),
    ).toBeNull();
    expect(sessionExpiresAt({ maxHours: 12, sessionStartedAt: null })).toBeNull();
    expect(sessionExpiresAt({ maxHours: 12, sessionStartedAt: "not a date" })).toBeNull();
  });
});

describe("parseRuleValue", () => {
  it("accepts whole numbers in range", () => {
    expect(parseRuleValue("12", SESSION_MAX_HOURS_RANGE)).toBe(12);
    expect(parseRuleValue(" 60 ", SESSION_IDLE_MINUTES_RANGE)).toBe(60);
  });
  it("refuses blanks, decimals and out-of-range values", () => {
    expect(parseRuleValue("", SESSION_MAX_HOURS_RANGE)).toBeNull();
    expect(parseRuleValue("1.5", SESSION_MAX_HOURS_RANGE)).toBeNull();
    expect(parseRuleValue("0", SESSION_MAX_HOURS_RANGE)).toBeNull();
    expect(parseRuleValue("169", SESSION_MAX_HOURS_RANGE)).toBeNull();
    expect(parseRuleValue("4", SESSION_IDLE_MINUTES_RANGE)).toBeNull();
  });
});

describe("filterMembers (GL-29)", () => {
  const now = Date.parse("2026-12-07T12:00:00Z");
  const members = [
    { id: "a", providers: ["email"], lastSignInAt: "2026-12-01T09:00:00Z" },
    { id: "b", providers: ["azure"], lastSignInAt: "2026-06-01T09:00:00Z" },
    { id: "c", providers: ["azure", "email"], lastSignInAt: null },
  ];
  it("password only means no Microsoft identity", () => {
    expect(filterMembers(members, "password_only", now).map((m) => m.id)).toEqual(["a"]);
  });
  it("not signed in for 90 days includes never", () => {
    expect(filterMembers(members, "inactive_90", now).map((m) => m.id)).toEqual(["b", "c"]);
  });
  it("everyone", () => {
    expect(filterMembers(members, "all", now)).toHaveLength(3);
  });
});

describe("labels", () => {
  it("names sign-in methods for people", () => {
    expect(signInMethodLabel("oauth")).toBe("Microsoft");
    expect(signInMethodLabel("password")).toBe("Password");
    expect(signInMethodLabel("totp")).toBe("Authenticator code");
    expect(signInMethodLabel(null)).toBe("—");
  });
  it("names events", () => {
    expect(signInEventLabel("signed_in")).toBe("Signed in");
    expect(signInEventLabel("step_up")).toBe("Two-step code entered");
    expect(signInEventLabel("session_ended")).toBe("Session ended");
  });
  it("describes browsers briefly", () => {
    expect(
      describeUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0",
      ),
    ).toBe("Edge on Windows");
    expect(
      describeUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      ),
    ).toBe("Safari on iOS");
    expect(describeUserAgent(null)).toBe("—");
  });
  it("knows the database's reasons", () => {
    expect(isAccessBlockReason("session_expired")).toBe(true);
    expect(isAccessBlockReason("org_read_only")).toBe(false);
  });
});

describe("signInEventsCsv", () => {
  it("writes a header and one row per event, formulas defused", () => {
    const csv = signInEventsCsv([
      {
        occurredAt: "2026-12-07T09:00:00Z",
        profileId: "p",
        name: "=Ada",
        event: "signed_in",
        method: "oauth",
        ip: "203.0.113.7",
        userAgent: "Chrome",
      },
    ]);
    const [header, row] = csv.split("\r\n");
    expect(header).toBe("Time (UTC),Person,Event,Method,IP address,Browser");
    expect(row).toBe("2026-12-07T09:00:00Z,'=Ada,Signed in,Microsoft,203.0.113.7,Chrome");
  });
});

describe("isTotpCode (GL-28)", () => {
  it("accepts six digits, spaces allowed", () => {
    expect(isTotpCode("123456")).toBe(true);
    expect(isTotpCode("123 456")).toBe(true);
    expect(isTotpCode("12345")).toBe(false);
    expect(isTotpCode("12345a")).toBe(false);
  });
});
