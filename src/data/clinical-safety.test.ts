import { describe, expect, it } from "vitest";
import {
  canRelaxSettings,
  currentRating,
  HAZARD_LOG_HEADERS,
  hazardLogRows,
  hazardProblems,
  isOverThreshold,
  matrixBand,
  matrixScore,
  toClinicalMatrix,
  type HazardExportRow,
} from "./clinical-safety";

// The system matrix as seeded by 20261129204000_nhs_6_clinical_safety.
const dcb = toClinicalMatrix({
  id: "m1",
  key: "dcb_clinical",
  name: "Clinical risk (DCB0129 / DCB0160)",
  likelihood_levels: ["Very low", "Low", "Medium", "High", "Very high"].map((label, i) => ({
    value: i + 1,
    label,
  })),
  consequence_levels: ["Minor", "Significant", "Considerable", "Major", "Catastrophic"].map(
    (label, i) => ({
      value: i + 1,
      label,
    }),
  ),
  score_method: "lookup",
  score_lookup: [
    [1, 1, 2, 2, 3],
    [1, 2, 2, 3, 4],
    [2, 2, 3, 3, 4],
    [2, 3, 3, 4, 5],
    [3, 4, 4, 5, 5],
  ],
  bands: [1, 2, 3, 4, 5].map((n) => ({
    min: n,
    max: n,
    key: `r${n}`,
    label: `${n} band`,
    colour: "#000",
  })),
});

describe("clinical matrix (mirrors private.matrix_score / matrix_band)", () => {
  it("rates by lookup [likelihood][severity]", () => {
    expect(matrixScore(dcb, 3, 4)).toBe(3);
    expect(matrixScore(dcb, 1, 4)).toBe(2);
    expect(matrixScore(dcb, 5, 5)).toBe(5);
    expect(matrixScore(dcb, 1, 1)).toBe(1);
    expect(matrixScore(dcb, null, 3)).toBeNull();
    expect(matrixScore(dcb, 6, 1)).toBeNull();
  });
  it("rates by product for a product matrix", () => {
    expect(matrixScore({ scoreMethod: "product", lookup: null }, 3, 4)).toBe(12);
  });
  it("finds the highest band the rating reaches", () => {
    expect(matrixBand(dcb, 4)?.label).toBe("4 band");
    expect(matrixBand(dcb, null)).toBeNull();
    expect(
      matrixBand(
        {
          bands: [
            { min: 1, max: 7, key: "l", label: "Low", colour: "" },
            { min: 8, max: 25, key: "h", label: "High", colour: "" },
          ],
        },
        9,
      )?.key,
    ).toBe("h");
  });
  it("reads a stored row safely", () => {
    const m = toClinicalMatrix({
      id: "x",
      key: "k",
      name: "n",
      likelihood_levels: null,
      consequence_levels: [{}],
      score_method: "product",
      score_lookup: null,
      bands: "bad",
    });
    expect(m.likelihood).toEqual([]);
    expect(m.severity).toEqual([{ value: 1, label: "1" }]);
    expect(m.lookup).toBeNull();
    expect(m.bands).toEqual([]);
  });
});

describe("hazard rules", () => {
  it("uses the residual rating, else the initial", () => {
    expect(currentRating({ status: "open", initialRating: 4, residualRating: null })).toBe(4);
    expect(currentRating({ status: "open", initialRating: 4, residualRating: 2 })).toBe(2);
  });
  it("counts only open and mitigated hazards above the acceptable rating", () => {
    expect(isOverThreshold({ status: "open", initialRating: 4, residualRating: null }, 3)).toBe(
      true,
    );
    expect(isOverThreshold({ status: "mitigated", initialRating: 4, residualRating: 3 }, 3)).toBe(
      false,
    );
    expect(isOverThreshold({ status: "closed", initialRating: 5, residualRating: null }, 3)).toBe(
      false,
    );
  });
  it("lists what a hazard still needs", () => {
    const base = {
      title: "Wrong dose",
      initialSeverity: 4,
      initialLikelihood: 3,
      residualSeverity: null,
      residualLikelihood: null,
      status: "open" as const,
      statusReason: "",
    };
    expect(hazardProblems(base)).toEqual([]);
    expect(hazardProblems({ ...base, title: " ", initialSeverity: null })).toEqual([
      "a title",
      "an initial severity and likelihood",
    ]);
    expect(hazardProblems({ ...base, residualSeverity: 2 })).toEqual([
      "both a residual severity and likelihood (or neither)",
    ]);
    expect(hazardProblems({ ...base, status: "closed" })).toEqual([
      "a reason for marking it closed",
    ]);
  });
  it("lets only the workspace PMO or the assigned CSO relax settings", () => {
    expect(
      canRelaxSettings({ isWorkspacePmo: true, assignedCsoId: null, currentUserId: "u" }),
    ).toBe(true);
    expect(
      canRelaxSettings({ isWorkspacePmo: false, assignedCsoId: "u", currentUserId: "u" }),
    ).toBe(true);
    expect(
      canRelaxSettings({ isWorkspacePmo: false, assignedCsoId: "v", currentUserId: "u" }),
    ).toBe(false);
    expect(
      canRelaxSettings({ isWorkspacePmo: false, assignedCsoId: null, currentUserId: "u" }),
    ).toBe(false);
  });
});

describe("hazard log export rows", () => {
  const hazard: HazardExportRow = {
    ref: "HAZ-001",
    title: "Wrong dose displayed",
    status: "mitigated",
    description: null,
    causes: "Unit conversion",
    effect: "Wrong dose shown",
    potentialHarm: "Overdose",
    existingControls: null,
    initialSeverity: 4,
    initialLikelihood: 3,
    initialRating: 3,
    residualSeverity: 4,
    residualLikelihood: 1,
    residualRating: 2,
    ownerName: "Jo Patel",
    source: "supplier",
    supplierRef: "SUP-12",
    raisedOn: "2026-11-01",
    reviewedOn: null,
    statusReason: null,
    controls: [
      { description: "Fixed units", status: "verified", evidence: "TS-14" },
      { description: "Training", status: "planned", evidence: null },
    ],
  };
  it("follows the header order with level labels, controls and source", () => {
    const [row] = hazardLogRows([hazard], dcb);
    expect(row).toHaveLength(HAZARD_LOG_HEADERS.length);
    const cell = (header: (typeof HAZARD_LOG_HEADERS)[number]) =>
      row?.[HAZARD_LOG_HEADERS.indexOf(header)];
    expect(cell("Initial severity")).toBe("4 Major");
    expect(cell("Initial likelihood")).toBe("3 Medium");
    expect(cell("Residual likelihood")).toBe("1 Very low");
    expect(cell("Residual rating")).toBe(2);
    expect(cell("Additional controls")).toBe("Fixed units (Verified; TS-14)\nTraining (Planned)");
    expect(cell("Status")).toBe("Mitigated");
    expect(cell("Source")).toBe("Supplier (SUP-12)");
    expect(cell("Last reviewed")).toBe("");
  });
  it("leaves residual cells blank before a residual assessment", () => {
    const [row] = hazardLogRows(
      [{ ...hazard, residualSeverity: null, residualLikelihood: null, residualRating: null }],
      dcb,
    );
    expect(row?.[HAZARD_LOG_HEADERS.indexOf("Residual severity")]).toBe("");
    expect(row?.[HAZARD_LOG_HEADERS.indexOf("Residual rating")]).toBe("");
  });
});
