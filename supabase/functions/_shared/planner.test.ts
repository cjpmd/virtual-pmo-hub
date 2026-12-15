import { describe, expect, it } from "vitest";
import {
  allowedRedirect,
  assigneeIds,
  authorizeUrl,
  byOrderHint,
  chunk,
  decryptToken,
  encryptToken,
  idTokenClaims,
  mapBuckets,
  mapPlans,
  GRAPH_HEADERS,
  mapTasks,
  needsReconnect,
  pkceChallenge,
  plannerUser,
  toLocalDate,
  tokenRequestBody,
  userEmail,
} from "./planner";

const KEY = btoa(String.fromCharCode(...new Uint8Array(32).map((_, i) => i)));
const jwt = (payload: object) =>
  `x.${btoa(JSON.stringify(payload)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}.y`;

describe("refresh-token encryption", () => {
  it("round-trips and uses a fresh IV each time", async () => {
    const a = await encryptToken(KEY, "secret-refresh-token");
    const b = await encryptToken(KEY, "secret-refresh-token");
    expect(a).not.toBe(b);
    expect(a.startsWith("v1.")).toBe(true);
    expect(a).not.toContain("secret");
    expect(await decryptToken(KEY, a)).toBe("secret-refresh-token");
  });
  it("refuses a tampered ciphertext, a wrong key and a short key", async () => {
    const value = await encryptToken(KEY, "token");
    const [v, iv, data] = value.split(".");
    const flipped = `${v}.${iv}.${data.slice(0, -2)}${data.endsWith("A") ? "B" : "A"}${data.slice(-1)}`;
    await expect(decryptToken(KEY, flipped)).rejects.toThrow();
    const other = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
    await expect(decryptToken(other, value)).rejects.toThrow();
    await expect(encryptToken(btoa("short"), "token")).rejects.toThrow(/32 bytes/);
  });
});

