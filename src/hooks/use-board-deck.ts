// Everything a Project Board deck can show for one project, read through the same services and
// query keys as the project's own tabs, so what's already on screen isn't read again. A part that
// fails to load doesn't stop the deck: it is named in `failed` and its slides are left out.
import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useOrgId } from "@/components/auth/organisation-provider";
import type { BoardDeckData } from "@/features/board-slides/board-deck";
import { sprintDelivery } from "@/lib/features";
import { todayIso } from "@/lib/today";
import { loadBenefits } from "@/services/benefits";
import { benefitsForProject } from "@/services/benefits-value";
import { loadGovernance, scopedTo } from "@/services/decisions";
import { getDependenciesFor, loadDependencies } from "@/services/dependencies";
import { loadProjectFinancials } from "@/services/financials";
import { getProjectLessons, loadLessons } from "@/services/lessons";
import { getProjectOverviewData } from "@/services/project-overview";
import { listRaid } from "@/services/project-records";
import { qk } from "@/services/query-keys";
import { loadResources } from "@/services/resources";
import { loadDelivery } from "@/services/sprint-delivery";
import {
  getSprintBurndown,
  getSprintForecast,
  listLongBlocked,
  listVelocity,
} from "@/services/sprint-reports";
import { activeSprint } from "@/services/sprints";
import { loadProjectTasks } from "@/services/work-items";

const UNIT = { points: "points", tasks: "tasks", effort_hours: "hours" } as const;

export interface BoardDeckLoad {
  data: BoardDeckData;
  /** Parts that couldn't be read, in words. */
  failed: string[];
}

export function useBoardDeckData(projectId: string) {
  const orgId = useOrgId();
  const client = useQueryClient();
  return useQuery({
    queryKey: [...qk.projects.overview(orgId, projectId), "board-deck"],
    // Built when the dialog opens and dropped when it closes; the parts keep their own caches.
    gcTime: 0,
    staleTime: Infinity,
    queryFn: async (): Promise<BoardDeckLoad> => {
      const failed: string[] = [];
      const read = async <T>(
        label: string,
        queryKey: QueryKey,
        queryFn: () => Promise<T>,
      ): Promise<T | null> => {
        try {
          return await client.fetchQuery({ queryKey, queryFn });
        } catch {
          failed.push(label);
          return null;
        }
      };
      const sprints = async (): Promise<BoardDeckData["sprints"]> => {
        if (!sprintDelivery) return null;
        const delivery = await client.fetchQuery({
          queryKey: qk.projects.delivery(orgId, projectId),
          queryFn: () => loadDelivery(orgId, projectId),
        });
        if (!delivery.sprints.length) return null;
        const active = activeSprint(delivery);
        const [forecast, burndown, velocity, blocked] = await Promise.all([
          getSprintForecast(projectId),
          active ? getSprintBurndown(active.id) : null,
          listVelocity(projectId),
          listLongBlocked(projectId),
        ]);
        return {
          unit: UNIT[delivery.settings.workUnit],
          goal: active?.goal ?? "",
          forecast,
          burndown,
          velocity,
          blocked,
        };
      };

      const [
        overview,
        tasks,
        raid,
        governance,
        resources,
        dependencies,
        financials,
        benefits,
        lessons,
        delivery,
      ] = await Promise.all([
        read("Summary and milestones", qk.projects.overview(orgId, projectId), () =>
          getProjectOverviewData(projectId),
        ),
        read("Tasks", qk.projects.tasks(orgId, projectId), () =>
          loadProjectTasks(orgId, projectId),
        ),
        read("Risks and issues", qk.projects.raid(orgId, projectId), () => listRaid(projectId)),
        read("Decisions and changes", qk.governance(orgId), () => loadGovernance(orgId)),
        read("Resources", qk.resources.planning(orgId), () => loadResources(orgId)),
        read("Dependencies", qk.dependencies(orgId), () => loadDependencies(orgId)),
        read("Financials", qk.projects.financials(orgId, projectId), () =>
          loadProjectFinancials(orgId, projectId),
        ),
        read("Benefits", qk.benefits.list(orgId), () => loadBenefits(orgId)),
        read("Lessons", qk.lessons(orgId), () => loadLessons(orgId)),
        sprints().catch(() => {
          failed.push("Sprints");
          return null;
        }),
      ]);
      const people = governance?.people ?? tasks?.people ?? [];
      return {
        failed,
        data: {
          today: overview?.today ?? todayIso(),
          overview,
          tasks: tasks?.tasks ?? null,
          raid,
          decisions: governance && scopedTo(governance.decisions, { projectId }),
          changes: governance && governance.changes.filter((c) => c.scope.projectId === projectId),
          people: new Map(people.map((p) => [p.id, p.name])),
          resources,
          dependencies:
            dependencies && getDependenciesFor({ projectId }, dependencies.dependencies),
          financials,
          benefits: benefits && benefitsForProject(benefits, projectId),
          lessons: lessons && getProjectLessons(lessons, projectId),
          sprints: delivery,
        },
      };
    },
  });
}
