// @vitest-environment jsdom
// NHS-6 clinical safety blocks render the data private.rb_clinical_* returns (fixture captured from
// the local Postgres, ids anonymised) and their empty states, with ratings in words.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import fixtures from "./__fixtures__/clinical-safety.json";
import "./catalogue";
import { documentText, ratingText } from "./catalogue/clinical-safety";
import { getBlock, resolveConfig } from "./registry";
import type { BlockInstance, RenderContext } from "./types";
import { FALLBACK_SCHEME } from "@/services/reports";
import { isReportBlockEnabled } from "@/lib/modules";
import { defaultSettings } from "@/data/settings-data";

vi.mock("@/components/auth/organisation-provider", () => ({ useOrgId: () => "org-test" }));
afterEach(cleanup);

const KEYS = [
  "clinical_hazards_by_rating",
  "clinical_hazards_over_threshold",
  "clinical_safety_status",
];
const instance = (blockKey: string): BlockInstance => ({
  id: `i-${blockKey}`,
  blockKey,
  blockVersion: 1,
  config: {},
  placement: "report",
});
const ctx = (blockKey: string): RenderContext => ({
  scheme: FALLBACK_SCHEME,
  mode: "screen",
  audience: "internal",
  reportId: null,
  entityId: null,
  editable: false,
  source: "snapshot",
  asAt: "2026-11-29",
  instance: instance(blockKey),
});
function renderBlock(key: string, data: unknown) {
  const definition = getBlock(key)!;
  const Renderer = definition.Renderer;
  return render(
    <Renderer data={data} config={resolveConfig(definition, instance(key))} ctx={ctx(key)} />,
  );
}

describe("clinical safety blocks", () => {
  it("are registered, partner-unsafe and owned by the clinical_safety module", () => {
    const off = { ...defaultSettings, modules: { enabled: {}, pack: "general" as const } };
    const on = {
      ...defaultSettings,
      modules: { enabled: { clinical_safety: true }, pack: "general" as const },
    };
    for (const key of KEYS) {
      const definition = getBlock(key);
      expect(definition?.partnerSafe).toBe(false);
      expect(isReportBlockEnabled(key, off)).toBe(false);
      expect(isReportBlockEnabled(key, on)).toBe(true);
    }
  });

  it("clinical_hazards_by_rating lists every rating with its band label and count", () => {
    renderBlock("clinical_hazards_by_rating", fixtures.clinical_hazards_by_rating);
    expect(screen.getByRole("list", { name: /by clinical risk rating/i })).toBeTruthy();
    expect(screen.getByText("5 Unacceptable: stop")).toBeTruthy();
    expect(screen.getByText("1 Acceptable")).toBeTruthy();
    expect(screen.getByText("Above the acceptable rating")).toBeTruthy();
  });

  it("clinical_hazards_over_threshold shows the hazard, its band and what's acceptable", () => {
    renderBlock("clinical_hazards_over_threshold", fixtures.clinical_hazards_over_threshold);
    expect(screen.getByRole("table", { name: /worst first/i })).toBeTruthy();
    expect(screen.getByText("Alert fatigue")).toBeTruthy();
    expect(screen.getByText("acceptable up to 2")).toBeTruthy();
    expect(screen.getByText("1 of 1 in place")).toBeTruthy();
  });

  it("clinical_safety_status shows documents, hazards and why a project isn't ready", () => {
    renderBlock("clinical_safety_status", fixtures.clinical_safety_status);
    expect(screen.getByText("ELE Electronic prescribing")).toBeTruthy();
    expect(screen.getByText("v2 approved")).toBeTruthy();
    expect(screen.getByText("Not started")).toBeTruthy();
    expect(screen.getByText(/open hazard above the acceptable rating/)).toBeTruthy();
  });

  it("empty states say so in words", () => {
    renderBlock("clinical_hazards_by_rating", {
      total: 0,
      over_threshold: 0,
      ratings: [],
      projects: [],
    });
    expect(screen.getByText(/No open or mitigated hazards/)).toBeTruthy();
    cleanup();
    renderBlock("clinical_hazards_over_threshold", { count: 0, rows: [] });
    expect(screen.getByText(/No open hazard is above/)).toBeTruthy();
    cleanup();
    renderBlock("clinical_safety_status", { total: 0, ready: 0, gate_phase_on: false, rows: [] });
    expect(screen.getByText(/No projects in scope have clinical safety/)).toBeTruthy();
  });

  it("describes document versions and ratings in words", () => {
    expect(documentText(null)).toBe("Not started");
    expect(
      documentText({ approved_version: 2, latest_version: 2, latest_status: "approved" }),
    ).toBe("v2 approved");
    expect(
      documentText({ approved_version: 2, latest_version: 3, latest_status: "in_review" }),
    ).toBe("v3 awaiting sign-off (v2 approved)");
    expect(
      documentText({ approved_version: null, latest_version: 1, latest_status: "draft" }),
    ).toBe("v1 draft");
    expect(ratingText(null)).toBe("Not rated");
    expect(ratingText(4, "4 Unacceptable")).toBe("4 Unacceptable");
    expect(ratingText(4)).toBe("4");
  });
});