describe("sign-in", () => {
  it("builds the authorise URL with PKCE and the delegated scopes", async () => {
    const challenge = await pkceChallenge("verifier");
    // RFC 7636 appendix B style check: S256 of "verifier" is stable base64url without padding.
    expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const url = new URL(authorizeUrl({ clientId: "cid", redirectUri: "https://app/connect-microsoft/callback", state: "s", challenge }));
    expect(url.origin + url.pathname).toBe("https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("scope")).toBe("offline_access openid profile email Tasks.Read User.ReadBasic.All");
    expect(url.searchParams.get("scope")).not.toMatch(/Group\.|\.All\b.*Tasks|ReadWrite/);
  });
  it("builds token requests", () => {
    const code = tokenRequestBody({ clientId: "c", clientSecret: "s", code: "x", redirectUri: "r", verifier: "v" });
    expect(code.get("grant_type")).toBe("authorization_code");
    expect(code.get("code_verifier")).toBe("v");
    const refresh = tokenRequestBody({ clientId: "c", clientSecret: "s", refreshToken: "rt" });
    expect(refresh.get("grant_type")).toBe("refresh_token");
    expect(refresh.get("refresh_token")).toBe("rt");
  });
  it("reads the id token claims it needs", () => {
    expect(idTokenClaims(jwt({ tid: "t", oid: "o", preferred_username: "a@b.com", name: "A B" }))).toEqual({
      tid: "t",
      oid: "o",
      username: "a@b.com",
      name: "A B",
    });
    expect(idTokenClaims(jwt({ oid: "o" }))).toBeNull();
    expect(idTokenClaims("nonsense")).toBeNull();
  });
  it("knows which token errors need a new sign-in", () => {
    expect(needsReconnect("invalid_grant")).toBe(true);
    expect(needsReconnect("interaction_required")).toBe(true);
    expect(needsReconnect("invalid_request", "AADSTS700082: The refresh token has expired")).toBe(true);
    expect(needsReconnect("temporarily_unavailable", "AADSTS90033")).toBe(false);
    expect(needsReconnect(undefined)).toBe(false);
  });
  it("redirects only to the app's callback", () => {
    const allowed = ["https://pmo.originoverthrow.com"];
    expect(allowedRedirect("https://pmo.originoverthrow.com/connect-microsoft/callback", allowed)).toBe(
      "https://pmo.originoverthrow.com/connect-microsoft/callback",
    );
    expect(allowedRedirect("https://evil.example/connect-microsoft/callback", allowed)).toBeNull();
    expect(allowedRedirect("https://pmo.originoverthrow.com/elsewhere", allowed)).toBeNull();
    expect(allowedRedirect("https://pmo.originoverthrow.com/connect-microsoft/callback?x=1", allowed)).toBeNull();
    expect(allowedRedirect("https://u:p@pmo.originoverthrow.com/connect-microsoft/callback", allowed)).toBeNull();
    expect(allowedRedirect("not a url", allowed)).toBeNull();
  });
});

describe("mapping Planner to ORMO", () => {
  it("orders by orderHint ordinally, ties by id", () => {
    const items = [
      { id: "b", orderHint: "8585" },
      { id: "a", orderHint: " !" },
      { id: "c", orderHint: "8585" },
      { id: "d" },
    ];
    expect(byOrderHint(items).map((x) => x.id)).toEqual(["d", "a", "b", "c"]);
  });
  it("converts Planner instants to London calendar dates", () => {
    expect(toLocalDate("2026-06-30T23:30:00Z")).toBe("2026-07-01"); // BST
    expect(toLocalDate("2026-12-20T10:00:00Z")).toBe("2026-12-20");
    expect(toLocalDate(null)).toBeNull();
    expect(toLocalDate("garbage")).toBeNull();
  });
  it("maps tasks and buckets", () => {
    const tasks = mapTasks([
      {
        id: "t2",
        "@odata.etag": 'W/"x"',
        title: "  Review ",
        bucketId: "b1",
        percentComplete: 50,
        priority: 1,
        dueDateTime: "2026-12-22T00:00:00Z",
        orderHint: "2",
        assignments: { u2: {}, u1: {} },
      },
      { id: "t1", title: "", percentComplete: 140, orderHint: "1" },
    ]);
    expect(tasks).toEqual([
      { id: "t1", etag: null, title: "Untitled task", bucket_id: null, percent: 100, priority: 5, start: null, due: null, order: 1, assignees: [] },
      {
        id: "t2",
        etag: 'W/"x"',
        title: "Review",
        bucket_id: "b1",
        percent: 50,
        priority: 1,
        start: null,
        due: "2026-12-22",
        order: 2,
        assignees: ["u1", "u2"],
      },
    ]);
    expect(assigneeIds([...tasks, { ...tasks[1], id: "t3" }])).toEqual(["u1", "u2"]);
    expect(mapBuckets([{ id: "b2", name: "Done", orderHint: "9" }, { id: "b1", name: " ", orderHint: "1" }])).toEqual([
      { id: "b1", name: "Bucket", order: 0 },
      { id: "b2", name: "Done", order: 1 },
    ]);
  });
  it("matches people by mail or UPN, never guest UPNs", () => {
    expect(userEmail({ mail: "A.Person@Dundee.ac.uk" })).toBe("a.person@dundee.ac.uk");
    expect(userEmail({ mail: null, userPrincipalName: "b@contoso.com" })).toBe("b@contoso.com");
    expect(userEmail({ userPrincipalName: "guest_gmail.com#EXT#@contoso.onmicrosoft.com" })).toBeNull();
    expect(userEmail(null)).toBeNull();
  });
  it("passes each assignee's email and Microsoft name", () => {
    expect(plannerUser({ mail: "A.Person@Dundee.ac.uk", displayName: "  A Person " })).toEqual({
      email: "a.person@dundee.ac.uk",
      name: "A Person",
    });
    expect(plannerUser({ userPrincipalName: "b@contoso.com", displayName: "" })).toEqual({ email: "b@contoso.com", name: null });
    expect(plannerUser({ userPrincipalName: "guest_gmail.com#EXT#@contoso.onmicrosoft.com", displayName: "Guest" })).toBeNull();
  });
  it("lists Basic plans only, sorted by title", () => {
    expect(
      mapPlans([
        { id: "2", title: "Zeta", container: { containerId: "g2", type: "group" } },
        { id: "1", title: "alpha", container: { containerId: "r1", type: "roster" } },
        { id: "3", title: "Premium", container: { containerId: "x", type: "project" } },
      ]),
    ).toEqual([
      { id: "1", title: "alpha", groupId: null },
      { id: "2", title: "Zeta", groupId: "g2" },
    ]);
  });
  it("keeps personal and Teams channel plans, drops Loop and Premium ones, once each", () => {
    expect(
      mapPlans([
        { id: "p", title: "Personal", container: { containerId: "u1", type: "user" } },
        { id: "c", title: "Channel", container: { containerId: "ch", type: "teamsChannel" } },
        { id: "l", title: "Loop", container: { containerId: "d", type: "driveItem" } },
        { id: "t", title: "Sub", container: { containerId: "t1", type: "plannerTask" } },
        { id: "o", title: "Old group plan", owner: "g9" },
        { id: "p", title: "Personal", container: { containerId: "u1", type: "user" } },
      ]),
    ).toEqual([
      { id: "c", title: "Channel", groupId: null },
      { id: "o", title: "Old group plan", groupId: "g9" },
      { id: "p", title: "Personal", groupId: null },
    ]);
  });
  it("asks Graph for the real plan types, not unknownFutureValue", () => {
    expect(GRAPH_HEADERS.Prefer).toBe("include-unknown-enum-members");
    expect(mapPlans([{ id: "x", title: "Hidden", container: { containerId: "c", type: "unknownFutureValue" } }])).toEqual([]);
  });
  it("chunks $batch requests by 20", () => {
    expect(chunk(Array.from({ length: 45 }, (_, i) => i)).map((c) => c.length)).toEqual([20, 20, 5]);
  });
});
