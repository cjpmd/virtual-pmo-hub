import { describe, expect, it, vi } from "vitest";
import type { EmailMessage } from "./email";
import { changeLine, claimEmail, runNhsOperator, type OperatorWork } from "./nhs-operator";
import { comparableName, registerChanges, type DirectoryEntry, type RegisterChange } from "./nhs-register";

const entry = (ods_code: string, name: string, status = "open"): DirectoryEntry => ({ key: ods_code, ods_code, name, status });
const directory = [
  entry("RVJ", "North Bristol NHS Trust"),
  entry("RA7", "Bristol NHS Foundation Trust"),
  entry("7A4", "Cardiff and Vale University Health Board"),
  { ...entry("ST9", "NHS Tayside"), key: "SCT-TAYSIDE" },
  entry("RXG", "South West Yorkshire Partnership NHS Foundation Trust"),
  entry("RZZ", "Shut NHS Trust"),
  entry("ROLD", "Long Gone NHS Trust", "closed"),
];

/** A register with these changed records; each keeps "Active" as the real one does. */
function register(records: Record<string, { name: string; status?: string; successor?: string }>) {
  return vi.fn(async (url: string) => {
    const code = /organisations\/([^?]+)$/.exec(url)?.[1];
    const body = code
      ? {
          Organisation: {
            Name: records[code]!.name,
            Status: records[code]!.status ?? "Active",
            Succs: {
              Succ: [
                { Type: "Predecessor", Target: { OrgId: { extension: "REE" } }, Date: [{ Start: "1999-04-01" }] },
                ...(records[code]!.successor
                  ? [{ Type: "Successor", Target: { OrgId: { extension: records[code]!.successor } }, Date: [{ Type: "Legal", Start: "2026-07-01" }] }]
                  : []),
              ],
            },
          },
        }
      : {
          Organisations: url.includes("RO197")
            ? Object.entries(records).map(([OrgId, r]) => ({ OrgId, Name: r.name, Status: r.status ?? "Active" }))
            : [],
        };
    return new Response(JSON.stringify(body));
  });
}
const noWait = async () => undefined;

describe("the NHS register (GL-36)", () => {
  it("reports mergers, closures, new names and organisations we don't list, and nothing else", async () => {
    const fetcher = register({
      RVJ: { name: "NORTH BRISTOL NHS TRUST", successor: "RA7" },
      RA7: { name: "BRISTOL NHS FOUNDATION TRUST" },
      "7A4": { name: "CARDIFF & VALE UNIVERSITY LOCAL HEALTH BOARD" },
      ST9: { name: "TAYSIDE" },
      RXG: { name: "SOUTH WEST YORKSHIRE PARTNERSHIP TEACHING NHS FOUNDATION TRUST" },
      RZZ: { name: "SHUT NHS TRUST", status: "Inactive" },
      ROLD: { name: "LONG GONE NHS TRUST" },
      RNEW: { name: "BRAND NEW NHS TRUST" },
      RA4: { name: "YEOVIL DISTRICT HOSPITAL NHS FOUNDATION TRUST", successor: "RH5" },
    });
    const changes = await registerChanges(directory, "2026-12-26", fetcher, noWait);
    expect(changes.map((change) => [change.kind, change.ods_code])).toEqual([
      ["merged", "RVJ"],
      ["closed", "RZZ"],
      ["renamed", "RXG"],
      ["new", "RNEW"],
    ]);
    expect(changeLine(changes[0]!)).toBe(
      "North Bristol NHS Trust (RVJ) is replaced by Bristol NHS Foundation Trust from 1 July 2026.",
    );
    expect(fetcher.mock.calls[0]![0]).toContain("LastChangeDate=2026-12-26");
  });

  it("stops rather than guess when the register fails or sends something odd", async () => {
    await expect(registerChanges([], "2026-12-26", async () => new Response("", { status: 503 }), noWait)).rejects.toThrow("503");
    await expect(registerChanges([], "2026-12-26", async () => new Response("{}"), noWait)).rejects.toThrow("unexpected");
  });

  it("keeps the difference between a trust and a foundation trust", () => {
    expect(comparableName("Leeds NHS Trust")).not.toBe(comparableName("LEEDS NHS FOUNDATION TRUST"));
  });
});

