import { describe, expect, it } from "vitest";
import {
  buildScope,
  scopeBenefits,
  scopeDependencies,
  scopeGovernance,
  scopePathway,
} from "./use-portfolio-scope";

const portfolio = { id: "pf-a", name: "A", workspaceId: "ws-1" };
const projects = [
  { id: "p1", portfolioId: "pf-a" },
  { id: "p2", portfolioId: "pf-b" },
];
const programmes = [
  { id: "g1", portfolioId: "pf-a" },
  { id: "g2", portfolioId: "pf-b" },
];
const scope = buildScope(portfolio, projects, programmes, true);
const everything = buildScope(portfolio, projects, programmes, false);

describe("portfolio scope", () => {
  it("keeps the selected portfolio's projects, programmes and records", () => {
    expect(scope.hasProject("p1")).toBe(true);
    expect(scope.hasProject("p2")).toBe(false);
    expect(scope.hasProgramme("g1")).toBe(true);
    expect(scope.hasProgramme("g2")).toBe(false);
    expect(scope.inPortfolio("pf-a")).toBe(true);
    expect(scope.inPortfolio(null)).toBe(false);
  });

  it("places a record by its project, else programme, else portfolio, else workspace", () => {
    expect(scope.covers({ projectId: "p2", programmeId: "g1" })).toBe(false);
    expect(scope.covers({ projectId: null, programmeId: "g1" })).toBe(true);
    expect(scope.covers({ portfolioId: "pf-b" })).toBe(false);
    expect(scope.covers({ workspaceId: "ws-1" })).toBe(true);
    expect(scope.covers({ workspaceId: "ws-2" })).toBe(false);
  });

  it("shows everything when there's only one portfolio", () => {
    expect(everything.hasProject("p2")).toBe(true);
    expect(everything.covers({})).toBe(true);
  });

  it("keeps a dependency when either end is in the portfolio, with its other end listed", () => {
    const data = {
      dependencies: [
        { giver: { projectId: "p1" }, receiver: { projectId: "p2" } },
        { giver: { projectId: "p2" }, receiver: { programmeId: "g2" } },
        { giver: {}, receiver: {}, receiverProgrammeId: "g1" },
      ],
      projects: [{ id: "p1" }, { id: "p2" }, { id: "p3" }],
      programmes: [{ id: "g1" }, { id: "g2" }],
    };
    const scoped = scopeDependencies(data, scope);
    expect(scoped.dependencies).toHaveLength(2);
    expect(scoped.projects.map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(scoped.programmes.map((p) => p.id)).toEqual(["g1"]);
    expect(scopeDependencies(data, everything)).toBe(data);
  });

  it("filters governance, benefits and pathway data", () => {
    const governance = scopeGovernance(
      {
        decisions: [{ scope: { projectId: "p1" } }, { scope: { projectId: "p2" } }],
        assumptions: [{ scope: { programmeId: "g2" } }],
        changes: [{ scope: { programmeId: "g1" } }],
        projects: [{ id: "p1" }, { id: "p2" }],
        programmes: [{ id: "g1" }, { id: "g2" }],
      },
      scope,
    );
    expect([
      governance.decisions.length,
      governance.assumptions.length,
      governance.changes.length,
    ]).toEqual([1, 0, 1]);
    const benefits = scopeBenefits(
      {
        benefits: [{ portfolioId: "pf-a" }, { portfolioId: "pf-b" }],
        projects: [{ id: "p1" }, { id: "p2" }],
        programmes: programmes,
        capabilities: [{ programmeId: "g1" }, { programmeId: "g2" }],
        outcomes: [{ programmeId: "g2" }],
        maps: [{ programmeId: "g1" }],
      },
      scope,
    );
    expect(benefits.benefits).toHaveLength(1);
    expect(benefits.capabilities).toHaveLength(1);
    expect(benefits.outcomes).toHaveLength(0);
    const pathway = scopePathway(
      {
        capabilities: [{ programmeId: "g1" }],
        outcomes: [{ programmeId: "g2" }],
        benefits: [{ programmeId: null }, { programmeId: "g1" }],
        projects: [{ id: "p2" }],
        programmes: [{ id: "g1" }],
      },
      scope,
    );
    expect([
      pathway.capabilities.length,
      pathway.outcomes.length,
      pathway.benefits.length,
      pathway.projects.length,
    ]).toEqual([1, 0, 1, 0]);
  });
});
