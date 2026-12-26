import { usePortfolioScope } from "@/hooks/use-portfolio-scope";
import { PortfolioScopeBar } from "@/components/portfolio-scope-bar";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { AutoBreadcrumbs } from "@/components/section-nav";
import { NewRoadmapButton } from "@/components/roadmap/roadmap-items";
import { RoadmapWorkspace } from "@/components/roadmap-workspace";
import { PageHeader } from "@/components/pmo-ui";
import { QueryState } from "@/components/query-state";
import { useRoadmaps } from "@/hooks/use-roadmaps";
import type { RoadmapView } from "@/services/roadmaps";

const title = "Portfolio Roadmaps — ORMO PMO",
  description =
    "Plan and present portfolio delivery across linked projects and proposed initiatives.";
export const Route = createFileRoute("/portfolio/roadmap")({
  // The focused dependency chain travels in the URL so the view can be shared.
  validateSearch: (search: Record<string, unknown>): { focus?: string } => {
    const focus = typeof search["focus"] === "string" ? search["focus"] : "";
    return /^(project|programme|milestone|external):/.test(focus) ? { focus } : {};
  },
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RoadmapsPage,
});

function RoadmapsPage() {
  const query = useRoadmaps();
  const scope = usePortfolioScope();
  const portfolio =
    scope.portfolioId && scope.workspaceId
      ? {
          id: scope.portfolioId,
          name: scope.portfolioName ?? "this portfolio",
          workspaceId: scope.workspaceId,
        }
      : undefined;
  return (
    <QueryState query={query}>
      {(all) => {
        // A roadmap for the whole workspace (no portfolio) shows with each of its portfolios.
        const roadmaps = all.filter((roadmap) =>
          roadmap.portfolioId
            ? scope.inPortfolio(roadmap.portfolioId)
            : !scope.narrows || roadmap.workspaceId === scope.workspaceId,
        );
        return roadmaps.length ? (
          <Roadmaps key={scope.portfolioId} roadmaps={roadmaps} portfolio={portfolio} />
        ) : (
          <div className="space-y-6">
            <AutoBreadcrumbs />
            <PortfolioScopeBar what="roadmaps" />
            <p className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
              {all.length ? "No roadmaps for this portfolio yet." : "No roadmaps yet."}
            </p>
            <div className="flex justify-center">
              <NewRoadmapButton portfolio={portfolio} />
            </div>
          </div>
        );
      }}
    </QueryState>
  );
}

function Roadmaps({
  roadmaps,
  portfolio,
}: {
  roadmaps: RoadmapView[];
  portfolio: { id: string; name: string; workspaceId: string } | undefined;
}) {
  const [roadmapId, setRoadmapId] = useState(roadmaps[0]?.id ?? "");
  const { focus } = useSearch({ from: "/portfolio/roadmap" });
  const navigate = useNavigate();
  // One just created may not have loaded yet: keep showing the first until it has.
  const roadmap = roadmaps.find((item) => item.id === roadmapId) ?? roadmaps[0];
  if (!roadmap) return null;
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-4">
          <AutoBreadcrumbs />
          <PageHeader
            eyebrow="Portfolio planning"
            title="Roadmaps"
            description="Coordinate strategic delivery, proposed initiatives and key institutional dates. Click a dependency line to follow its chain."
          />
        </div>
        <label className="grid shrink-0 gap-1 pt-1 text-xs font-semibold text-muted-foreground">
          Roadmap
          <select
            aria-label="Roadmap"
            value={roadmap.id}
            onChange={(event) => setRoadmapId(event.target.value)}
            className="h-10 min-w-64 rounded-md border bg-background px-3 text-sm font-medium text-foreground"
          >
            {roadmaps.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <div className="shrink-0 self-end">
          <NewRoadmapButton portfolio={portfolio} onCreated={setRoadmapId} />
        </div>
      </div>
      <PortfolioScopeBar what="roadmaps" />
      <RoadmapWorkspace
        key={roadmap.id}
        roadmap={roadmap}
        focusId={focus}
        onFocus={(id) =>
          navigate({ to: "/portfolio/roadmap", search: id ? { focus: id } : {}, replace: true })
        }
      />
    </div>
  );
}
