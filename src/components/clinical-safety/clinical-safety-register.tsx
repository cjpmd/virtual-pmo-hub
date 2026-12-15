import { usePortfolioScope } from "@/hooks/use-portfolio-scope";
import { PortfolioScopeBar } from "@/components/portfolio-scope-bar";
// Clinical safety (NHS-6): the register (Governance › Clinical safety). Every project the person can
// see where clinical safety is set up: standard, CSO, safety case and CRMP status, hazards above
// the acceptable rating and go-live readiness, plus the projects already past the gate without
// sign-off (never blocked; the PMO follows them up). Opening a row goes to the project's
// Plan › Clinical safety tab.
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader, type Column, DataTable } from "@/components/pmo-ui";
import { QueryState } from "@/components/query-state";
import { SampleChip } from "@/components/sample-badge";
import { AutoBreadcrumbs } from "@/components/section-nav";
import {
  DOCUMENT_STATUS_LABELS,
  filterSafetyRegister,
  SAFETY_STANDARD_LABELS,
  type SafetyRegisterFilter as RegisterFilter,
} from "@/data/clinical-safety";
import { useClinicalSafetyGaps, useClinicalSafetyRegister } from "@/hooks/use-clinical-safety";
import { formatDate } from "@/lib/format";
import { moduleName, useModule } from "@/lib/modules";
import type { ClinicalSafetyProject, DocumentVersionSummary } from "@/services/clinical-safety";

const docText = (d: DocumentVersionSummary | undefined) =>
  !d
    ? "Not started"
    : d.approvedVersion
      ? `v${d.approvedVersion} approved${d.latestStatus === "in_review" ? `, v${d.latestVersion} awaiting sign-off` : ""}`
      : d.latestStatus
        ? `v${d.latestVersion} ${DOCUMENT_STATUS_LABELS[d.latestStatus].toLowerCase()}`
        : "Not started";

export function ClinicalSafetyRegister() {
  const enabled = useModule("clinical_safety");
  const register = useClinicalSafetyRegister();
  const scope = usePortfolioScope();
  if (!enabled) {
    return (
      <div className="space-y-6">
        <AutoBreadcrumbs />
        <PageHeader
          eyebrow="Governance"
          title={moduleName("clinical_safety")}
          description="This module is switched off for your organisation. An admin can switch it on in Settings › Modules; anything recorded before is kept."
        />
      </div>
    );
  }
  return (
    <QueryState query={register}>
      {(rows) => <Register rows={rows.filter((row) => scope.hasProject(row.projectId))} />}
    </QueryState>
  );
}