const claim = {
  id: "c1",
  nhs_name: "Leeds Teaching Hospitals NHS Trust",
  claimed_by_name: "Jo <b>",
  claimed_by_email: "jo@nhs.net",
  claimed_at: "2026-12-26T20:00:00Z",
};
const change: RegisterChange = { kind: "new", ods_code: "RNEW", key: null, our_name: null, register_name: "BRAND NEW NHS TRUST" };

function run(work: OperatorWork, options: { fail?: boolean; changes?: () => Promise<RegisterChange[]> } = {}) {
  const calls: Array<[string, Record<string, unknown> | undefined]> = [];
  const sent: EmailMessage[] = [];
  const result = runNhsOperator({
    client: {
      rpc: async (fn, args) => {
        calls.push([fn, args]);
        return { data: fn === "nhs_operator_work" ? work : null, error: null };
      },
    },
    appUrl: "https://pmo.example.org/",
    send: async (message) => {
      sent.push(message);
      return options.fail
        ? { data: null, error: { status: 500, name: "x", message: "x" } }
        : { data: { id: "1" }, error: null };
    },
    changesSince: options.changes ?? (async () => []),
    now: new Date("2027-01-01T09:00:00Z"),
  });
  return result.then((value) => ({ value, calls, sent, called: (fn: string) => calls.filter(([name]) => name === fn) }));
}
const check = { since: "2026-12-26", organisations: directory };

describe("telling the operators (GL-36)", () => {
  it("emails each new claim to every operator, then marks it", async () => {
    const { sent, called } = await run({ operators: ["a@example.org", "b@example.org"], claims: [claim], check: null });
    expect(sent.map((message) => [message.to, message.idempotencyKey])).toEqual([
      ["a@example.org", "nhs-claim/c1/1"],
      ["b@example.org", "nhs-claim/c1/2"],
    ]);
    expect(sent[0]!.html).toContain("Jo &lt;b&gt;");
    expect(sent[0]!.html).not.toContain("Jo <b>");
    expect(sent[0]!.text).toContain("https://pmo.example.org/operator");
    expect(called("mark_nhs_claim_notified")).toHaveLength(1);
    expect(called("record_nhs_directory_check")).toHaveLength(0);
  });

  it("leaves a claim to be tried again when no email was accepted", async () => {
    const { called } = await run({ operators: ["a@example.org"], claims: [claim], check: null }, { fail: true });
    expect(called("mark_nhs_claim_notified")).toHaveLength(0);
  });

  it("records a check with nothing to report, and sends nothing", async () => {
    const { sent, called } = await run({ operators: ["a@example.org"], claims: [], check });
    expect(sent).toHaveLength(0);
    expect(called("record_nhs_directory_check")[0]![1]).toEqual({ p_since: "2026-12-26", p_changes: [] });
  });

  it("emails and records changes", async () => {
    const { sent, called } = await run({ operators: ["a@example.org"], claims: [], check }, { changes: async () => [change] });
    expect(sent[0]!.subject).toBe("NHS register: 1 change to review");
    expect(sent[0]!.text).toContain("BRAND NEW NHS TRUST (RNEW) isn't in our list.");
    expect(called("record_nhs_directory_check")[0]![1]).toEqual({ p_since: "2026-12-26", p_changes: [change] });
  });

  it("records a failed check so it is tried again, and says so once a month", async () => {
    const { sent, called } = await run(
      { operators: ["a@example.org"], claims: [], check },
      { changes: async () => Promise.reject(new Error("The NHS register answered 503")) },
    );
    expect(sent[0]!.idempotencyKey).toBe("nhs-register-failed/2027-01/1");
    expect(called("record_nhs_directory_check")[0]![1]).toMatchObject({ p_error: "The NHS register answered 503" });
  });

  it("copes with a claimant whose account has gone", () => {
    const email = claimEmail({ ...claim, claimed_by_name: null, claimed_by_email: null }, "https://x.example");
    expect(email.text).toContain("Someone set up Leeds Teaching Hospitals NHS Trust on 26 December 2026.");
  });
});
