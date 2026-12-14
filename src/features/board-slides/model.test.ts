import { describe, expect, it } from "vitest";
import {
  linkTo,
  type PackOptions,
  type ProjectInput,
  type ProgrammeInput,
  PORTFOLIO_PROJECT_ROWS,
  PROGRAMME_TABLE_ROWS,
  buildDeck,
  buildPortfolioSlide,
  buildProgrammeSlides,
  buildProjectSlide,
  clip,
  defaultPackTitle,
  fileNameFor,
  flatten,
  fraction,
  nextMilestone,
  phaseLabel,
  roadmapWindow,
  slipOf,
  statusOf,
  timelinePoints,
  withHeadline,
} from "./model";

const options: PackOptions = {
  title: "DTS Programme Report – December 2026",
  forumName: "DTS Programme Board",
  orgName: "University of Dundee",
  meetingDate: "2026-12-10",
  today: "2026-12-09",
  logo: null,
};

const project = (over: Partial<ProjectInput> = {}): ProjectInput => ({
  id: "p1",
  code: "VVVR",
  name: "VxRail / VDI & VI Replacement",
  programmeId: "g1",
  programmeName: "Efficiency, Automation & AI",
  phaseName: "Build & Test",
  phaseIndex: 4,
  phaseCount: 6,
  managerName: "",
  state: "Active",
  startDate: "2026-12-01",
  finishDate: "2027-06-07",
  forecastFinishDate: "2027-06-07",
  baselineFinishDate: "2027-06-07",
  overall: "On Track",
  dimensions: {
    schedule: "On Track",
    financial: "Not Set",
    effort: "On Track",
    issue: "On Track",
    benefit: "Not Set",
  },
  milestones: [
    {
      title: "Set up New Switches",
      baselineDate: "2026-12-24",
      forecastDate: "2026-12-24",
      actualDate: null,
      slipBand: "on_time",
    },
    {
      title: "Environments Ready",
      baselineDate: "2027-01-29",
      forecastDate: "2027-01-29",
      actualDate: null,
      slipBand: null,
    },
  ],
  report: {
    reportingDate: "2026-12-09",
    summary: "No date yet for Dell’s onsite storage install",
    done: "Hardware delivered",
    next: "- Switches configured\n- Storage install",
  },
  decisions: [],
  risks: [],
  ...over,
});

const programme: ProgrammeInput = {
  id: "g1",
  name: "Efficiency, Automation & AI",
  overall: "On Track",
  managerName: "CM",
};

describe("text helpers", () => {
  it("maps stored health to status marks", () => {
    expect(statusOf("On Track")).toEqual({ rag: "green", label: "Green" });
    expect(statusOf("At Risk").rag).toBe("amber");
    expect(statusOf("Off Track").label).toBe("Red");
    expect(statusOf("Not Set")).toEqual({ rag: "none", label: "Not set" });
    expect(statusOf(null).rag).toBe("none");
  });

  it("clips at a word boundary with an ellipsis", () => {
    expect(clip("short", 10)).toBe("short");
    const out = clip("The quick brown fox jumps over the lazy dog", 20);
    expect(out.length).toBeLessThanOrEqual(20);
    expect(out.endsWith("…")).toBe(true);
    expect(out).toBe("The quick brown fox…");
  });

  it("flattens bullets into one line", () => {
    expect(flatten("- One\n- Two\n\u200B")).toBe("One; Two");
    expect(flatten(null)).toBe("");
  });

  it("labels slip bands, treating unknown as on time", () => {
    expect(slipOf("severe").label).toBe("Over 30 days late");
    expect(slipOf(null).band).toBe("on_time");
  });

  it("names the phase without its numbering", () => {
    expect(phaseLabel("Phase 4 - Build & Test")).toBe("Build & Test");
    expect(phaseLabel("Build & Test")).toBe("Build & Test");
    expect(phaseLabel("Phase 2")).toBe("Phase 2");
  });

  it("names the default pack and file", () => {
    expect(defaultPackTitle("DTS", "2026-12-10")).toBe("DTS Programme Report – December 2026");
    expect(fileNameFor("DTS: Report / Dec")).toBe("DTS Report Dec.pptx");
  });
});

describe("project slide", () => {
  it("uses a table for up to four milestones and writes a headline", () => {
    const slide = buildProjectSlide(options, project());
    expect(slide.milestoneMode).toBe("table");
    expect(slide.header.headline).toBe(
      "VxRail / VDI & VI Replacement is Green: Set up New Switches is forecast on time for 24 Dec",
    );
    expect(slide.facts.map((f) => f.value)).toEqual([
      "Efficiency, Automation & AI",
      "Unassigned",
      "Build & Test",
      "07 Jun 2027",
    ]);
    expect(slide.next).toBe("Switches configured; Storage install");
    expect(slide.decisions).toEqual([]);
    expect(slide.milestoneTitle).toBe("Milestones: all 2 open forecast on time");
  });

  it("switches to a timeline above four milestones and groups same-day ones", () => {
    const ms = ["a", "b", "c"].map((t) => ({
      title: t,
      baselineDate: "2027-01-29",
      forecastDate: "2027-01-29",
      actualDate: null,
      slipBand: null,
    }));
    const slide = buildProjectSlide(
      options,
      project({ milestones: [...project().milestones, ...ms] }),
    );
    expect(slide.milestoneMode).toBe("timeline");
    const pts = timelinePoints(slide.milestones);
    expect(pts).toHaveLength(2);
    expect(pts[1]?.label).toBe("Environments Ready +3 more");
  });

  it("leads with decisions when there are some", () => {
    const slide = buildProjectSlide(
      options,
      project({ decisions: [{ text: "Approve £63k spend", neededBy: "2026-12-17" }] }),
    );
    expect(slide.header.headline).toContain("1 decision needed from the Board");
    expect(slide.decisions).toEqual(["Approve £63k spend (by 17 Dec)"]);
  });

  it("caps risks at two with a count of the rest", () => {
    const risks = [1, 2, 3].map((n) => ({
      title: `Risk ${n}`,
      score: n * 4,
      kind: "risk" as const,
    }));
    const slide = buildProjectSlide(options, project({ risks }));
    expect(slide.risks).toEqual(["Risk 1 (score 4)", "Risk 2 (score 8)"]);
    expect(slide.moreRisks).toBe(1);
  });
});

