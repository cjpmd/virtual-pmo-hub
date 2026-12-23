// Draws a Project Board deck (board-deck.ts) as an editable PowerPoint file, with the same
// header, colours and fonts as the other board slides (render-pptx.ts). Tables, the plan and the
// heat map are native shapes and text; charts are native PowerPoint charts with their data.
// Load it on demand (it pulls in pptxgenjs).
import type PptxGenJS from "pptxgenjs";
import type {
  Block,
  BoardDeck,
  Cell,
  ChartBlock,
  DecisionsBlock,
  GanttBlock,
  HealthBlock,
  HeatmapBlock,
  Kpi,
  ListBlock,
  RichCell,
  SectionSlide,
  TableBlock,
  Tone,
} from "./board-deck";
import { clip, dayMonth, fraction, roadmapWindow, type Rag, type SlipBand } from "./model";
import {
  BAR,
  BLUE,
  BORDER,
  type Ctx,
  GREY,
  L,
  LIGHT,
  NAVY,
  R,
  RAG,
  SANS,
  SERIF,
  SLIP,
  type Slide,
  W,
  diamond,
  dot,
  draw,
  header,
  hline,
  linesFor,
  px,
  rect,
  sectionLabel,
  startPresentation,
  text,
  vline,
} from "./render-pptx";

const BOTTOM = 996;
const GAP = 48;
// Darker than the status dots, so they read as text on white.
const TONE: Record<Tone, string> = {
  good: "1B7A36",
  warn: "8A5A00",
  bad: "B3261E",
  muted: GREY,
};
const GRID = "E3E7EC";
const RAG_WORD: Record<Rag, string> = { green: "G", amber: "A", red: "R", none: "–" };

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const rich = (cell: Cell): RichCell => (typeof cell === "string" ? { text: cell } : cell);

/** Cuts text to what fits a width in a number of lines (12 pt by default). */
export const fitText = (value: string, width: number, lines: number, font = 24, bold = false) =>
  clip(
    value,
    Math.max(
      4,
      Math.floor((width * lines * (lines > 1 ? 0.92 : 0.98)) / (font * (bold ? 0.55 : 0.51))),
    ),
  );

