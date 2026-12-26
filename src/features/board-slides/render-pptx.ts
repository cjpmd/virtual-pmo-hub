// Draws a SlideDeck (model.ts) as a PowerPoint file with pptxgenjs, in native text and shapes
// so people can edit the slides afterwards. Load it on demand (it pulls in pptxgenjs).
//
// Coordinates are written in pixels of a 1920 × 1080 canvas (the slide designs) and converted
// to inches for the 13.333 × 7.5 in widescreen layout; font sizes in pixels become points at
// half their value (24 px → 12 pt). Headlines use Georgia and body text Arial, which every
// PowerPoint installation has.
import PptxGenJS from "pptxgenjs";
import {
  type AgendaSlide,
  type BoardSlide,
  type CoverSlide,
  type Fact,
  type Header,
  type PortfolioSlide,
  type ProgrammeSlide,
  type ProjectSlide,
  type Rag,
  type RoadmapRow,
  type SlideDeck,
  type SlipBand,
  clip,
  dayMonth,
  fraction,
  roadmapWindow,
  timelinePoints,
} from "./model";

const SCALE = 13.333 / 1920;
export const px = (n: number) => Math.round(n * SCALE * 1000) / 1000;
const pt = (n: number) => Math.round(n * 5) / 10;

export const NAVY = "0B1F33";
const DEFAULT_ACCENT = "2251FF";
// The accent follows the organisation's brand colour; set at the start of each (synchronous)
// buildPresentation call. Status colours (RAG) never change.
export let BLUE = DEFAULT_ACCENT;
export const GREY = "51606F";
export const LIGHT = "EEF1F5";
export const BORDER = "DDE2E8";
const PAPER = "FBFBF9";
export let BAR = "B3C5FF";

const luminance = (hex: string) => {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
};
const mix = (hex: string, toward: number, share: number) =>
  [0, 2, 4]
    .map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16);
      return Math.round(c + (toward - c) * share)
        .toString(16)
        .padStart(2, "0");
    })
    .join("")
    .toUpperCase();

/**
 * The slide accent from a brand colour: the colour itself, darkened until it reads on white
 * (contrast at least 4.5:1, as it is used for text), and a pale tint of it for chart bars.
 * Anything that isn't a 3- or 6-digit hex colour gives ORMO blue.
 */
