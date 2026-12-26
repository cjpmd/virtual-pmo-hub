import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { buildDeck, type PackOptions, type ProjectInput } from "./model";
import { accentPalette, buildPresentation, linesFor, linkPillWidth, oneLine } from "./render-pptx";

const options: PackOptions = {
  title: "Programme Report – December 2026",
  forumName: "Programme Board",
  orgName: "Example",
  meetingDate: "2026-12-10",
  today: "2026-12-09",
  logo: null,
};

const project = (id: string, milestones = 2): ProjectInput => ({
  id,
  code: id.toUpperCase(),
  name: `Project ${id}`,
  programmeId: "g1",
  programmeName: "Programme one",
  phaseName: "Build & Test",
  phaseIndex: 4,
  phaseCount: 6,
  managerName: "Alex Morgan",
  state: "Active",
  startDate: "2026-11-01",
  finishDate: "2027-03-31",
  forecastFinishDate: "2027-03-31",
  baselineFinishDate: "2027-03-31",
  overall: "At Risk",
  dimensions: {
    schedule: "At Risk",
    financial: "Not Set",
    effort: "On Track",
    issue: "On Track",
    benefit: "Not Set",
  },
  milestones: Array.from({ length: milestones }, (_, i) => ({
    title: `Milestone ${i + 1}`,
    baselineDate: `2027-0${(i % 6) + 1}-15`,
    forecastDate: `2027-0${(i % 6) + 1}-20`,
    actualDate: null,
    slipBand: i % 2 ? "minor" : "on_time",
  })),
  report: { reportingDate: "2026-12-09", summary: "Summary", done: "Done", next: "Next" },
  decisions: [{ text: "Approve spend", neededBy: null }],
  risks: [{ title: "Supplier delay", score: 12, kind: "risk" }],
});

describe("renderer", () => {
  it("writes one PowerPoint slide per model slide", async () => {
    const projects = [project("a"), project("b", 7), ...["c", "d", "e"].map((id) => project(id))];
    const deck = buildDeck(
      options,
      {
        cover: true,
        agenda: ["Actions from last meeting", "", ""],
        portfolio: { name: "Portfolio", overall: "At Risk" },
        programmeIds: ["g1"],
        projectIds: ["a", "b"],
      },
      projects,
      [{ id: "g1", name: "Programme one", overall: "At Risk", managerName: "" }],
    );
    const pptx = buildPresentation(deck, options.today);
    const data = (await pptx.write({ outputType: "nodebuffer" })) as Uint8Array;
    const zip = await JSZip.loadAsync(data);
    const slides = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
    expect(slides).toHaveLength(deck.slides.length);
    const cover = await zip.file("ppt/slides/slide1.xml")?.async("string");
    expect(cover).toContain("Programme Report");
    const last = await zip.file(`ppt/slides/slide${deck.slides.length}.xml`)?.async("string");
    expect(last).toContain("DECISIONS NEEDED");
    expect(last).toContain("Approve spend");
  });

  it("keeps long names in the slide rows to one line", () => {
    const name = "Replacement of the student records system and its reporting tools";
    for (const bold of [true, false]) {
      expect(linesFor(oneLine(name, 480, bold), 480, 24, bold ? 0.56 : 0.5)).toBe(1);
    }
    expect(oneLine("Patient Portal", 480, true)).toBe("Patient Portal");
  });

  it("keeps the logo's proportions", async () => {
    const png =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
    const deck = buildDeck(
      { ...options, logo: { data: png, width: 100, height: 200 } },
      { cover: false, agenda: [""], portfolio: null, programmeIds: [], projectIds: [] },
      [],
      [],
    );
    const pptx = buildPresentation(deck, options.today);
    const zip = await JSZip.loadAsync(
      (await pptx.write({ outputType: "nodebuffer" })) as Uint8Array,
    );
    const xml = (await zip.file("ppt/slides/slide1.xml")?.async("string")) ?? "";
    const pic = xml.slice(xml.indexOf("<p:pic>"));
    const [, cx, cy] = /<a:ext cx="(\d+)" cy="(\d+)"/.exec(pic) ?? [];
    expect(Number(cx) / Number(cy)).toBeCloseTo(0.5, 2);
  });

  it("links portfolio, programme and project slides back to ORMO", async () => {
    const deck = buildDeck(
      { ...options, appUrl: "https://pmo.example.com/" },
      {
        cover: true,
        agenda: [""],
        portfolio: { id: "pf-1", name: "Portfolio", overall: "At Risk" },
        programmeIds: ["g1"],
        projectIds: ["a"],
      },
      [project("a")],
      [
        {
          id: "g1",
          name: "Programme one",
          overall: "At Risk",
          managerName: "",
          portfolioId: "pf-1",
        },
      ],
    );
    const zip = await JSZip.loadAsync(
      (await buildPresentation(deck, options.today).write({
        outputType: "nodebuffer",
      })) as Uint8Array,
    );
    const xml = async (n: number) =>
      (await zip.file(`ppt/slides/slide${n}.xml`)?.async("string")) ?? "";
    const rels = async (n: number) =>
      (await zip.file(`ppt/slides/_rels/slide${n}.xml.rels`)?.async("string")) ?? "";
    // Cover and agenda: no link.
    expect(await xml(1)).not.toContain("hlinkClick");
    expect(await xml(2)).not.toContain("hlinkClick");
    // Portfolio, programme, project: the pill, a clickable run in the brand colour, no underline.
    const expected = [
      [3, "Open portfolio in ORMO", "https://pmo.example.com/portfolio?portfolio=pf-1"],
      [4, "Open portfolio in ORMO", "https://pmo.example.com/portfolio?portfolio=pf-1"],
      [5, "Open project in ORMO", "https://pmo.example.com/portfolio/projects/A"],
    ] as const;
    for (const [n, label, url] of expected) {
      const slide = await xml(n);
      expect(slide).toContain(label);
      expect(slide).toContain("hlinkClick");
      expect(slide).toContain('u="none"');
      expect(slide).toContain('prstGeom prst="roundRect"');
      expect(await rels(n)).toContain(url);
    }
  });

  it("sizes the link pill to its label and keeps it inside the slide", () => {
    expect(linkPillWidth("Open project in ORMO")).toBeLessThan(
      linkPillWidth("Open portfolio in ORMO"),
    );
    expect(linkPillWidth("Open portfolio in ORMO")).toBeLessThan(320);
  });

  it("estimates line counts", () => {
    expect(linesFor("short", 1000, 24)).toBe(1);
    expect(linesFor("x".repeat(200), 1000, 24)).toBe(3);
  });
});

describe("accent from the brand colour", () => {
  const contrast = (hex: string) => {
    const lum = (i: number) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 1.05 / (0.2126 * lum(0) + 0.7152 * lum(2) + 0.0722 * lum(4) + 0.05);
  };

  it("uses a readable brand colour as it is", () => {
    expect(accentPalette("#2a4c96").accent).toBe("2A4C96");
    expect(accentPalette("#036").accent).toBe("003366");
  });

  it("darkens a pale brand colour until it reads on white", () => {
    const { accent } = accentPalette("#FFD54F");
    expect(accent).not.toBe("FFD54F");
    expect(contrast(accent)).toBeGreaterThanOrEqual(4.5);
  });

  it("falls back to ORMO blue for a missing or invalid colour", () => {
    expect(accentPalette(null).accent).toBe("2251FF");
    expect(accentPalette("teal").accent).toBe("2251FF");
  });

  it("gives a pale bar tint of the accent", () => {
    const { bar } = accentPalette("#2a4c96");
    expect(contrast(bar)).toBeLessThan(2);
  });
});