/** A colour mixed towards white: share 0 is white, 1 the colour. */
const tint = (hex: string, share: number) =>
  [0, 2, 4]
    .map((i) =>
      Math.round(255 + (parseInt(hex.slice(i, i + 2), 16) - 255) * share)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
    .toUpperCase();

function kpiRow(slide: Slide, kpis: Kpi[], y: number): number {
  if (!kpis.length) return y;
  const w = (W - 24 * (kpis.length - 1)) / kpis.length;
  kpis.forEach((k, i) => {
    const x = L + i * (w + 24);
    const colour = k.tone ? TONE[k.tone] : NAVY;
    rect(slide, x, y, 4, 96, k.tone === "bad" ? RAG.red : BLUE);
    // Long values (two amounts, a date) step down so they stay on one line.
    const size = linesFor(k.value, w - 24, 56, 0.52) > 1 ? 20 : 28;
    text(slide, k.value, x + 20, y - 2, w - 24, 60, {
      fontFace: SERIF,
      fontSize: size,
      color: colour,
      valign: "middle",
    });
    text(slide, fitText(k.label, w - 24, 1), x + 20, y + 64, w - 24, 32, {
      fontSize: 12,
      color: GREY,
    });
  });
  return y + 126;
}

function table(slide: Slide, t: TableBlock, box: Box) {
  let y = t.title ? sectionLabel(slide, t.title, box.x, box.y, box.w) : box.y;
  const total = t.columns.reduce((sum, c) => sum + c.w, 0);
  const widths = t.columns.map((c) => (c.w / total) * box.w);
  // Space between a right-aligned or centred column and the left-aligned one after it.
  const pads = t.columns.map((c, i) => (i && !c.align && t.columns[i - 1]?.align ? 22 : 0));
  if (t.rows.length) {
    let x = box.x;
    t.columns.forEach((c, i) => {
      const w = (widths[i] as number) - (pads[i] ?? 0);
      x += pads[i] ?? 0;
      text(slide, fitText(c.label, w - 14, 1, 24, true), x, y, w - 14, 30, {
        fontSize: 12,
        bold: true,
        color: GREY,
        align: c.align ?? "left",
      });
      x += w;
    });
    hline(slide, box.x, y + 36, box.w, t.title ? BORDER : NAVY, t.title ? 0.75 : 1.5);
    y += 40;
    const note = t.note ? 40 : 0;
    const want = { 1: 52, 2: 74, 3: 98 }[t.lines];
    const rowH = Math.min(want, Math.floor((box.y + box.h - y - note) / t.rows.length));
    // A line of 12 pt takes 29 px; squeezed rows show fewer lines.
    const lines = Math.max(1, Math.min(t.lines, Math.floor((rowH - 2) / 29)));
    t.rows.forEach((row, r) => {
      const ry = y + r * rowH;
      let cx = box.x;
      row.forEach((value, i) => {
        const cell = rich(value);
        const w = (widths[i] as number) - (pads[i] ?? 0);
        cx += pads[i] ?? 0;
        const align = t.columns[i]?.align ?? "left";
        const inner = w - 14;
        if (cell.shade !== undefined)
          rect(slide, cx + 2, ry + 3, w - 4, rowH - 6, tint(BLUE, 0.06 + cell.shade * 0.3));
        let tx = cx;
        let tw = inner;
        if (cell.rag) {
          dot(slide, cell.rag, cx, ry + rowH / 2 - 9, 18);
          tx += 28;
          tw -= 28;
        }
        if (cell.bar !== undefined) {
          const track = Math.max(20, inner - 74);
          rect(slide, cx, ry + rowH / 2 - 5, track, 10, GRID);
          if (cell.bar > 0)
            rect(slide, cx, ry + rowH / 2 - 5, track * Math.min(1, cell.bar), 10, BLUE);
          tx = cx + track + 10;
          tw = 66;
        }
        text(
          slide,
          fitText(cell.text, tw, lines, 24, cell.bold),
          cell.shade !== undefined ? cx : tx,
          ry,
          cell.shade !== undefined ? w : tw,
          rowH,
          {
            fontSize: 12,
            bold: !!cell.bold,
            color: cell.tone ? TONE[cell.tone] : NAVY,
            align,
            valign: "middle",
          },
        );
        cx += w;
      });
      hline(slide, box.x, ry + rowH, box.w, BORDER, 0.5);
    });
    y += t.rows.length * rowH;
  }
  if (t.note) text(slide, t.note, box.x, y + 10, box.w, 30, { fontSize: 12, color: GREY });
}

function list(slide: Slide, b: ListBlock, box: Box) {
  const y = sectionLabel(slide, b.title, box.x, box.y, box.w);
  if (!b.items.length) {
    text(slide, b.empty, box.x, y, box.w, 60, { color: GREY });
    return;
  }
  const room = box.y + box.h - y;
  let used = 0;
  const shown: string[] = [];
  for (const item of b.items) {
    const value = fitText(item, box.w - 36, 4, 28);
    const h = linesFor(value, box.w - 36, 28) * 36 + 14;
    if (used + h > room - 40) break;
    shown.push(value);
    used += h;
  }
  const rest = b.items.length - shown.length;
  if (rest) shown.push(`+${rest} more in the highlight report`);
  text(
    slide,
    shown.map((value, i) => ({
      text: value,
      options: {
        bullet: { indent: 14 },
        breakLine: i < shown.length - 1,
        paraSpaceAfter: 7,
        ...(rest && i === shown.length - 1 && { color: GREY }),
      },
    })),
    box.x,
    y,
    box.w,
    room,
    { fontSize: 14 },
  );
}

function chart(ctx: Ctx, slide: Slide, b: ChartBlock, box: Box) {
  const y = sectionLabel(slide, b.title, box.x, box.y, box.w);
  const colour = { accent: BLUE, navy: NAVY, grey: "8A97A6", bar: BAR };
  // A line needs a gap where there's no value yet; finishCharts() removes those points.
  const data = b.series.map((s) => ({
    name: s.name,
    labels: b.labels,
    values: s.values as number[],
  }));
  const every = Math.max(1, Math.ceil(b.labels.length / Math.floor(box.w / 95)));
  const common: PptxGenJS.IChartOpts = {
    x: px(box.x - 8),
    y: px(y),
    w: px(box.w + 8),
    h: px(box.y + box.h - y),
    chartColors: b.series.map((s) => colour[s.colour]),
    showLegend: true,
    legendPos: "t",
    legendFontFace: SANS,
    legendFontSize: 12,
    legendColor: NAVY,
    catAxisLabelFontFace: SANS,
    catAxisLabelFontSize: 11,
    catAxisLabelColor: GREY,
    catAxisLabelFrequency: String(every),
    valAxisLabelFontFace: SANS,
    valAxisLabelFontSize: 11,
    valAxisLabelColor: GREY,
    valAxisLabelFormatCode: b.format,
    valAxisMinVal: 0,
    valGridLine: { color: GRID, size: 0.5 },
    catGridLine: { style: "none" },
    valAxisLineShow: false,
    altText: `${b.title}: ${b.series.map((s) => s.name).join(", ")}`,
  };
  // The forecast can start below zero (credits); let the axis follow the data then.
  if (b.series.some((s) => s.values.some((v) => (v ?? 0) < 0))) delete common.valAxisMinVal;
  if (b.chart === "bar")
    slide.addChart(ctx.pptx.ChartType.bar, data, {
      ...common,
      barDir: "col",
      barGrouping: "clustered",
      barGapWidthPct: 60,
      showValue: true,
      dataLabelPosition: "outEnd",
      dataLabelFontSize: 11,
      dataLabelFontFace: SANS,
      dataLabelColor: NAVY,
      dataLabelFormatCode: "#,##0.#",
    });
  else {
    slide.addChart(ctx.pptx.ChartType.line, data, {
      ...common,
      lineSize: 2.25,
      lineDataSymbol: "none",
      displayBlanksAs: "gap",
    });
  }
}

function heatmap(slide: Slide, b: HeatmapBlock, box: Box) {
  const y = sectionLabel(slide, b.title, box.x, box.y, box.w);
  const axis = 44;
  const size = Math.min((box.w - axis) / 5, (box.y + box.h - y - 84) / 5, 88);
  b.cells.forEach((row, r) => {
    const cy = y + r * size;
    text(slide, String(5 - r), box.x + 14, cy, 24, size, {
      fontSize: 12,
      color: GREY,
      valign: "middle",
    });
    row.forEach((cell, c) => {
      const cx = box.x + axis + c * size;
      rect(
        slide,
        cx + 2,
        cy + 2,
        size - 4,
        size - 4,
        tint(RAG[cell.level], cell.count ? 0.85 : 0.22),
      );
      if (cell.count)
        text(slide, String(cell.count), cx, cy, size, size, {
          fontSize: 18,
          bold: true,
          align: "center",
          valign: "middle",
          color: cell.level === "amber" ? NAVY : "FFFFFF",
        });
    });
  });
  const base = y + size * 5;
  [1, 2, 3, 4, 5].forEach((n, c) =>
    text(slide, String(n), box.x + axis + c * size, base + 4, size, 28, {
      fontSize: 12,
      color: GREY,
      align: "center",
    }),
  );
  text(slide, "Impact across, probability up", box.x + axis, base + 36, size * 5, 30, {
    fontSize: 12,
    color: GREY,
    align: "center",
  });
}

function health(slide: Slide, b: HealthBlock, box: Box) {
  const y = sectionLabel(slide, b.title, box.x, box.y, box.w);
  const labelW = 190;
  const cw = (box.w - labelW) / Math.max(1, b.months.length);
  b.months.forEach((m, i) =>
    text(slide, m, box.x + labelW + i * cw, y, cw, 30, {
      fontSize: 12,
      bold: true,
      color: GREY,
      align: "center",
    }),
  );
  const rowH = 58;
  b.rows.forEach((row, r) => {
    const ry = y + 40 + r * rowH;
    text(slide, row.label, box.x, ry, labelW, rowH, {
      fontSize: 13,
      bold: !!row.strong,
      valign: "middle",
    });
    row.values.forEach((value, i) => {
      const w = Math.min(cw - 12, 72);
      const x = box.x + labelW + i * cw + (cw - w) / 2;
      // The letter keeps the rating readable without colour.
      slide.addText(RAG_WORD[value], {
        shape: "roundRect",
        rectRadius: px(8),
        x: px(x),
        y: px(ry + 11),
        w: px(w),
        h: px(rowH - 22),
        fill: { color: value === "none" ? LIGHT : RAG[value] },
        line: { type: "none" },
        fontFace: SANS,
        fontSize: 12,
        bold: true,
        color: value === "amber" || value === "none" ? NAVY : "FFFFFF",
        align: "center",
        valign: "middle",
        margin: 0,
      });
    });
    hline(slide, box.x, ry + rowH, box.w, BORDER, 0.5);
  });
}

function gantt(ctx: Ctx, slide: Slide, b: GanttBlock, box: Box) {
  const labelW = 500;
  const pctW = 84;
  const trackX = box.x + labelW + pctW + 16;
  const trackW = box.x + box.w - trackX;
  const win = roadmapWindow(
    [
      ...b.rows.map((r) => ({ start: r.start, finish: r.finish, next: null })),
      ...b.milestones.map((m) => ({ start: m.date, finish: m.date, next: null })),
    ].map((r) => ({ ...r, label: "", sub: "", status: { rag: "none" as const, label: "" } })),
    ctx.today,
  );
  const at = (iso: string) => trackX + fraction(iso, win) * trackW;
  const every = Math.max(1, Math.ceil(win.months.length / Math.floor(trackW / 90)));
  let y = box.y;
  win.months.forEach((m, i) => {
    if (i % every) return;
    const year = i === 0 || m.start.slice(5, 7) === "01" || every > 6;
    text(slide, year ? `${m.label} ${m.start.slice(2, 4)}` : m.label, at(m.start) + 4, y, 90, 28, {
      fontSize: 12,
      bold: true,
      color: GREY,
    });
  });
  y += 34;
  hline(slide, box.x, y, box.w, NAVY, 1.5);
  const top = y;
  const noteH = 40;
  const bandH = b.milestones.length ? 152 : 0;
  const rowH = Math.min(60, Math.floor((box.y + box.h - y - bandH - noteH) / b.rows.length));
  const bodyH = bandH + rowH * b.rows.length;
  win.months.forEach((m, i) => {
    if (i && i % every === 0) vline(slide, at(m.start), top, bodyH, GRID, 0.5);
  });

  if (bandH) {
    text(slide, "Milestones", box.x, y, labelW, bandH, { bold: true, valign: "middle" });
    // Labels sit above or below the diamonds, whichever side has room; otherwise the diamond
    // stands alone (the milestones slide has the detail).
    const taken: Array<Array<[number, number]>> = [[], [], [], []];
    b.milestones
      .map((m) => ({ ...m, x: at(m.date) }))
      .sort((p, q) => p.x - q.x)
      .forEach((m) => {
        const value = clip(`${dayMonth(m.date)} ${m.label}`, 34);
        const w = value.length * 11.5 + 12;
        const x = Math.max(trackX, Math.min(m.x - w / 2, box.x + box.w - w));
        const lane = taken.findIndex((spans) =>
          spans.every(([a, z]) => x > z + 8 || x + w < a - 8),
        );
        const cy = y + bandH / 2;
        diamond(slide, m.x, cy, 24, m.delivered ? RAG.green : SLIP[m.band as SlipBand]);
        if (lane < 0) return;
        taken[lane]?.push([x, x + w]);
        text(slide, value, x, cy + ([-42, 14, -68, 40][lane] ?? 14), w, 28, {
          fontSize: 11,
          align: "center",
        });
      });
    y += bandH;
    hline(slide, box.x, y, box.w, BORDER, 0.75);
  }

  b.rows.forEach((row) => {
    const group = row.kind === "group";
    const indent = group ? 0 : 20;
    const label = fitText(row.label, labelW - indent - (row.sub ? 190 : 10), 1, 24, group);
    text(
      slide,
      [
        { text: label, options: { bold: group } },
        ...(row.sub
          ? [{ text: `   ${row.sub}`, options: { color: row.late ? TONE.bad : GREY } }]
          : []),
      ],
      box.x + indent,
      y,
      labelW - indent,
      rowH,
      { fontSize: 12, valign: "middle" },
    );
    text(slide, `${row.percent}%`, box.x + labelW, y, pctW - 14, rowH, {
      fontSize: 12,
      align: "right",
      valign: "middle",
      color: GREY,
    });
    const x1 = at(row.start);
    // The bar covers its last day.
    const x2 = Math.max(x1 + 8, at(row.finish) + trackW / Math.max(1, win.months.length * 30));
    const h = group ? 20 : 14;
    const by = y + rowH / 2 - h / 2;
    rect(slide, x1, by, x2 - x1, h, BAR);
    if (row.percent > 0) rect(slide, x1, by, (x2 - x1) * (row.percent / 100), h, BLUE);
    if (row.late) rect(slide, x2 - 4, by - 4, 8, h + 8, RAG.red);
    y += rowH;
    hline(slide, box.x, y, box.w, BORDER, 0.5);
  });

  const todayX = at(ctx.today);
  vline(slide, todayX, top, bodyH, BLUE, 1.25, true);
  // Key
  const ky = y + 14;
  let kx = trackX;
  const key = (label: string, w: number, mark: () => void) => {
    mark();
    text(slide, label, kx + 44, ky - 2, w, 28, { fontSize: 11, color: GREY });
    kx += 44 + w;
  };
  key("Complete", 104, () => rect(slide, kx, ky + 6, 34, 12, BLUE));
  key("To do", 74, () => rect(slide, kx, ky + 6, 34, 12, BAR));
  key("Has late work", 140, () => rect(slide, kx + 22, ky + 2, 8, 20, RAG.red));
  key("Today", 74, () => vline(slide, kx + 26, ky, 24, BLUE, 1.25, true));
  if (b.note) text(slide, b.note, box.x, ky - 2, trackX - box.x - 20, 28, { color: GREY });
}

function decisionCards(slide: Slide, b: DecisionsBlock, box: Box) {
  const n = b.cards.length;
  const h = Math.min(280, (box.h - 20 * (n - 1)) / n);
  b.cards.forEach((c, i) => {
    const y = box.y + i * (h + 20);
    rect(slide, box.x, y, box.w, h, "FFFFFF", BORDER);
    rect(slide, box.x, y, 6, h, BLUE);
    const mainW = 720;
    const x = box.x + 30;
    text(slide, c.ref.toUpperCase(), x, y + 16, mainW, 26, {
      fontSize: 11,
      bold: true,
      color: BLUE,
      charSpacing: 0.5,
    });
    const title = fitText(c.title, mainW, 2, 32, true);
    const lines = linesFor(title, mainW, 32, 0.52);
    text(slide, title, x, y + 44, mainW, lines * 40, { fontSize: 16, bold: true });
    const cy = y + 50 + lines * 40;
    const room = Math.floor((y + h - 12 - cy) / 30);
    if (c.context && room > 0)
      text(slide, fitText(c.context, mainW, room), x, cy, mainW, room * 30, { color: GREY });
    const ox = x + mainW + 36;
    const ow = 470;
    vline(slide, ox - 18, y + 18, h - 36, BORDER, 0.75);
    text(slide, "OPTIONS", ox, y + 16, ow, 26, { fontSize: 11, bold: true, color: GREY });
    const shown = c.options.slice(0, 3);
    if (!shown.length) text(slide, "None recorded", ox, y + 46, ow, 30, { color: GREY });
    const oh = (h - 56) / Math.max(1, shown.length);
    const perOption = Math.max(1, Math.min(4, Math.floor(oh / 30)));
    shown.forEach((o, k) =>
      text(
        slide,
        fitText(
          `${k + 1}. ${o}${k === 2 && c.options.length > 3 ? ` (+${c.options.length - 3})` : ""}`,
          ow,
          perOption,
        ),
        ox,
        y + 46 + k * oh,
        ow,
        oh,
      ),
    );
    const fx = ox + ow + 36;
    const fw = box.x + box.w - fx - 16;
    vline(slide, fx - 18, y + 18, h - 36, BORDER, 0.75);
    const fh = (h - 28) / 3;
    c.facts.forEach((f, k) => {
      const fy = y + 16 + k * fh;
      text(slide, f.label.toUpperCase(), fx, fy, fw, 24, { fontSize: 11, bold: true, color: GREY });
      text(slide, fitText(f.value, fw, 1, 26, true), fx, fy + 24, fw, 32, {
        fontSize: 13,
        bold: true,
        color: f.tone ? TONE[f.tone] : NAVY,
      });
    });
  });
}

function block(ctx: Ctx, slide: Slide, b: Block, box: Box) {
  switch (b.type) {
    case "table":
      return table(slide, b, box);
    case "list":
      return list(slide, b, box);
    case "chart":
      return chart(ctx, slide, b, box);
    case "gantt":
      return gantt(ctx, slide, b, box);
    case "heatmap":
      return heatmap(slide, b, box);
    case "health":
      return health(slide, b, box);
    case "decisions":
      return decisionCards(slide, b, box);
  }
}

function section(ctx: Ctx, s: SectionSlide) {
  const slide = ctx.pptx.addSlide();
  const y = kpiRow(slide, s.kpis, header(ctx, slide, s.header));
  const h = BOTTOM - y;
  if (!s.right) return block(ctx, slide, s.left, { x: L, y, w: W, h });
  const w = (W - GAP) * (s.split ?? 0.5);
  block(ctx, slide, s.left, { x: L, y, w, h });
  block(ctx, slide, s.right, { x: L + w + GAP, y, w: W - GAP - w, h });
}

/** Builds the presentation object (exported for tests). */
export function buildBoardPresentation(deck: BoardDeck, today: string) {
  const ctx = startPresentation(deck, today);
  deck.slides.forEach((s, i) => {
    if (s.kind === "section") section(ctx, s);
    else draw(ctx, s);
    // A real PowerPoint slide number, so it stays right when slides are moved.
    if (i > 0)
      lastSlide(ctx.pptx).slideNumber = {
        x: px(R - 80),
        y: px(1022),
        w: px(80),
        h: px(28),
        fontFace: SANS,
        fontSize: 11,
        color: GREY,
        align: "right",
        margin: 0,
      };
  });
  return ctx.pptx;
}

/** pptxgenjs keeps the slides it has made, but its types don't show them. */
const lastSlide = (pptx: PptxGenJS) => {
  const slides = (pptx as unknown as { slides: Slide[] }).slides;
  return slides[slides.length - 1] as Slide;
};

const BLANK_POINT = /<c:pt idx="\d+"><c:v><\/c:v><\/c:pt>/g;
/** Dashes the named series (plans and forecasts), which pptxgenjs always draws solid. */
const dashSeries = (xml: string, names: ReadonlySet<string>) =>
  xml.replace(/<c:ser>[\s\S]*?<\/c:ser>/g, (ser) => {
    const name = /<c:tx>[\s\S]*?<c:v>([^<]*)<\/c:v>/.exec(ser)?.[1] ?? "";
    return names.has(name)
      ? ser.replace(/<a:prstDash val="solid"\/>/, '<a:prstDash val="dash"/>')
      : ser;
  });

const BLANK_CELL = /<c r="[A-Z]+\d+"><v><\/v><\/c>/g;

/**
 * pptxgenjs writes an empty value where a line has no point yet. An empty number isn't valid
 * there, so take those points out of the charts and of the workbook behind each chart. The named
 * series are dashed on the way.
 */
export async function finishCharts(
  file: ArrayBuffer,
  dashed: ReadonlySet<string> = new Set(),
): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(file);
  for (const path of Object.keys(zip.files)) {
    if (/^ppt\/charts\/chart\d+\.xml$/.test(path)) {
      const xml = (await zip.file(path)?.async("string")) ?? "";
      zip.file(path, dashSeries(xml.replace(BLANK_POINT, ""), dashed));
    } else if (/^ppt\/embeddings\/.*\.xlsx$/.test(path)) {
      const data = await zip.file(path)?.async("arraybuffer");
      if (!data) continue;
      const book = await JSZip.loadAsync(data);
      const sheet = "xl/worksheets/sheet1.xml";
      const xml = await book.file(sheet)?.async("string");
      if (!xml) continue;
      book.file(sheet, xml.replace(BLANK_CELL, ""));
      zip.file(path, await book.generateAsync({ type: "arraybuffer", compression: "DEFLATE" }));
    }
  }
  return zip.generateAsync({
    type: "blob",
    compression: "DEFLATE",
    mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  });
}

/** Renders the deck and returns the file as a Blob. */
export async function renderBoardDeck(deck: BoardDeck, today: string): Promise<Blob> {
  const pptx = buildBoardPresentation(deck, today);
  const dashed = new Set(
    deck.slides.flatMap((s) =>
      s.kind === "section"
        ? [s.left, s.right].flatMap((b) =>
            b?.type === "chart" ? b.series.filter((x) => x.dash).map((x) => x.name) : [],
          )
        : [],
    ),
  );
  return finishCharts((await pptx.write({ outputType: "arraybuffer" })) as ArrayBuffer, dashed);
}