export function accentPalette(brand: string | null | undefined): { accent: string; bar: string } {
  let hex = (brand ?? "").trim().replace(/^#/, "").toUpperCase();
  if (/^[0-9A-F]{3}$/.test(hex)) hex = hex.replace(/./g, (c) => c + c);
  if (!/^[0-9A-F]{6}$/.test(hex)) return { accent: DEFAULT_ACCENT, bar: "B3C5FF" };
  let accent = hex;
  for (let i = 0; i < 20 && 1.05 / (luminance(accent) + 0.05) < 4.5; i++)
    accent = mix(accent, 0, 0.1);
  return { accent, bar: mix(accent, 255, 0.65) };
}
export const SERIF = "Georgia";
export const SANS = "Arial";
export const RAG: Record<Rag, string> = {
  green: "1E8E3E",
  amber: "E8A317",
  red: "C62828",
  none: "9AA7B6",
};
export const SLIP: Record<SlipBand, string> = {
  on_time: "1E8E3E",
  minor: "E8A317",
  material: "E07B39",
  severe: "C62828",
};

export const L = 128;
export const R = 1792;
export const W = R - L;

export type Slide = PptxGenJS.Slide;
type TextOpts = PptxGenJS.TextPropsOptions;

export interface Ctx {
  pptx: PptxGenJS;
  deck: Pick<SlideDeck, "title" | "logo" | "accent">;
  today: string;
}

export function text(
  slide: Slide,
  value: string | PptxGenJS.TextProps[],
  x: number,
  y: number,
  w: number,
  h: number,
  o: TextOpts = {},
) {
  slide.addText(value, {
    x: px(x),
    y: px(y),
    w: px(w),
    h: px(h),
    fontFace: SANS,
    fontSize: 12,
    color: NAVY,
    margin: 0,
    valign: "top",
    fit: "none",
    ...o,
  });
}

export function rect(
  slide: Slide,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  line?: string,
) {
  slide.addShape("rect", {
    x: px(x),
    y: px(y),
    w: px(w),
    h: px(h),
    fill: { color: fill },
    line: line ? { color: line, width: 0.75 } : { type: "none" },
  });
}

export function hline(
  slide: Slide,
  x: number,
  y: number,
  w: number,
  color: string,
  weight = 1,
  dash = false,
) {
  slide.addShape("line", {
    x: px(x),
    y: px(y),
    w: px(w),
    h: 0,
    line: { color, width: weight, ...(dash ? { dashType: "dash" as const } : {}) },
  });
}

export function vline(
  slide: Slide,
  x: number,
  y: number,
  h: number,
  color: string,
  weight = 1,
  dash = false,
) {
  slide.addShape("line", {
    x: px(x),
    y: px(y),
    w: 0,
    h: px(h),
    line: { color, width: weight, ...(dash ? { dashType: "dash" as const } : {}) },
  });
}

export function dot(slide: Slide, rag: Rag, x: number, y: number, size = 20) {
  slide.addShape("ellipse", {
    x: px(x),
    y: px(y),
    w: px(size),
    h: px(size),
    fill: { color: RAG[rag] },
    line: { type: "none" },
  });
}

export function diamond(slide: Slide, x: number, y: number, size: number, color: string) {
  slide.addShape("diamond", {
    x: px(x - size / 2),
    y: px(y - size / 2),
    w: px(size),
    h: px(size),
    fill: { color },
    line: { type: "none" },
  });
}

export const sectionLabel = (slide: Slide, label: string, x: number, y: number, w: number) => {
  text(slide, label.toUpperCase(), x, y, w, 32, {
    fontSize: 12,
    bold: true,
    color: GREY,
    charSpacing: 1,
  });
  hline(slide, x, y + 40, w, NAVY, 1.5);
  return y + 54;
};

/** Rough lines a string takes in a box (Arial ≈ 0.52 em a character, Georgia ≈ 0.5). */
export const linesFor = (value: string, widthPx: number, fontPx: number, em = 0.52) =>
  Math.max(1, Math.ceil((value.length * fontPx * em) / widthPx));

/** Shortens a string to one line of a row, so it never runs into the row below. */
export const oneLine = (value: string, widthPx: number, bold = false, fontPx = 24) =>
  clip(value, Math.floor(widthPx / (fontPx * (bold ? 0.56 : 0.5))));

/**
 * Places the logo inside a box, keeping its proportions (left and top aligned). Where it wouldn't
 * show, it sits on a tile: white for a dark logo on the navy cover, navy for a white one on paper.
 */
function addLogo(
  ctx: Ctx,
  slide: Slide,
  box: { x: number; y: number; w: number; h: number },
  on: "navy" | "paper",
) {
  const logo = ctx.deck.logo;
  if (!logo || !logo.width || !logo.height) return;
  const tile = on === "navy" ? !logo.light : !!logo.light;
  const pad = tile ? Math.round(box.h * 0.12) : 0;
  const scale = Math.min((box.w - pad * 2) / logo.width, (box.h - pad * 2) / logo.height);
  const w = logo.width * scale;
  const h = logo.height * scale;
  if (tile)
    slide.addShape("roundRect", {
      x: px(box.x),
      y: px(box.y),
      w: px(w + pad * 2),
      h: px(h + pad * 2),
      rectRadius: px(Math.round(box.h * 0.06)),
      fill: { color: on === "navy" ? "FFFFFF" : NAVY },
      line: { type: "none" },
    });
  slide.addImage({
    data: logo.data,
    x: px(box.x + pad),
    y: px(box.y + pad),
    w: px(w),
    h: px(h),
    altText: "Organisation logo",
  });
}

const COVER_LOGO = { x: L, y: 104, w: 520, h: 210 };
const SLIDE_LOGO = { x: L, y: 30, w: 260, h: 82 };

/** Width of the "Open … in ORMO" pill for a label (9 pt bold Arial, plus the arrow and padding). */
export const linkPillWidth = (label: string) => Math.round((label.length + 3) * 18 * 0.56 + 40);

/**
 * A slim outlined pill in the header's empty top-right corner, level with the logo, linking back to
 * the same record in ORMO. The link sits on the text run (PowerPoint, Keynote and Google Slides
 * all follow it in presenter mode; Ctrl/Cmd-click while editing), so the run keeps its own colour
 * and has no underline.
 */
function linkPill(slide: Slide, label: string, url: string) {
  const h = 34;
  const w = linkPillWidth(label);
  slide.addText(
    [
      {
        text: `${label}  →`,
        options: {
          hyperlink: { url, tooltip: url },
          color: BLUE,
          underline: { style: "none" },
        },
      },
    ],
    {
      shape: "roundRect",
      rectRadius: px(h / 2),
      x: px(R - w),
      y: px(72 - h / 2),
      w: px(w),
      h: px(h),
      fill: { color: "FFFFFF" },
      line: { color: BLUE, width: 0.75 },
      fontFace: SANS,
      fontSize: 9,
      bold: true,
      charSpacing: 0.3,
      color: BLUE,
      align: "center",
      valign: "middle",
      margin: 0,
      fit: "none",
      objectName: "Open in ORMO",
    },
  );
}

// ---- Shared header ------------------------------------------------------------------------

export function header(ctx: Ctx, slide: Slide, h: Header): number {
  slide.background = { color: PAPER };
  addLogo(ctx, slide, SLIDE_LOGO, "paper");
  if (h.link) linkPill(slide, h.link.label, h.link.url);
  text(slide, h.tracker.toUpperCase(), L, 128, 1300, 32, {
    fontSize: 12,
    bold: true,
    color: BLUE,
    charSpacing: 1,
  });
  if (h.status) {
    dot(slide, h.status.rag, 1512, 130, 26);
    text(slide, `STATUS: ${h.status.label.toUpperCase()}`, 1548, 128, 244, 32, {
      fontSize: 12,
      bold: true,
      charSpacing: 1,
    });
  }
  const lines = Math.min(3, linesFor(h.headline, 1560, 48, 0.48));
  const height = lines * 56;
  text(slide, h.headline, L, 176, 1560, height + 8, {
    fontFace: SERIF,
    fontSize: 24,
    color: NAVY,
    lineSpacingMultiple: 0.95,
  });
  const ruleY = 176 + height + 22;
  hline(slide, L, ruleY, W, NAVY, 1);
  return ruleY + 26;
}

function factsRow(slide: Slide, facts: Fact[], y: number): number {
  const widths = [470, 360, 330, 441];
  let x = L;
  facts.slice(0, 4).forEach((f, i) => {
    const w = widths[i] ?? 360;
    rect(slide, x, y, 4, 64, BLUE);
    text(slide, f.label.toUpperCase(), x + 18, y, w - 24, 28, {
      fontSize: 11,
      bold: true,
      color: GREY,
      charSpacing: 0.5,
    });
    text(slide, f.value, x + 18, y + 30, w - 24, 36, { fontSize: 13, bold: true });
    x += w + 21;
  });
  return y + 84;
}

const DECISIONS_Y = 900;

function decisionsBand(slide: Slide, decisions: string[], y = DECISIONS_Y) {
  const has = decisions.length > 0;
  rect(slide, L, y, W, 64, LIGHT);
  rect(slide, L, y, 6, 64, has ? RAG.amber : RAG.none);
  text(slide, "DECISIONS NEEDED", L + 28, y + 18, 280, 32, {
    fontSize: 12,
    bold: true,
    color: GREY,
    charSpacing: 1,
  });
  // The band holds two lines, so two long decisions share them.
  const shown = decisions
    .slice(0, 2)
    .map((d) => clip(d, decisions.length > 1 ? 90 : 190))
    .join("  ·  ");
  const more = decisions.length > 2 ? `  (+${decisions.length - 2} more)` : "";
  text(slide, has ? `${shown}${more}` : "None this period", L + 320, y + 10, W - 340, 48, {
    fontSize: 12,
    valign: "middle",
    color: has ? NAVY : GREY,
  });
}

function healthRows(slide: Slide, items: ProjectSlide["health"], x: number, y: number, w: number) {
  items.forEach((item, i) => {
    const ry = y + i * 34;
    text(slide, item.label, x, ry, w - 200, 30, { fontSize: 12, bold: !!item.strong });
    dot(slide, item.status.rag, x + w - 150, ry + 6, 18);
    text(slide, item.status.label, x + w - 124, ry, 124, 30, {
      fontSize: 12,
      color: item.status.rag === "none" ? GREY : NAVY,
    });
    hline(slide, x, ry + 32, w, BORDER, 0.5);
  });
  return y + items.length * 34;
}

// ---- Roadmap (portfolio and programme) --------------------------------------------------------

function roadmap(ctx: Ctx, slide: Slide, rows: RoadmapRow[], y: number, rowH = 68) {
  const labelW = 520;
  const trackX = L + labelW + 24;
  const trackW = R - trackX;
  const win = roadmapWindow(rows, ctx.today);
  const step = win.months.length > 12 ? 3 : win.months.length > 8 ? 2 : 1;
  win.months.forEach((m, i) => {
    const x = trackX + fraction(m.start, win) * trackW;
    if (i % step === 0)
      text(slide, m.label, x + 6, y, 80, 28, { fontSize: 12, bold: true, color: GREY });
  });
  const todayX = trackX + fraction(ctx.today, win) * trackW;
  text(slide, "Today", todayX + 6, y + 30, 100, 28, { fontSize: 12, bold: true, color: BLUE });
  const top = y + 62;
  // The rows end above the decisions band, however tall the headline is.
  if (rows.length) rowH = Math.min(rowH, Math.floor((DECISIONS_Y - 12 - top) / rows.length));
  // Short rows have room for one line of text: the name alone, with a thinner bar.
  const tight = rowH < 52;
  hline(slide, L, top, W, NAVY, 1.5);
  rows.forEach((row, i) => {
    const ry = top + i * rowH;
    dot(slide, row.status.rag, L, ry + rowH / 2 - 10, 20);
    text(
      slide,
      oneLine(row.label, labelW - 40, true),
      L + 34,
      tight ? ry + rowH / 2 - 14 : ry + 8,
      labelW - 40,
      28,
      {
        fontSize: 12,
        bold: true,
      },
    );
    if (!tight)
      text(slide, oneLine(row.sub, labelW - 40), L + 34, ry + 34, labelW - 40, 28, {
        fontSize: 12,
        color: GREY,
      });
    win.months.forEach((m, k) => {
      if (k === 0) return;
      const x = trackX + fraction(m.start, win) * trackW;
      vline(slide, x, ry, rowH, "E3E7EC", 0.5);
    });
    if (row.start && row.finish) {
      const x1 = trackX + fraction(row.start, win) * trackW;
      const x2 = trackX + fraction(row.finish, win) * trackW;
      slide.addShape("roundRect", {
        x: px(x1),
        y: px(ry + rowH - (tight ? 12 : 26)),
        w: px(Math.max(6, x2 - x1)),
        h: px(tight ? 8 : 12),
        fill: { color: BAR },
        line: { type: "none" },
        rectRadius: 0.04,
      });
      // In a short row the date would sit under the milestone label.
      if (x2 + 120 < R + 40 && !(tight && row.next))
        text(slide, dayMonth(row.finish), x2 + 10, ry + rowH - 36, 110, 28, {
          fontSize: 12,
          color: GREY,
        });
    }
    if (row.next) {
      const mx = trackX + fraction(row.next.date, win) * trackW;
      diamond(slide, mx, ry + rowH - (tight ? 8 : 20), tight ? 14 : 22, NAVY);
      const label = `Next: ${row.next.label}, ${dayMonth(row.next.date)}`;
      const lw = Math.min(660, label.length * 13);
      const lx = Math.min(mx - 11, R - lw);
      text(slide, label, lx, tight ? ry + 1 : ry + 4, lw, 28, { fontSize: 12 });
    }
    hline(slide, L, ry + rowH, W, BORDER, 0.5);
  });
  vline(slide, todayX, top, rows.length * rowH, BLUE, 1, true);
  return top + rows.length * rowH;
}

// ---- Slides ----------------------------------------------------------------------------------

function cover(ctx: Ctx, s: CoverSlide) {
  const slide = ctx.pptx.addSlide();
  slide.background = { color: NAVY };
  addLogo(ctx, slide, COVER_LOGO, "navy");
  const lines = Math.min(3, linesFor(s.title, 1600, 96, 0.48));
  const titleTop = 740 - lines * 112;
  rect(slide, L, titleTop - 40, 120, 6, BLUE);
  text(slide, s.title, L, titleTop, 1600, lines * 112, {
    fontFace: SERIF,
    fontSize: 48,
    color: "FFFFFF",
    valign: "bottom",
  });
  if (s.forumName) text(slide, s.forumName, L, 760, 1600, 56, { fontSize: 20, color: "FFFFFF" });
  text(slide, [s.orgName, s.dateLabel].filter(Boolean).join("  |  "), L, 850, 1600, 44, {
    fontSize: 14,
    color: "C9D1DA",
  });
}

function agenda(ctx: Ctx, s: AgendaSlide) {
  const slide = ctx.pptx.addSlide();
  slide.background = { color: PAPER };
  addLogo(ctx, slide, SLIDE_LOGO, "paper");
  text(slide, s.tracker.toUpperCase(), L, 128, 1300, 32, {
    fontSize: 12,
    bold: true,
    color: BLUE,
    charSpacing: 1,
  });
  text(slide, "Agenda", L, 176, 1200, 90, { fontFace: SERIF, fontSize: 36 });
  const items = s.items.slice(0, 8);
  const rowH = items.length > 5 ? 76 : 100;
  items.forEach((item, i) => {
    const y = 300 + i * rowH;
    hline(slide, L, y, W, NAVY, 1.5);
    text(slide, String(i + 1).padStart(2, "0"), L, y + 14, 140, rowH - 20, {
      fontFace: SERIF,
      fontSize: rowH > 80 ? 36 : 28,
      color: BLUE,
    });
    text(slide, item, L + 188, y + 22, W - 188, rowH - 30, { fontSize: 22, bold: true });
  });
}

function portfolio(ctx: Ctx, s: PortfolioSlide) {
  const slide = ctx.pptx.addSlide();
  let y = header(ctx, slide, s.header);
  s.kpis.forEach((k, i) => {
    const x = L + i * 421;
    rect(slide, x, y, 4, 124, BLUE);
    text(slide, k.value, x + 20, y, 380, 80, { fontFace: SERIF, fontSize: 36, valign: "middle" });
    text(slide, k.label, x + 20, y + 86, 380, 36, { fontSize: 12, color: GREY });
  });
  y += 150;
  const space = 900 - 20 - (s.exceptions.length ? 56 : 0) - (s.moreRows ? 34 : 0) - y - 62;
  const rowH = Math.max(36, Math.min(68, Math.floor(space / Math.max(1, s.rows.length))));
  if (s.rows.length) y = roadmap(ctx, slide, s.rows, y, rowH);
  else text(slide, "No active projects in this portfolio.", L, y, W, 40, { color: GREY });
  if (s.moreRows) {
    text(slide, `+${s.moreRows} more not shown`, L, y + 6, W, 28, { fontSize: 12, color: GREY });
    y += 34;
  }
  if (s.exceptions.length) {
    const shown = s.exceptions.slice(0, 6).join(", ");
    const more = s.exceptions.length > 6 ? ` and ${s.exceptions.length - 6} more` : "";
    text(slide, `Amber and red: ${shown}${more}`, L, y + 14, W, 36, { fontSize: 12, bold: true });
  }
  decisionsBand(slide, s.decisions);
}

function programme(ctx: Ctx, s: ProgrammeSlide) {
  const slide = ctx.pptx.addSlide();
  let y = header(ctx, slide, s.header);
  y = factsRow(slide, s.facts, y);
  if (s.layout === "cards") {
    const n = Math.max(1, s.cards.length);
    const gap = 24;
    const cw = (W - gap * (n - 1)) / n;
    const ch = 196;
    s.cards.forEach((c, i) => {
      const x = L + i * (cw + gap);
      rect(slide, x, y, cw, ch, "FFFFFF", BORDER);
      rect(slide, x, y, cw, 4, NAVY);
      dot(slide, c.status.rag, x + 22, y + 26, 20);
      text(slide, oneLine(c.name, cw - 76, true, 28), x + 54, y + 20, cw - 76, 34, {
        fontSize: 14,
        bold: true,
      });
      text(slide, c.meta, x + 22, y + 60, cw - 44, 30, { fontSize: 12, color: GREY });
      text(
        slide,
        [{ text: "Next: ", options: { bold: true } }, { text: c.next }],
        x + 22,
        y + 92,
        cw - 44,
        30,
        { fontSize: 12 },
      );
      text(slide, c.summary, x + 22, y + 124, cw - 44, 66, { fontSize: 12 });
    });
    y += ch + 24;
    if (s.roadmap.length) roadmap(ctx, slide, s.roadmap, y, 60);
  } else {
    const cols = [
      { label: "Project", w: 500 },
      { label: "Status", w: 190 },
      { label: "Phase", w: 280 },
      { label: "Forecast finish", w: 310 },
      { label: "Next milestone", w: 384 },
    ];
    let x = L;
    cols.forEach((c) => {
      text(slide, c.label.toUpperCase(), x, y, c.w - 16, 30, {
        fontSize: 12,
        bold: true,
        color: GREY,
        charSpacing: 1,
      });
      x += c.w;
    });
    hline(slide, L, y + 38, W, NAVY, 1.5);
    let ry = y + 46;
    s.table.forEach((row) => {
      let cx = L;
      const cells = [row.name, row.status.label, row.phase, row.finish, row.next];
      cells.forEach((cell, k) => {
        const c = cols[k] as { w: number };
        if (k === 1) {
          dot(slide, row.status.rag, cx, ry + 10, 18);
          text(slide, cell, cx + 28, ry + 4, c.w - 40, 30, { fontSize: 12 });
        } else
          text(slide, oneLine(cell, c.w - 16, k === 0), cx, ry + 4, c.w - 16, 30, {
            fontSize: 12,
            bold: k === 0,
          });
        cx += c.w;
      });
      hline(slide, L, ry + 42, W, BORDER, 0.5);
      ry += 46;
    });
  }
  decisionsBand(slide, s.decisions);
}

function project(ctx: Ctx, s: ProjectSlide) {
  const slide = ctx.pptx.addSlide();
  let y = header(ctx, slide, s.header);
  y = factsRow(slide, s.facts, y);
  const mainW = 1080;
  const railX = L + mainW + 64;
  const railW = R - railX;
  const top = y;

  // Milestones
  let my = sectionLabel(slide, s.milestoneTitle, L, y, mainW);
  if (s.milestoneMode === "none") {
    text(slide, "No milestones recorded", L, my, mainW, 30, { color: GREY });
    my += 40;
  } else if (s.milestoneMode === "table") {
    const cols = [
      { label: "Milestone", w: 470 },
      { label: "Baseline", w: 170 },
      { label: "Forecast", w: 170 },
      { label: "Slip", w: 270 },
    ];
    let x = L;
    cols.forEach((c) => {
      text(slide, c.label, x, my, c.w - 12, 28, { fontSize: 12, bold: true, color: GREY });
      x += c.w;
    });
    my += 34;
    s.milestones.forEach((m) => {
      text(slide, m.title, L, my + 4, 458, 30, { fontSize: 12 });
      text(slide, m.baseline, L + 470, my + 4, 158, 30, { fontSize: 12 });
      text(slide, m.delivered ? `${m.forecast} ✓` : m.forecast, L + 640, my + 4, 158, 30, {
        fontSize: 12,
      });
      dot(
        slide,
        m.delivered
          ? "green"
          : m.slip.band === "on_time"
            ? "green"
            : m.slip.band === "severe"
              ? "red"
              : "amber",
        L + 810,
        my + 10,
        18,
      );
      text(slide, m.delivered ? "Delivered" : m.slip.label, L + 838, my + 4, 240, 30, {
        fontSize: 12,
        bold: true,
      });
      hline(slide, L, my + 40, mainW, BORDER, 0.5);
      my += 44;
    });
  } else {
    const pts = timelinePoints(s.milestones);
    const first = pts[0]?.date ?? ctx.today;
    const last = pts[pts.length - 1]?.date ?? ctx.today;
    const from = [first, ctx.today].sort()[0] as string;
    const to = [last, ctx.today].sort()[1] as string;
    const pad = Math.max(7, Math.round(((Date.parse(to) - Date.parse(from)) / 86_400_000) * 0.04));
    const win = {
      from: new Date(Date.parse(from) - pad * 86_400_000).toISOString().slice(0, 10),
      to: new Date(Date.parse(to) + pad * 86_400_000).toISOString().slice(0, 10),
    };
    const axisY = my + 86;
    hline(slide, L, axisY, mainW, "C9D1DA", 1.5);
    const tx = L + fraction(ctx.today, win) * mainW;
    vline(slide, tx, axisY - 26, 52, BLUE, 1, true);
    // Labels alternate above and below; each gives way to its neighbour in the same lane.
    const spans = pts.map((p) => {
      const x = L + fraction(p.date, win) * mainW;
      const right = x + 300 > L + mainW;
      return { from: right ? x - 290 : x - 10, to: right ? x + 10 : x + 290, right };
    });
    spans.forEach((a, i) => {
      const b = spans[i + 2];
      if (!b || a.to <= b.from - 12) return;
      if (b.right) b.from = Math.min(b.to - 110, Math.max(b.from, (a.from + b.to) / 2));
      if (!a.right) a.to = Math.max(a.from + 70, Math.min(a.to, b.from - 12));
      else if (b.right) b.from = Math.min(b.to - 70, Math.max(b.from, a.to + 12));
    });
    pts.forEach((p, i) => {
      const x = L + fraction(p.date, win) * mainW;
      slide.addShape("ellipse", {
        x: px(x - 11),
        y: px(axisY - 11),
        w: px(22),
        h: px(22),
        fill: { color: p.delivered ? "FFFFFF" : SLIP[p.band] },
        line: { color: p.delivered ? RAG.green : SLIP[p.band], width: 1.5 },
      });
      const above = i % 2 === 0;
      const { from: lx, to, right } = spans[i] as (typeof spans)[number];
      const lw = to - lx;
      text(
        slide,
        [
          {
            text: `${dayMonth(p.date)}${p.delivered ? " ✓" : ""}`,
            options: { bold: true, breakLine: true },
          },
          { text: clip(p.label, Math.max(6, Math.floor(lw / 12))) },
        ],
        lx,
        above ? my : axisY + 26,
        lw,
        64,
        { fontSize: 12, align: right ? "right" : "left", valign: above ? "bottom" : "top" },
      );
    });
    // "Today" goes below or above its line, wherever no milestone label is in the way.
    const free = (lane: number) =>
      spans.every((s, i) => i % 2 !== lane || s.to < tx - 40 || s.from > tx + 40);
    if (free(1) || free(0))
      text(slide, "Today", Math.max(L, tx - 40), free(1) ? axisY + 30 : axisY - 56, 80, 28, {
        fontSize: 12,
        bold: true,
        color: BLUE,
        align: "center",
      });
    my = axisY + 100;
  }

  // Summary / Done / Next
  const cy = Math.min(Math.max(my + 32, top + 180), 700);
  const colW = (mainW - 48) / 3;
  (
    [
      ["Summary", s.summary],
      ["Done", s.done],
      ["Next", s.next],
    ] as const
  ).forEach(([label, body], i) => {
    const x = L + i * (colW + 24);
    const by = sectionLabel(slide, label, x, cy, colW);
    text(slide, body, x, by, colW, 880 - by, { fontSize: 12 });
  });

  // Rail
  rect(slide, railX, top, railW, 880 - top, LIGHT);
  let ry = sectionLabel(slide, "Health", railX + 28, top + 20, railW - 56);
  ry = healthRows(slide, s.health, railX + 28, ry, railW - 56) + 24;
  ry = sectionLabel(slide, "Risks & issues", railX + 28, ry, railW - 56);
  if (s.risks.length === 0)
    text(slide, "No open risks or issues", railX + 28, ry, railW - 56, 30, { color: GREY });
  // Two lines a risk when the panel has room, else one.
  const riskRoom = 882 - ry - (s.moreRisks ? 30 : 0);
  const riskLines = riskRoom >= s.risks.length * 66 ? 2 : 1;
  const riskH = riskLines === 2 ? 66 : 30;
  const fits = Math.max(0, Math.min(s.risks.length, Math.floor(riskRoom / riskH)));
  const perLine = Math.floor((railW - 56) / 12.4);
  s.risks.slice(0, fits).forEach((r, i) =>
    text(slide, clip(r, perLine * riskLines), railX + 28, ry + i * riskH, railW - 56, riskH, {
      fontSize: 12,
    }),
  );
  const unseen = s.moreRisks + s.risks.length - fits;
  if (unseen)
    text(slide, `+${unseen} more`, railX + 28, ry + fits * riskH, railW - 56, 28, {
      fontSize: 12,
      color: GREY,
    });

  decisionsBand(slide, s.decisions);
}

export function draw(ctx: Ctx, s: BoardSlide) {
  switch (s.kind) {
    case "cover":
      return cover(ctx, s);
    case "agenda":
      return agenda(ctx, s);
    case "portfolio":
      return portfolio(ctx, s);
    case "programme":
      return programme(ctx, s);
    case "project":
      return project(ctx, s);
  }
}

/** A new widescreen presentation in the organisation's accent colour. */
export function startPresentation(deck: Ctx["deck"], today: string): Ctx {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  ({ accent: BLUE, bar: BAR } = accentPalette(deck.accent));
  pptx.title = deck.title;
  pptx.company = "ORMO PMO";
  return { pptx, deck, today };
}

/** Builds the presentation object (exported for tests). */
export function buildPresentation(deck: SlideDeck, today: string) {
  const ctx = startPresentation(deck, today);
  deck.slides.forEach((s) => draw(ctx, s));
  return ctx.pptx;
}

/** Renders the deck and returns the file as a Blob. */
export async function renderDeck(deck: SlideDeck, today: string): Promise<Blob> {
  const pptx = buildPresentation(deck, today);
  return (await pptx.write({ outputType: "blob" })) as Blob;
}
