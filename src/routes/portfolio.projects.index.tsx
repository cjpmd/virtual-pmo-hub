import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, ListPlus, Plus } from "lucide-react";
import { NewProjectSheet } from "@/components/new-project-sheet";
import { useCurrentPortfolio } from "@/hooks/use-current-portfolio";
import { usePortfolioScope } from "@/hooks/use-portfolio-scope";
import { PortfolioScopeBar } from "@/components/portfolio-scope-bar";
import { useCan } from "@/hooks/use-permissions";
import { useMemo, useState } from "react";
import { BoardWorkspace, type SavedView } from "@/components/board-workspace";
import { useSampleAdornment } from "@/components/sample-badge";
import { openIssueTask } from "@/components/issue-task-sheet";
import { KpiCard, PageHeader } from "@/components/pmo-ui";
import { QueryState } from "@/components/query-state";
import { AutoBreadcrumbs } from "@/components/section-nav";
import { Button } from "@/components/ui/button";
import { useProjects } from "@/hooks/use-hierarchy";
import { useSharedWithMe } from "@/hooks/use-project-sharing";
import { SharedWithMe } from "@/components/shared-with-me";
import { projectColumns } from "@/lib/board-data";
import { useFormat } from "@/lib/format";
import { isStatusReportOverdue, projectSummariesToRows } from "@/lib/project-rows";
import { todayIso } from "@/lib/today";
import { ReadOnlyTip } from "@/components/org-access-banner";
import { useOrgWritable } from "@/hooks/use-org-access";
import type { ProjectSummary } from "@/services/hierarchy";

