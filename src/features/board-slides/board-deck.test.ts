import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import type { TaskView } from "@/services/work-items";
import { data, options, project } from "./__fixtures__/board-project";
import {
  SECTIONS,
  buildBoardDeck,
  buildSections,
  ganttRows,
  hoursInMonth,
  leafTasks,
  type BoardDeckData,
  type SectionKey,
  type SectionSlide,
} from "./board-deck";
import { isLightLogo } from "./model";
import { renderBoardDeck } from "./render-board-deck";

const ALL = new Set(SECTIONS.map((s) => s.key));
const EMPTY: BoardDeckData = {
  today: "2027-01-07",
  overview: null,
  tasks: null,
  raid: null,
  decisions: null,
  changes: null,
  people: new Map(),
  resources: null,
  dependencies: null,
  financials: null,
  benefits: null,
  lessons: null,
  sprints: null,
};
const built = buildSections(options, project, data);
const headline = (key: SectionKey) => built[key].main[0]?.header.headline;
const table = (s: SectionSlide | undefined, side: "left" | "right" = "left") => {
  const block = s?.[side];
  if (block?.type !== "table") throw new Error("not a table");
  return block;
};
const texts = (row: unknown[] | undefined) =>
  (row ?? []).map((c) => (typeof c === "string" ? c : (c as { text: string }).text));

describe("buildSections", () => {
  it("writes each headline from the data", () => {
    expect(headline("decisions")).toBe("2 decisions are pending, the first needed by 14 Jan");
    expect(headline("progress")).toBe(
      "Overall health has been Amber since Dec 26; 3 of 9 milestones delivered",
    );
    expect(headline("plan")).toContain("6 of 17 tasks are complete and 2 are past");
    expect(headline("milestones")).toContain("4 of 6 open milestones are forecast late");
    expect(headline("sprints")).toBe(
      "At the current pace the work finishes on 19 Apr 2027, 14 days after the baseline",
    );
    expect(headline("financials")).toBe(
      "The forecast is £60k over the £744k budget, driven by Licences",
    );
    expect(headline("dependencies")).toContain("1 off track and 1 at risk");
    expect(headline("raid")).toContain("5 open risks and 3 open issues, 2 rated red");
  });

  it("makes no slide for a section with nothing recorded", () => {
    const none = buildSections(options, project, EMPTY);
    for (const { key } of SECTIONS) expect(none[key]).toEqual({ main: [], appendix: [] });
    const deck = buildBoardDeck(options, project, EMPTY, {
      sections: ALL,
      appendix: true,
      taskList: true,
      headlines: {},
    });
    expect(deck.slides.map((s) => s.id)).toEqual(["cover", "summary"]);
  });

  it("never adds cash-releasing and non-cash benefits together", () => {
    expect(headline("benefits")).toContain("£0 of £600k cash-releasing and £26k of £260k non-cash");
    expect(JSON.stringify(built.benefits)).not.toContain("£860k");
  });

  it("shows roles, not names, on the resources slide when asked", () => {
    const roles = buildSections({ ...options, rolesOnly: true }, project, data).resources;
    const text = JSON.stringify(roles);
    for (const person of data.resources?.people ?? []) expect(text).not.toContain(person.name);
    expect(text).toContain("Lead developer");
    expect(headline("resources")).toContain("Jordan Ellis is booked beyond capacity");
  });

  it("counts a worst-first risk list and keeps the rest for the appendix", () => {
    const main = table(built.raid.main[0], "right");
    expect(texts(main.rows[0])[1]).toBe("Critical (20)");
    expect(main.note).toBe("+3 more in the appendix");
    expect(table(built.raid.appendix[0]).rows).toHaveLength(7);
    expect(built.raid.appendix).toHaveLength(2);
  });

  it("puts every pending decision on a slide, three at a time", () => {
    const one = (data.decisions ?? [])[0];
    if (!one) throw new Error("fixture");
    const many = Array.from({ length: 7 }, (_, i) => ({ ...one, id: `d${i}` }));
    const slides = buildSections(options, project, { ...data, decisions: many }).decisions.main;
    expect(slides).toHaveLength(3);
    expect(new Set(slides.map((s) => s.id)).size).toBe(3);
  });

  it("says so when no budget is approved, and doesn't show a variance", () => {
    const f = data.financials;
    if (!f) throw new Error("fixture");
    const s = buildSections(options, project, {
      ...data,
      financials: { ...f, summary: { ...f.summary, hasBaseline: false, budget: 0 } },
    }).financials.main[0];
    expect(s?.header.headline).toContain("no budget has been approved yet");
    expect(s?.kpis[3]?.value).toBe("—");
  });

  it("keeps the top label on one line", () => {
    const long = { ...project, name: "A very long project name that would never fit on one line" };
    for (const { main, appendix } of Object.values(buildSections(options, long, data)))
      for (const s of [...main, ...appendix])
        expect(s.header.tracker.length).toBeLessThanOrEqual(76);
  });
});

