// Which records list pages show: those of the portfolio picked on Portfolio › Overview (the same
// per-browser choice, useCurrentPortfolio). Pages filter what they have already loaded; nothing
// here is a permission, so a record outside the selection is still reachable by its own page.
import { useMemo } from "react";
import { useCurrentPortfolio } from "@/hooks/use-current-portfolio";
import { useProgrammesLight, useProjects } from "@/hooks/use-hierarchy";

export interface PortfolioScope {
  /** The selected portfolio; undefined while portfolios load or when there are none. */
  portfolioId: string | undefined;
  portfolioName: string | undefined;
  workspaceId: string | undefined;
  /** True once the selection and the project and programme lists it needs have loaded. */
  ready: boolean;
  /** True when the organisation has more than one portfolio, so the selection matters. */
  narrows: boolean;
  inPortfolio: (portfolioId: string | null | undefined) => boolean;
  hasProject: (projectId: string | null | undefined) => boolean;
  hasProgramme: (programmeId: string | null | undefined) => boolean;
  /**
   * A record linked to a project or, failing that, a programme or portfolio; one linked to none
   * of them (workspace-wide) shows with every portfolio of its workspace.
   */
  covers: (link: {
    projectId?: string | null | undefined;
    programmeId?: string | null | undefined;
    portfolioId?: string | null | undefined;
    workspaceId?: string | null | undefined;
  }) => boolean;
}

/** Ids of the portfolio's projects and programmes. Pure, for tests. */
export function scopeIds(
  portfolioId: string | undefined,
  projects: { id: string; portfolioId: string | null }[],
  programmes: { id: string; portfolioId: string }[],
) {
  return {
    projects: new Set(projects.filter((p) => p.portfolioId === portfolioId).map((p) => p.id)),
    programmes: new Set(programmes.filter((p) => p.portfolioId === portfolioId).map((p) => p.id)),
  };
}

/** The scope for a selected portfolio. Pure, so the hook and the tests share it. */
export function buildScope(
  portfolio: { id: string; name: string; workspaceId: string } | undefined,
  projects: { id: string; portfolioId: string | null }[],
  programmes: { id: string; portfolioId: string }[],
  narrows: boolean,
  ready = true,
): PortfolioScope {
  const ids = scopeIds(portfolio?.id, projects, programmes);
  // With one portfolio (or none yet) everything belongs to it: show all, as before.
  const all = !narrows;
  const hasProject = (id: string | null | undefined) => all || (!!id && ids.projects.has(id));
  const hasProgramme = (id: string | null | undefined) => all || (!!id && ids.programmes.has(id));
  const inPortfolio = (id: string | null | undefined) => all || (!!id && id === portfolio?.id);
  return {
    portfolioId: portfolio?.id,
    portfolioName: portfolio?.name,
    workspaceId: portfolio?.workspaceId,
    ready,
    narrows,
    inPortfolio,
    hasProject,
    hasProgramme,
    covers: (link) =>
      link.projectId
        ? hasProject(link.projectId)
        : link.programmeId
          ? hasProgramme(link.programmeId)
          : link.portfolioId
            ? inPortfolio(link.portfolioId)
            : all || (!!link.workspaceId && link.workspaceId === portfolio?.workspaceId),
  };
}

export function usePortfolioScope(): PortfolioScope {
  const { portfolio, portfolios } = useCurrentPortfolio();
  const projects = useProjects();
  const programmes = useProgrammesLight();
  const narrows = (portfolios.data?.length ?? 0) > 1;
  return useMemo(
    () =>
      buildScope(
        portfolio,
        projects.data ?? [],
        programmes.data ?? [],
        narrows,
        Boolean(portfolio) && projects.isSuccess && programmes.isSuccess,
      ),
    [portfolio, projects.data, projects.isSuccess, programmes.data, programmes.isSuccess, narrows],
  );
}

type ScopedEnd = { projectId?: string | undefined; programmeId?: string | undefined };

/**
 * Dependencies touching the selected portfolio (either end), with the projects and programmes
 * listed for filters and the map: the portfolio's own plus those at the other end of its links.
 */
