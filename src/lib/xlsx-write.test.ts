import { describe, expect, it } from "vitest";
import { readXlsx } from "./xlsx-read";
import { buildXlsxBytes, columnName, columnWidths, escapeXml, sheetName } from "./xlsx-write";

describe("xlsx-write", () => {
  it("names columns past Z", () => {
    expect([0, 25, 26, 27, 51, 52, 701, 702].map(columnName)).toEqual([
      "A",
      "Z",
      "AA",
      "AB",
      "AZ",
      "BA",
      "ZZ",
      "AAA",
    ]);
  });

  it("escapes XML and drops characters XML can't hold", () => {
    expect(escapeXml('A & <B> "C"\u0001')).toBe("A &amp; &lt;B&gt; &quot;C&quot;");
  });

  it("keeps sheet names within Excel's rules", () => {
    expect(sheetName("Hazard log: EPR/ward [v2]")).toBe("Hazard log  EPR ward  v2");
    expect(sheetName("x".repeat(40))).toHaveLength(31);
    expect(sheetName("  ")).toBe("Sheet1");
  });

  it("sizes columns by their longest line, within limits", () => {
    expect(columnWidths(["Ref", "Notes"], [["HAZ-001", "short\n" + "y".repeat(100)]])).toEqual([
      9, 60,
    ]);
  });

  it("round-trips through the reader: header, text, numbers, blanks and line breaks", async () => {
    const bytes = await buildXlsxBytes(
      "Hazard log",
      ["Ref", "Hazard", "Rating", "Notes"],
      [
        ["HAZ-001", "Wrong dose & units <mg>", 4, "Line 1\nLine 2"],
        ["HAZ-002", "Alert fatigue", 3, null],
      ],
    );
    const rows = await readXlsx(bytes);
    expect(rows[0]).toEqual(["Ref", "Hazard", "Rating", "Notes"]);
    expect(rows[1]).toEqual(["HAZ-001", "Wrong dose & units <mg>", "4", "Line 1\nLine 2"]);
    expect(rows[2]?.slice(0, 3)).toEqual(["HAZ-002", "Alert fatigue", "3"]);
  });
});
