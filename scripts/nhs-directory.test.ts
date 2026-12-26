import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// GL-34: docs/nhs-directory.csv is the reviewed list; the migration is what the database holds. A
// later change to the directory is a new migration: update the CSV with it, and this test's source.
const root = join(__dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

/** One CSV line into cells ("quoted, cells" allowed). */
const cells = (line: string) =>
  [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)]
    .map((match) => match[1]!.replace(/^"|"$/g, "").replace(/""/g, '"'))
    .slice(0, 8);

describe("NHS directory (GL-34)", () => {
  const rows = read("docs/nhs-directory.csv").trim().split("\n").slice(1).map(cells);
  const migration = read("supabase/migrations/20261226200000_gl_34_nhs_directory.sql");
  // GL-36 filled in codes that were missing when the list was first loaded.
  const laterCodes = new Map(
    [
      ...read("supabase/migrations/20261226210000_gl_36_nhs_claims.sql").matchAll(
        /\('([A-Z]{3}-[A-Z0-9-]+)', '([A-Z0-9]+)'\)/g,
      ),
    ].map((match) => [match[1], match[2]]),
  );

  it("has 284 organisations with their own key and name", () => {
    expect(rows).toHaveLength(284);
    expect(new Set(rows.map((row) => row[0])).size).toBe(284);
    expect(new Set(rows.map((row) => row[2])).size).toBe(284);
  });

  it("loads every one of them into the database", () => {
    const missing = rows.filter(([key, listed, name]) => {
      if (laterCodes.has(key) && laterCodes.get(key) !== listed) return true;
      const code = laterCodes.has(key) ? "" : listed;
      const text = `('${key}', ${code ? `'${code}'` : "null"}, '${name!.replace(/'/g, "''")}', `;
      return !migration.includes(text);
    });
    expect(missing).toEqual([]);
  });
});