describe("ganttRows", () => {
  const task = (id: string, extra: Partial<TaskView> = {}) =>
    ({
      id,
      title: id,
      bucket: "Build",
      start: "01/12/2026",
      finish: "01/01/2027",
      percentComplete: 0,
      status: "not_started",
      ...extra,
    }) as TaskView;

  it("leaves out cancelled tasks, parents and tasks without dates", () => {
    const tasks = [
      task("parent"),
      task("child", { parentId: "parent" }),
      task("cancelled", { status: "cancelled" }),
      task("undated", { undated: true }),
    ];
    expect(leafTasks(tasks).map((t) => t.id)).toEqual(["child", "undated"]);
    const g = ganttRows(tasks, "2027-01-07");
    expect(g.rows.map((r) => r.label)).toEqual(["child"]);
    expect(g).toMatchObject({ total: 2, done: 0, late: 1, undated: 1 });
  });

  it("shows groups with their tasks when they fit, else groups only", () => {
    const few = [task("a"), task("b", { bucket: "Test" })];
    expect(ganttRows(few, "2027-01-07").rows).toHaveLength(4);
    const many = Array.from({ length: 20 }, (_, i) => task(`t${i}`, { bucket: `B${i % 4}` }));
    const g = ganttRows(many, "2027-01-07");
    expect(g.rows.map((r) => r.kind)).toEqual(["group", "group", "group", "group"]);
    expect(g.hidden).toBe(0);
  });
});

describe("hoursInMonth", () => {
  it("counts weekdays inside the booking only", () => {
    // 1–15 January 2027 holds 11 weekdays.
    const booking = { start: "15/12/2026", end: "15/01/2027", hoursPerWeek: 10 };
    expect(hoursInMonth(booking, "2027-01")).toBe(22);
    expect(hoursInMonth(booking, "2027-02")).toBe(0);
  });
});

describe("the logo", () => {
  const pixels = (n: number, rgba: number[]) => Array.from({ length: n }, () => rgba).flat();

  it("spots a white logo on a transparent background, and only that", () => {
    const clear = pixels(50, [0, 0, 0, 0]);
    expect(isLightLogo([...clear, ...pixels(50, [255, 255, 255, 255])])).toBe(true);
    expect(isLightLogo([...clear, ...pixels(50, [20, 40, 90, 255])])).toBe(false);
    expect(isLightLogo(pixels(100, [255, 255, 255, 255]))).toBe(false);
    expect(isLightLogo(clear)).toBe(false);
  });

  it("is on every slide of the deck", async () => {
    const png =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
    const deck = buildBoardDeck(
      { ...options, logo: { data: png, width: 300, height: 100 } },
      project,
      data,
      { sections: ALL, appendix: true, taskList: true, headlines: {} },
    );
    const zip = await JSZip.loadAsync(
      await (await renderBoardDeck(deck, options.today)).arrayBuffer(),
    );
    const slides = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
    expect(slides).toHaveLength(deck.slides.length);
    for (const path of slides)
      expect((await zip.file(path)?.async("string"))?.match(/<p:pic>/g)).toHaveLength(1);
  });
});

describe("the deck", () => {
  const deck = buildBoardDeck(options, project, data, {
    sections: ALL,
    appendix: true,
    taskList: true,
    headlines: { summary: "My own headline", financials: "  " },
  });

  it("uses edited headlines, and keeps the written one when an edit is blank", () => {
    const by = Object.fromEntries(
      deck.slides.map((s) => [s.id, "header" in s ? s.header.headline : ""]),
    );
    expect(by["summary"]).toBe("My own headline");
    expect(by["financials"]).toContain("£60k over");
  });

  it("gives every slide its own id", () => {
    expect(new Set(deck.slides.map((s) => s.id)).size).toBe(deck.slides.length);
  });

  it("points to ORMO, not the appendix, when the appendix is left out", () => {
    const short = buildBoardDeck(options, project, data, {
      sections: ALL,
      appendix: false,
      taskList: false,
      headlines: {},
    });
    expect(JSON.stringify(short.slides)).not.toContain("in the appendix");
    expect(short.slides).toHaveLength(16);
  });

  it("writes a valid file: one slide each, native charts and no empty chart values", async () => {
    const blob = await renderBoardDeck(deck, options.today);
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const names = Object.keys(zip.files);
    expect(names.filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))).toHaveLength(
      deck.slides.length,
    );
    const charts = names.filter((f) => /^ppt\/charts\/chart\d+\.xml$/.test(f));
    expect(charts).toHaveLength(4);
    for (const path of charts) {
      const xml = (await zip.file(path)?.async("string")) ?? "";
      expect(xml).not.toContain("<c:v></c:v>");
      expect(xml).not.toMatch(/NaN|undefined|null/);
    }
    const all = await Promise.all(
      names
        .filter((f) => /slides\/slide\d+\.xml$/.test(f))
        .map((f) => zip.file(f)?.async("string")),
    );
    for (const xml of all) expect(xml).not.toMatch(/NaN|undefined/);
    const spend = (await zip.file(charts[3] as string)?.async("string")) ?? "";
    expect(spend).toContain('<a:prstDash val="dash"/>');
  });
});