export const Route = createFileRoute("/portfolio/projects/")({
  head: () => ({
    meta: [
      { title: "Projects — ORMO PMO" },
      { name: "description", content: "Manage delivery across every project." },
      { property: "og:title", content: "Projects — ORMO PMO" },
      { property: "og:description", content: "Manage delivery across every project." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProjectsPage,
});

const visible = projectColumns().map((column) => column.key);
const seededViews: SavedView[] = [
  {
    id: "all-active",
    name: "All active",
    type: "table",
    groupBy: "",
    sortKey: "title",
    filter: "",
    filters: [{ key: "state", operator: "equals", value: "Active" }],
    visible,
    isDefault: true,
  },
  {
    id: "by-programme",
    name: "By programme",
    type: "table",
    groupBy: "programme",
    sortKey: "title",
    filter: "",
    filters: [{ key: "state", operator: "equals", value: "Active" }],
    visible,
    isDefault: false,
  },
  {
    id: "by-manager",
    name: "By project manager",
    type: "table",
    groupBy: "manager",
    sortKey: "title",
    filter: "",
    filters: [{ key: "state", operator: "equals", value: "Active" }],
    visible,
    isDefault: false,
  },
  {
    id: "rag-exceptions",
    name: "Red and amber",
    type: "table",
    groupBy: "status",
    sortKey: "programme",
    filter: "",
    filters: [{ key: "status", operator: "oneOf", value: ["At Risk", "Off Track"] }],
    visible,
    isDefault: false,
  },
  {
    id: "closed",
    name: "Closed",
    type: "table",
    groupBy: "programme",
    sortKey: "title",
    filter: "",
    filters: [{ key: "state", operator: "equals", value: "Closed" }],
    visible,
    isDefault: false,
  },
  {
    id: "reports-overdue",
    name: "Status reports overdue",
    type: "table",
    groupBy: "programme",
    sortKey: "lastReport",
    filter: "",
    filters: [{ key: "statusReportOverdue", operator: "truthy" }],
    visible,
    isDefault: false,
  },
];

function ProjectsPage() {
  const projects = useProjects();
  const shared = useSharedWithMe().data ?? [];
  const scope = usePortfolioScope();
  return (
    <div className="space-y-6">
      <AutoBreadcrumbs />
      <QueryState query={projects}>
        {(items) => {
          // GL-31: projects seen only through a share are listed on their own, below.
          const sharedIds = new Set(shared.map((project) => project.projectId));
          return (
            <ProjectsBody
              items={items.filter(
                (item) => !sharedIds.has(item.id) && scope.inPortfolio(item.portfolioId),
              )}
            />
          );
        }}
      </QueryState>
      <SharedWithMe projects={shared} />
    </div>
  );
}

function ProjectsBody({ items }: { items: ProjectSummary[] }) {
  const format = useFormat();
  const navigate = Route.useNavigate();
  const { portfolio } = useCurrentPortfolio();
  const canCreate = useCan("manager", portfolio?.workspaceId);
  const writable = useOrgWritable();
  const [creating, setCreating] = useState(false);
  const rows = useMemo(() => projectSummariesToRows(items), [items]);
  const sampleChip = useSampleAdornment("projectCode");
  const metrics = useMemo(() => {
    const counts = { Proposed: 0, Active: 0, "On Hold": 0, Closed: 0 };
    for (const project of items) counts[project.state] += 1;
    const budget = items.reduce((sum, item) => sum + item.budget, 0);
    const forecast = items.reduce((sum, item) => sum + item.forecast, 0);
    // Closed projects don't count towards "on track".
    const open = items.filter((item) => item.state !== "Closed");
    const onTrack = open.filter((item) => item.health.overall === "On Track").length;
    return {
      counts,
      budget,
      forecast,
      percentOnTrack: open.length ? Math.round((onTrack / open.length) * 100) : 0,
      outstanding: items.filter(isStatusReportOverdue).length,
    };
  }, [items]);

  const exportCsv = () => {
    const headings = projectColumns().map((column) => column.label);
    const values = rows.map((row) =>
      projectColumns()
        .map((column) => {
          const value = row[column.key];
          const text = Array.isArray(value) ? value.join("; ") : String(value ?? "");
          return `"${text.replaceAll('"', '""')}"`;
        })
        .join(","),
    );
    const blob = new Blob([[headings.join(","), ...values].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `ormo-pmo-projects-${todayIso()}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader
        eyebrow="Portfolio delivery"
        title="Projects"
        description="Plan, track and report on every project in one connected workspace."
        actions={
          <div className="flex flex-wrap gap-2">
            {canCreate && (
              <ReadOnlyTip readOnly={!writable}>
                <Button disabled={!writable} onClick={() => setCreating(true)}>
                  <Plus />
                  New project
                </Button>
              </ReadOnlyTip>
            )}
            <ReadOnlyTip readOnly={!writable}>
              <Button variant="outline" disabled={!writable} onClick={() => openIssueTask()}>
                <ListPlus />
                Issue task
              </Button>
            </ReadOnlyTip>
            <Button variant="outline" onClick={exportCsv}>
              <Download />
              Export CSV
            </Button>
          </div>
        }
      />
      <PortfolioScopeBar what="projects" />
      <NewProjectSheet
        open={creating}
        onOpenChange={setCreating}
        onCreated={(code) =>
          void navigate({ to: "/portfolio/projects/$projectCode", params: { projectCode: code } })
        }
      />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Projects by state"
          value={`${metrics.counts.Active} active`}
          detail={`${metrics.counts.Proposed} proposed · ${metrics.counts["On Hold"]} on hold · ${metrics.counts.Closed} closed`}
          icon="projects"
        />
        <KpiCard
          label="Budget vs forecast"
          value={format.compact(metrics.budget)}
          detail={`Forecast ${format.compact(metrics.forecast)} · variance ${format.compact(metrics.forecast - metrics.budget)}`}
          icon="budget"
        />
        <KpiCard
          label="On track"
          value={`${metrics.percentOnTrack}%`}
          detail="Based on calculated overall health"
          icon="health"
        />
        <KpiCard
          label="Status reports outstanding"
          value={String(metrics.outstanding)}
          detail="Active projects with no report in 14 days"
          icon="forecast"
        />
      </section>
      <BoardWorkspace
        title="Projects"
        boardKey="projects"
        manage={false}
        rows={rows}
        columns={projectColumns()}
        seededViews={seededViews}
        groupOptions={["programme", "manager", "state", "status", "stage", "tier", "priority"]}
        titleAdornment={sampleChip}
        renderTitle={(row) => (
          <Link
            to="/portfolio/projects/$projectCode"
            params={{ projectCode: row.id }}
            className="text-primary hover:underline"
          >
            {row.title}
          </Link>
        )}
      />
    </>
  );
}