export function scopeDependencies<
  T extends {
    dependencies: {
      giver: ScopedEnd;
      receiver: ScopedEnd;
      giverProgrammeId?: string | undefined;
      receiverProgrammeId?: string | undefined;
    }[];
    projects: { id: string }[];
    programmes: { id: string }[];
  },
>(data: T, scope: PortfolioScope): T {
  if (!scope.narrows) return data;
  const touches = (end: ScopedEnd, programmeId: string | undefined) =>
    end.projectId
      ? scope.hasProject(end.projectId)
      : scope.hasProgramme(end.programmeId ?? programmeId);
  const dependencies = data.dependencies.filter(
    (d) => touches(d.giver, d.giverProgrammeId) || touches(d.receiver, d.receiverProgrammeId),
  );
  const projectIds = new Set<string>();
  const programmeIds = new Set<string>();
  for (const d of dependencies)
    for (const [end, programmeId] of [
      [d.giver, d.giverProgrammeId],
      [d.receiver, d.receiverProgrammeId],
    ] as const) {
      if (end.projectId) projectIds.add(end.projectId);
      const programme = end.programmeId ?? programmeId;
      if (programme) programmeIds.add(programme);
    }
  return {
    ...data,
    dependencies,
    projects: data.projects.filter((p) => scope.hasProject(p.id) || projectIds.has(p.id)),
    programmes: data.programmes.filter((g) => scope.hasProgramme(g.id) || programmeIds.has(g.id)),
  };
}

/** Governance records (decisions, assumptions, changes) and the pickers' lists, for the portfolio. */
export function scopeGovernance<
  T extends {
    decisions: { scope: Parameters<PortfolioScope["covers"]>[0] }[];
    assumptions: { scope: Parameters<PortfolioScope["covers"]>[0] }[];
    changes: { scope: Parameters<PortfolioScope["covers"]>[0] }[];
    projects: { id: string }[];
    programmes: { id: string }[];
  },
>(data: T, scope: PortfolioScope): T {
  if (!scope.narrows) return data;
  return {
    ...data,
    decisions: data.decisions.filter((item) => scope.covers(item.scope)),
    assumptions: data.assumptions.filter((item) => scope.covers(item.scope)),
    changes: data.changes.filter((item) => scope.covers(item.scope)),
    projects: data.projects.filter((item) => scope.hasProject(item.id)),
    programmes: data.programmes.filter((item) => scope.hasProgramme(item.id)),
  };
}

/** Benefits, and the programmes, projects, capabilities, outcomes and maps behind them. */
export function scopeBenefits<
  T extends {
    benefits: { portfolioId: string }[];
    projects: { id: string }[];
    programmes: { id: string; portfolioId: string }[];
    capabilities: { programmeId: string }[];
    outcomes: { programmeId: string }[];
    maps: { programmeId: string }[];
  },
>(data: T, scope: PortfolioScope): T {
  if (!scope.narrows) return data;
  return {
    ...data,
    benefits: data.benefits.filter((item) => scope.inPortfolio(item.portfolioId)),
    projects: data.projects.filter((item) => scope.hasProject(item.id)),
    programmes: data.programmes.filter((item) => scope.inPortfolio(item.portfolioId)),
    capabilities: data.capabilities.filter((item) => scope.hasProgramme(item.programmeId)),
    outcomes: data.outcomes.filter((item) => scope.hasProgramme(item.programmeId)),
    maps: data.maps.filter((item) => scope.hasProgramme(item.programmeId)),
  };
}

/** The benefits pathway: everything hangs off a programme. */
export function scopePathway<
  T extends {
    capabilities: { programmeId: string }[];
    outcomes: { programmeId: string }[];
    benefits: { programmeId: string | null }[];
    projects: { id: string }[];
    programmes: { id: string }[];
  },
>(data: T, scope: PortfolioScope): T {
  if (!scope.narrows) return data;
  return {
    ...data,
    capabilities: data.capabilities.filter((item) => scope.hasProgramme(item.programmeId)),
    outcomes: data.outcomes.filter((item) => scope.hasProgramme(item.programmeId)),
    benefits: data.benefits.filter((item) => scope.hasProgramme(item.programmeId)),
    projects: data.projects.filter((item) => scope.hasProject(item.id)),
    programmes: data.programmes.filter((item) => scope.hasProgramme(item.id)),
  };
}
