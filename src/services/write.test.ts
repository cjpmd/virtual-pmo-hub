import { beforeEach, describe, expect, it, vi } from "vitest";

// A fake PostgREST: one row per table, updated only when the updated_at filter matches.
const db = new Map<string, Record<string, string> & { updated_at: string }>();
const sent: (string | undefined)[] = [];
const lastFilters: Record<string, unknown> = {};
/** Inserts the fake saw: the row sent and whether it asked for the row back in the same call. */
const inserts: { table: string; row: Record<string, string>; returning: boolean }[] = [];
let clock = 0;
const stamp = () => `2026-10-06T10:00:00.${String(++clock).padStart(6, "0")}+00:00`;

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    const filters: Record<string, unknown> = {};
    let op: "update" | "select" | "insert" = "select";
    let insertRow: Record<string, string> | null = null;
    let returning = false;
    const builder = {
      update: () => ((op = "update"), builder),
      insert: (row: Record<string, string>) => ((op = "insert"), (insertRow = row), builder),
      select: () => (op === "insert" && (returning = true), builder),
      single: async () => {
        const row = db.get(table);
        return row && (!filters["id"] || filters["id"] === row["id"])
          ? { data: { ...row }, error: null }
          : { data: null, error: null };
      },
      eq: (column: string, value: unknown) => ((filters[column] = value), builder),
      maybeSingle: async () => ({ data: db.get(table) ?? null, error: null }),
      then: (resolve: (value: unknown) => void) => {
        if (op === "insert" && insertRow) {
          inserts.push({ table, row: insertRow, returning });
          db.set(table, { ...insertRow, updated_at: stamp() });
          return resolve({ data: null, error: null });
        }
        Object.assign(lastFilters, filters);
        const row = db.get(table);
        if (op === "update") sent.push(filters["updated_at"] as string | undefined);
        const matches = row && (!filters["updated_at"] || filters["updated_at"] === row.updated_at);
        if (op === "update" && row && matches) row.updated_at = stamp();
        resolve({ data: matches && row ? [{ ...row }] : [], error: null });
      },
    };
    return builder;
  };
  return { supabase: { from } };
});

const { insertRow, latest, sameInstant, updateRow } = await import("./write");
const save = (lastSeen: string) =>
  updateRow("risks", "r1", { title: "x" }, { context: "Saving", lastSeen });

describe("updateRow optimistic concurrency", () => {
  beforeEach(() => {
    sent.length = 0;
    db.set("risks", { id: "r1", updated_at: stamp() });
  });

  it("sends its own newer write, not a stale copy the screen still holds", async () => {
    const loaded = db.get("risks")!.updated_at;
    await save(loaded);
    // The screen hasn't refetched: it still passes the version it loaded.
    await expect(save(loaded)).resolves.toMatchObject({ id: "r1" });
    expect(sent[1]).not.toBe(loaded);
  });

  it("still reports someone else's later change as a conflict", async () => {
    const loaded = db.get("risks")!.updated_at;
    await save(loaded);
    db.get("risks")!.updated_at = stamp(); // another user saves
    await expect(save(loaded)).rejects.toMatchObject({ kind: "conflict" });
  });

  it("uses the caller's copy when it is newer than our last write", async () => {
    const loaded = db.get("risks")!.updated_at;
    await save(loaded);
    db.get("risks")!.updated_at = stamp(); // another user saves; the screen refetches
    const refreshed = db.get("risks")!.updated_at;
    await save(refreshed);
    expect(sent.at(-1)).toBe(refreshed);
  });
});

describe("composite keys", () => {
  it("filters on every key column and reports the key as one id", async () => {
    db.set("workspace_members", { workspace_id: "w1", profile_id: "p1", updated_at: stamp() });
    for (const key of Object.keys(lastFilters)) delete lastFilters[key];
    const written = await updateRow(
      "workspace_members",
      { workspace_id: "w1", profile_id: "p1" },
      { role: "manager" },
      { context: "Changing the role", lastSeen: db.get("workspace_members")!.updated_at },
    );
    expect(lastFilters).toMatchObject({ workspace_id: "w1", profile_id: "p1" });
    expect(written.id).toBe("w1:p1");
  });

  it("refuses a bare id for a table keyed by several columns", async () => {
    await expect(
      updateRow("workspace_members", "p1", { role: "viewer" }, { context: "Changing the role" }),
    ).rejects.toThrow(/workspace_id, profile_id/);
  });
});

describe("insert read back", () => {
  it("inserts a workspace without asking for it back, then reads it by its new id", async () => {
    inserts.length = 0;
    db.delete("workspaces");
    const written = await insertRow(
      "workspaces",
      { organisation_id: "o1", name: "Team" } as never,
      "Creating the workspace",
    );
    expect(inserts).toHaveLength(1);
    expect(inserts[0]!.returning).toBe(false);
    expect(inserts[0]!.row["id"]).toMatch(/^[0-9a-f-]{36}$/);
    expect(written.id).toBe(inserts[0]!.row["id"]);
    expect(written.updatedAt).toBeTruthy();
  });
});

describe("updated_at comparison", () => {
  it("keeps microseconds and accepts both textual forms", () => {
    expect(sameInstant("2026-10-06 10:00:00.123456+00", "2026-10-06T10:00:00.123456+00:00")).toBe(
      true,
    );
    expect(latest("2026-10-06T10:00:00.123456+00:00", "2026-10-06T10:00:00.123457+00:00")).toBe(
      "2026-10-06T10:00:00.123457+00:00",
    );
    expect(latest(null, "2026-10-06T10:00:00.1+00:00")).toBe("2026-10-06T10:00:00.1+00:00");
  });
});
