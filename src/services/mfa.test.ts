import { describe, expect, it } from "vitest";
import { needsTwoStepCode } from "./mfa";

const token = (claims: object) =>
  `h.${btoa(JSON.stringify(claims)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}.s`;
const sessionWith = (claims: object, factorStatus?: "verified" | "unverified") =>
  ({
    access_token: token(claims),
    user: { factors: factorStatus ? [{ id: "f", status: factorStatus }] : [] },
  }) as unknown as Parameters<typeof needsTwoStepCode>[0];
const amr = (method: string) => [{ method, timestamp: 1 }];

describe("needsTwoStepCode", () => {
  it("asks after a password or emailed-link sign-in when an app is set up", () => {
    expect(needsTwoStepCode(sessionWith({ aal: "aal1", amr: amr("password") }, "verified"))).toBe(
      true,
    );
    expect(needsTwoStepCode(sessionWith({ aal: "aal1", amr: amr("otp") }, "verified"))).toBe(true);
  });
  it("doesn't ask once the code is entered, without an app, or half-way through setting one up", () => {
    const password = { aal: "aal1", amr: amr("password") };
    expect(
      needsTwoStepCode(
        sessionWith({ aal: "aal2", amr: [...amr("password"), ...amr("totp")] }, "verified"),
      ),
    ).toBe(false);
    expect(needsTwoStepCode(sessionWith(password))).toBe(false);
    expect(needsTwoStepCode(sessionWith(password, "unverified"))).toBe(false);
  });
  it("leaves Microsoft sign-ins to the organisation's own checks", () => {
    expect(needsTwoStepCode(sessionWith({ aal: "aal1", amr: amr("oauth") }, "verified"))).toBe(
      false,
    );
  });
  it("asks when the token can't be read", () => {
    const session = { ...sessionWith({}, "verified"), access_token: "nonsense" };
    expect(needsTwoStepCode(session)).toBe(true);
  });
});