describe("programme slides", () => {
  it("uses cards for three or fewer projects", () => {
    const [slide] = buildProgrammeSlides(options, programme, [project()]);
    expect(slide?.layout).toBe("cards");
    expect(slide?.cards).toHaveLength(1);
    expect(slide?.roadmap).toHaveLength(1);
    expect(slide?.header.headline).toContain("its project is on track");
  });

  it("uses a table that continues onto further slides", () => {
    const many = Array.from({ length: PROGRAMME_TABLE_ROWS + 3 }, (_, i) =>
      project({ id: `p${i}`, name: `Project ${i}` }),
    );
    const slides = buildProgrammeSlides(options, programme, many);
    expect(slides).toHaveLength(2);
    expect(slides[0]?.layout).toBe("table");
    expect(slides[0]?.table).toHaveLength(PROGRAMME_TABLE_ROWS);
    expect(slides[1]?.table).toHaveLength(3);
    expect(slides[1]?.header.tracker).toContain("(2 of 2)");
  });
});

describe("portfolio slide", () => {
  it("counts milestones due and overdue and lists projects", () => {
    const late = project({
      id: "p2",
      name: "MEMO",
      overall: "At Risk",
      milestones: [
        {
          title: "Data migration",
          baselineDate: "2026-12-01",
          forecastDate: "2026-12-05",
          actualDate: null,
          slipBand: "minor",
        },
      ],
    });
    const slide = buildPortfolioSlide(
      options,
      { name: "DTS", overall: "On Track" },
      [project(), late],
      [programme],
    );
    expect(slide.mode).toBe("projects");
    expect(slide.kpis.map((k) => k.value)).toEqual(["2", "50%", "1", "1"]);
    expect(slide.header.headline).toBe(
      "1 of 2 active projects are on track, with 1 milestone due in the next 30 days and 1 overdue",
    );
  });

  it("rolls up by programme above eight projects, with exceptions", () => {
    const many = Array.from({ length: PORTFOLIO_PROJECT_ROWS + 2 }, (_, i) =>
      project({ id: `p${i}`, name: `Project ${i}`, overall: i === 0 ? "Off Track" : "On Track" }),
    );
    const loose = project({ id: "x", name: "Loose", programmeId: null, programmeName: "" });
    const slide = buildPortfolioSlide(
      options,
      { name: "DTS", overall: "At Risk" },
      [...many, loose],
      [programme],
    );
    expect(slide.mode).toBe("programmes");
    expect(slide.rows.map((r) => r.label)).toEqual(["Efficiency, Automation & AI", "No programme"]);
    expect(slide.rows[0]?.sub).toBe("10 projects · 9 green, 1 red");
    expect(slide.exceptions).toEqual(["Project 0 (Red)"]);
  });
});

describe("deck", () => {
  it("orders cover, agenda, portfolio, programmes and projects, and edits headlines", () => {
    const deck = buildDeck(
      options,
      {
        cover: true,
        agenda: ["", ""],
        portfolio: { name: "DTS", overall: "On Track" },
        programmeIds: ["g1"],
        projectIds: ["p1"],
      },
      [project()],
      [programme],
    );
    expect(deck.slides.map((s) => s.kind)).toEqual([
      "cover",
      "agenda",
      "portfolio",
      "programme",
      "project",
    ]);
    const edited = withHeadline(deck, "project-p1", "Edited");
    const last = edited.slides[4];
    expect(last && "header" in last ? last.header.headline : "").toBe("Edited");
  });

  it("works out a roadmap window and positions", () => {
    const win = roadmapWindow(
      [
        {
          label: "a",
          sub: "",
          status: statusOf("On Track"),
          start: "2026-10-05",
          finish: "2027-02-26",
          next: null,
        },
      ],
      "2026-12-09",
    );
    expect(win.from).toBe("2026-10-01");
    expect(win.to).toBe("2027-03-01");
    expect(win.months.map((m) => m.label)).toEqual(["Oct", "Nov", "Dec", "Jan", "Feb"]);
    expect(fraction("2026-10-01", win)).toBe(0);
    expect(fraction("2030-01-01", win)).toBe(1);
  });

  it("finds the next open milestone", () => {
    expect(nextMilestone(project().milestones)?.title).toBe("Set up New Switches");
    expect(nextMilestone([])).toBeNull();
  });
});

describe("links back to ORMO", () => {
  it("are added only when the deck knows the app's address", () => {
    const withUrl = linkTo(
      { ...options, appUrl: "https://pmo.example.com//" },
      "/portfolio",
      "Open",
    );
    expect(withUrl).toEqual({ url: "https://pmo.example.com/portfolio", label: "Open" });
    expect(linkTo({ ...options, appUrl: null }, "/portfolio", "Open")).toBeNull();
    expect(linkTo(options, "/portfolio", "Open")).toBeNull();
  });

  it("escape project codes in the address", () => {
    const slide = buildProjectSlide(
      { ...options, appUrl: "https://pmo.example.com" },
      project({ code: "AB/1 2" }),
    );
    expect(slide.header.link?.url).toBe("https://pmo.example.com/portfolio/projects/AB%2F1%202");
  });
});