function Register({ rows }: { rows: ClinicalSafetyProject[] }) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<RegisterFilter>("all");
  const visible = filterSafetyRegister(rows, filter);
  const open = (row: ClinicalSafetyProject) =>
    navigate({
      to: "/portfolio/projects/$projectCode",
      params: { projectCode: row.projectCode },
      search: { tab: "plan", sub: "safety" },
    });

  const columns: Column<ClinicalSafetyProject>[] = [
    {
      key: "project",
      label: "Project",
      sortable: true,
      sortValue: (row) => row.projectCode,
      className: "min-w-56",
      render: (row) => (
        <span className="inline-flex flex-wrap items-center gap-2">
          <span>
            <span className="text-muted-foreground">{row.projectCode} · </span>
            {row.projectName}
          </span>
          {row.isSample && <SampleChip />}
        </span>
      ),
    },
    {
      key: "standard",
      label: "Standard",
      render: (row) => <span className="text-xs">{SAFETY_STANDARD_LABELS[row.standard]}</span>,
    },
    {
      key: "cso",
      label: "CSO",
      sortable: true,
      sortValue: (row) => row.csoName ?? "",
      render: (row) => row.csoName ?? <span className="text-muted-foreground">Any CSO</span>,
    },
    {
      key: "safety_case",
      label: "Safety case",
      render: (row) => <span className="text-xs">{docText(row.documents.safety_case)}</span>,
    },
    {
      key: "crmp",
      label: "CRMP",
      render: (row) => <span className="text-xs">{docText(row.documents.crmp)}</span>,
    },
    {
      key: "hazards",
      label: "Hazards",
      sortable: true,
      sortValue: (row) => row.overThreshold * 1000 + row.openHazards,
      render: (row) => (
        <span className="text-xs">
          {row.openHazards} open
          {row.overThreshold > 0 && (
            <span className="font-semibold text-red-700 dark:text-red-400">
              {" "}
              · {row.overThreshold} above {row.acceptableRating}
            </span>
          )}
        </span>
      ),
    },
    {
      key: "golive",
      label: "Go-live",
      sortable: true,
      sortValue: (row) => row.goLiveActual ?? row.goLiveForecast ?? "9999",
      render: (row) =>
        row.goLiveActual ? (
          `Live ${formatDate(row.goLiveActual)}`
        ) : row.goLiveForecast ? (
          formatDate(row.goLiveForecast)
        ) : (
          <span className="text-muted-foreground">Not set</span>
        ),
    },
    {
      key: "ready",
      label: "Ready",
      sortable: true,
      sortValue: (row) => (row.blockers.length ? 1 : 0),
      render: (row) =>
        row.blockers.length ? (
          <span
            className="text-xs text-amber-800 dark:text-amber-300"
            title={row.blockers.join(" ")}
          >
            Not ready
          </span>
        ) : (
          <span className="text-xs text-emerald-800 dark:text-emerald-300">Ready</span>
        ),
    },
  ];

  const applying = rows.filter((r) => r.applies);
  const filters: Array<{ value: RegisterFilter; label: string }> = [
    { value: "all", label: "All" },
    { value: "not_ready", label: "Not ready" },
    { value: "over_threshold", label: "Hazards above acceptable" },
    { value: "awaiting", label: "Awaiting CSO sign-off" },
  ];

  return (
    <div className="space-y-6">
      <AutoBreadcrumbs />
      <PageHeader
        eyebrow="Governance"
        title={moduleName("clinical_safety")}
        description="Digital projects where clinical safety applies: their hazard logs, safety documents, CSO sign-off and go-live readiness. Keep the hazard log and documents on the project's Plan › Clinical safety tab."
      />
      <PortfolioScopeBar what="projects" />
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Projects" value={applying.length} />
        <Stat
          label="Not ready for go-live"
          value={filterSafetyRegister(rows, "not_ready").length}
        />
        <Stat
          label="Hazards above acceptable"
          value={applying.reduce((sum, r) => sum + r.overThreshold, 0)}
        />
        <Stat label="Awaiting CSO sign-off" value={filterSafetyRegister(rows, "awaiting").length} />
      </dl>
      <div role="group" aria-label="Filter projects" className="flex flex-wrap gap-2">
        {filters.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={filter === item.value}
            onClick={() => setFilter(item.value)}
            className={`rounded-full border px-3 py-1 text-xs ${
              filter === item.value
                ? "border-primary bg-primary/10 font-medium"
                : "text-muted-foreground"
            }`}
          >
            {item.label} ({filterSafetyRegister(rows, item.value).length})
          </button>
        ))}
      </div>
      {visible.length ? (
        <DataTable rows={visible} columns={columns} rowKey={(row) => row.id} onRowClick={open} />
      ) : (
        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          {applying.length
            ? "No projects match this filter."
            : "No projects have clinical safety set up yet. Set it up on a digital project's Plan › Clinical safety tab."}
        </p>
      )}
      <GapsList />
    </div>
  );
}

/** Projects past the gate (phase or go-live recorded) without sign-off. Never blocked. */
function GapsList() {
  const gaps = useClinicalSafetyGaps();
  const scope = usePortfolioScope();
  return (
    <section aria-labelledby="clinical-gaps-heading" className="space-y-3">
      <h2 id="clinical-gaps-heading" className="font-display text-lg font-semibold">
        Past the go-live gate without clinical safety sign-off
      </h2>
      <p className="text-sm text-muted-foreground">
        Projects that went live, or moved past the gate phase, before the gate applied or since a
        hazard changed. They aren't blocked; the PMO and CSO follow them up.
      </p>
      <QueryState query={gaps}>
        {(all) => {
          const rows = all.filter((gap) => scope.hasProject(gap.projectId));
          return rows.length ? (
            <ul className="divide-y rounded-lg border">
              {rows.map((gap) => (
                <li key={gap.projectId} className="space-y-1 p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      to="/portfolio/projects/$projectCode"
                      params={{ projectCode: gap.code }}
                      search={{ tab: "plan", sub: "safety" }}
                      className="font-medium underline-offset-2 hover:underline"
                    >
                      {gap.code} · {gap.name}
                    </Link>
                    {gap.phaseName && (
                      <span className="text-muted-foreground">{gap.phaseName}</span>
                    )}
                    {gap.goLiveDone && <span className="text-xs">Live</span>}
                  </div>
                  <p className="text-xs text-muted-foreground">{gap.blockers.join(" ")}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
              Every project past the gate is signed off.
            </p>
          );
        }}
      </QueryState>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border/70 bg-card p-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold">{value}</dd>
    </div>
  );
}
