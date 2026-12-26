// Loads what the board slides show, only through src/services: the portfolio, programme and
// project lists (stored health from the database views) and each project's overview
// (milestones, last highlight report, open risks and issues, decisions linked to the report).
import type { Health } from "@/data/types";
import {
  fetchPhases,
  listPortfolios,
  listProgrammes,
  listProjects,
  type ProjectSummary,
} from "@/services/hierarchy";
import { getProjectOverviewData, type ProjectOverviewData } from "@/services/project-overview";
import { ServiceError } from "@/services/service-error";
import {
  isLightLogo,
  type DecisionInput,
  type LogoImage,
  type ProgrammeInput,
  type ProjectInput,
} from "./model";

export interface ScopeOption {
  id: string;
  name: string;
  overall: Health;
}

export interface BoardScope {
  portfolios: ScopeOption[];
  programmes: Array<ProgrammeInput & { portfolioId: string }>;
  projects: ProjectSummary[];
  phaseCount: number;
}

/** The lists the builder offers (cheap: no per-project reads). */
export async function loadBoardScope(orgId: string): Promise<BoardScope> {
  const [portfolios, programmes, projects, phases] = await Promise.all([
    listPortfolios(orgId),
    listProgrammes(orgId),
    listProjects(orgId),
    fetchPhases(orgId),
  ]);
  return {
    portfolios: portfolios
      .filter((p) => p.state === "Active")
      .map((p) => ({ id: p.id, name: p.name, overall: p.health })),
    programmes: programmes
      .filter((p) => p.state === "Active")
      .map((p) => ({
        id: p.id,
        portfolioId: p.portfolioId,
        name: p.name,
        overall: p.health,
        managerName: p.managerName,
      })),
    projects: projects.filter((p) => p.state !== "Closed"),
    phaseCount: phases.length,
  };
}

const EMPTY_TEXT = /^(nothing( recorded)?|none|n\/a|-)\.?$/i;

/** Decisions to show: the report's "decisions needed" text and its pending linked decisions. */
export function decisionsFrom(overview: ProjectOverviewData | null): DecisionInput[] {
  const report = overview?.latestReport;
  if (!report) return [];
  const out: DecisionInput[] = report.decisions
    .filter((d) => d.status === "Pending")
    .map((d) => ({ text: `${d.ref ? `${d.ref} ` : ""}${d.title}`, neededBy: d.neededBy }));
  const free = (report.decisionsNeeded ?? "").trim();
  if (free && !EMPTY_TEXT.test(free)) out.unshift({ text: free, neededBy: null });
  return out;
}

/** Shapes one project for the slides from its list row and its overview. */
export function toProjectInput(
  summary: ProjectSummary,
  overview: ProjectOverviewData | null,
  phaseCount: number,
): ProjectInput {
  const report = overview?.latestReport ?? null;
  return {
    id: summary.id,
    code: summary.code,
    name: summary.name,
    programmeId: summary.programmeId,
    programmeName: summary.programmeName,
    phaseName: summary.phaseName,
    phaseIndex: summary.phaseIndex,
    phaseCount,
    managerName: summary.managerName,
    state: summary.state,
    startDate: summary.startDate,
    finishDate: summary.finishDate,
    forecastFinishDate:
      overview?.health?.forecastFinishDate ??
      summary.health.forecastFinishDate ??
      summary.finishDate,
    baselineFinishDate: summary.baselineFinishDate,
    overall: summary.health.overall,
    dimensions: {
      schedule: summary.health.schedule,
      financial: summary.health.financial,
      effort: summary.health.effort,
      issue: summary.health.issue,
      benefit: summary.health.benefit,
    },
    milestones: (overview?.milestones ?? []).map((m) => ({
      title: m.title,
      baselineDate: m.baselineDate,
      forecastDate: m.forecastDate,
      actualDate: m.actualDate,
      slipBand: m.slipBand,
    })),
    report: report && {
      reportingDate: report.reportingDate,
      summary: report.comments,
      done: report.accomplished,
      next: report.planned,
    },
    decisions: decisionsFrom(overview),
    risks: [...(overview?.openRaid ?? [])]
      .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
      .map((r) => ({ title: r.title, score: r.score, kind: r.kind })),
  };
}

/** One slow read out of many shouldn't lose the whole pack: a timed-out one is tried once more. */
async function overviewWithRetry(projectId: string) {
  try {
    return await getProjectOverviewData(projectId);
  } catch (error) {
    if (!(error instanceof ServiceError && (error.kind === "timeout" || error.kind === "network")))
      throw error;
    return getProjectOverviewData(projectId);
  }
}

/** Loads each project's overview, a few at a time, reporting progress. */
export async function loadProjectInputs(
  projects: ProjectSummary[],
  phaseCount: number,
  onProgress?: (done: number, total: number) => void,
): Promise<{ inputs: ProjectInput[]; today: string | null }> {
  const results: Array<ProjectInput | undefined> = new Array(projects.length);
  let today: string | null = null;
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < projects.length) {
      const index = next++;
      const summary = projects[index] as ProjectSummary;
      const overview = await overviewWithRetry(summary.id);
      today ??= overview?.today ?? null;
      results[index] = toProjectInput(summary, overview, phaseCount);
      onProgress?.(++done, projects.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, projects.length) }, worker));
  return { inputs: results.filter((r): r is ProjectInput => !!r), today };
}

/**
 * Reads the organisation's logo as a PNG data URL with its pixel size, so the slides keep its
 * proportions (PowerPoint stretches an image to its box otherwise). Null if it can't be read.
 */
export async function loadLogo(url: string | null | undefined): Promise<LogoImage | null> {
  if (!url) return null;
  try {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.src = url;
    await image.decode();
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    if (!width || !height) return null;
    // Redraw as PNG: PowerPoint can't show every format a browser can (webp, svg).
    const scale = Math.min(1, 600 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const { data: rgba } = context.getImageData(0, 0, canvas.width, canvas.height);
    return {
      data: canvas.toDataURL("image/png"),
      width: canvas.width,
      height: canvas.height,
      light: isLightLogo(rgba),
    };
  } catch {
    return null;
  }
}
