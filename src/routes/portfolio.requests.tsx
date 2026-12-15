import { AutoBreadcrumbs } from "@/components/section-nav";
import { formatCompactCurrency } from "@/lib/format";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { BoardWorkspace, type BoardColumn, type BoardRow } from "@/components/board-workspace";
import { AppraisalPanel } from "@/components/appraisal-panel";
import { RelevantLessons } from "@/components/relevant-lessons";
import { KpiCard, PageHeader } from "@/components/pmo-ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { scoreRequest } from "@/services/benefits-value";
import { toast } from "sonner";
import { QueryState } from "@/components/query-state";
import { useBoardRecordSync } from "@/hooks/use-board-record-sync";
import { useCurrentPortfolio } from "@/hooks/use-current-portfolio";
import { usePortfolioScope } from "@/hooks/use-portfolio-scope";
import { PortfolioScopeBar } from "@/components/portfolio-scope-bar";
import { useCan } from "@/hooks/use-permissions";
import { usePhases, usePeople, useProgrammes } from "@/hooks/use-hierarchy";
import { useRequestMutations, useRequests } from "@/hooks/use-requests";
import type { Priority, ProjectRequest } from "@/data/types";
import type { Person } from "@/services/hierarchy";
import type { ConvertRequestOverrides, RequestInput, RequestView } from "@/services/requests";
import { cn } from "@/lib/utils";

const title = "Requests — ORMO PMO",
  description =
    "Review, appraise and prioritise project requests using adjusted benefit value and strategic alignment.";
export const Route = createFileRoute("/portfolio/requests")({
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
  component: RequestsPage,
});

const money = formatCompactCurrency;
const columns: BoardColumn[] = [
  { key: "title", label: "Request", type: "text", editable: true, summary: "count", width: 260 },
  {
    key: "status",
    label: "State",
    type: "status",
    editable: true,
    options: ["New", "In Review", "On Hold", "Approved", "Rejected"],
  },
  { key: "people", label: "Requester", type: "people", editable: true },
  { key: "sponsor", label: "Sponsor", type: "people", editable: true },
  { key: "number", label: "Whole-life cost", type: "number", unit: "currency", summary: "sum" },
  { key: "rawBenefit", label: "Raw benefit", type: "number", unit: "currency", summary: "sum" },
  {
    key: "adjustedBenefit",
    label: "Adjusted benefit",
    type: "number",
    unit: "currency",
    summary: "sum",
  },
  { key: "ratio", label: "Adjusted BCR", type: "text" },
  { key: "payback", label: "Payback", type: "text" },
  { key: "alignment", label: "Strategic alignment", type: "progress", summary: "average" },
  {
    key: "priority",
    label: "Priority",
    type: "priority",
    editable: true,
    options: ["Low", "Moderate", "High", "Critical"],
  },
  { key: "tags", label: "Themes", type: "tags" },
  { key: "formula", label: "Priority score", type: "formula" },
];

const statuses: ProjectRequest["status"][] = [
  "New",
  "In Review",
  "On Hold",
  "Approved",
  "Rejected",
];
const priorities: Priority[] = ["Low", "Moderate", "High", "Critical"];

/** Board column key → request field. Undefined while a value isn't valid yet. */
function requestInputFromBoard(
  patch: Partial<BoardRow>,
  people: Person[],
): RequestInput | undefined {
  const input: RequestInput = {};
  const personId = (value: unknown) => {
    const name = Array.isArray(value) ? value[0] : value;
    if (!name) return null;
    return people.find((person) => person.name === name)?.id;
  };
  if (typeof patch.title === "string") {
    if (!patch.title.trim()) return undefined;
    input.title = patch.title;
  }
  if (
    typeof patch.status === "string" &&
    statuses.includes(patch.status as ProjectRequest["status"])
  )
    input.status = patch.status as ProjectRequest["status"];
  if (typeof patch["priority"] === "string" && priorities.includes(patch["priority"] as Priority))
    input.priority = patch["priority"] as Priority;
  if (patch.people !== undefined) {
    const id = personId(patch.people);
    if (id === undefined) return undefined;
    input.requesterId = id;
  }
  if (patch["sponsor"] !== undefined) {
    const id = personId(patch["sponsor"]);
    if (id === undefined) return undefined;
    input.sponsorId = id;
  }
  return input;
}

function RequestsPage() {
  const query = useRequests();
  const scope = usePortfolioScope();
  return (
    <div className="space-y-6">
      <AutoBreadcrumbs />
      <PageHeader
        eyebrow="Portfolio intake"
        title="Requests"
        description="Benefits are captured as draft benefit profiles, not a single number. Prioritisation uses the optimism-bias adjusted benefit value alongside strategic alignment."
      />
      <PortfolioScopeBar what="requests" />
      <QueryState query={query}>
        {(data) => (
          <Requests
            requests={data.requests.filter((request) => scope.inPortfolio(request.portfolioId))}
            people={data.people}
          />
        )}
      </QueryState>
    </div>
  );
}

/** Dialog for creating a project from an approved (or not-yet-approved) request. */
function ConvertDialog({
  request,
  open,
  onOpenChange,
}: {
  request: RequestView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const mutations = useRequestMutations();
  const programmesQuery = useProgrammes();
  const phasesQuery = usePhases();
  const peopleQuery = usePeople();
  const programmes = (programmesQuery.data ?? []).filter(
    (p) => p.portfolioId === request.portfolioId,
  );
  const phases = phasesQuery.data ?? [];
  const people = peopleQuery.data ?? [];

  const [name, setName] = useState(request.title);
  const [code, setCode] = useState("");
  const [tier, setTier] = useState<"small" | "medium" | "large">("medium");
  const [programmeId, setProgrammeId] = useState<string>("");
  const [managerId, setManagerId] = useState<string>("");
  const [startDate, setStartDate] = useState("");
  const [finishDate, setFinishDate] = useState("");
  const [phaseId, setPhaseId] = useState<string>(phases[0]?.id ?? "");

  const isPending = mutations.convert.isPending;

  function handleSubmit() {
    const overrides: ConvertRequestOverrides = {
      tier,
      programmeId: programmeId || null,
      managerId: managerId || null,
      startDate: startDate || null,
      finishDate: finishDate || null,
      phaseId: phaseId || null,
      ...(name.trim() && { name: name.trim() }),
      ...(code.trim() && { code: code.trim() }),
    };
    mutations.convert.mutate(
      { requestId: request.id, overrides },
      {
        onSuccess: (projectId) => {
          void projectId; // id returned but we navigate by code after cache refresh
          toast.success(`Project created from ${request.ref}.`);
          onOpenChange(false);
          void navigate({ to: "/portfolio/requests" });
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create project from {request.ref}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-1.5">
            <Label htmlFor="conv-name">Project name</Label>
            <Input
              id="conv-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={request.title}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="conv-code">Code (optional)</Label>
              <Input
                id="conv-code"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Auto-suggested"
                maxLength={10}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="conv-tier">Tier</Label>
              <Select value={tier} onValueChange={(v) => setTier(v as typeof tier)}>
                <SelectTrigger id="conv-tier">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="small">Small</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="large">Large</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="conv-programme">Programme (optional)</Label>
            <Select value={programmeId} onValueChange={setProgrammeId}>
              <SelectTrigger id="conv-programme">
                <SelectValue placeholder="No programme" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">No programme</SelectItem>
                {programmes.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="conv-phase">Phase</Label>
            <Select value={phaseId} onValueChange={setPhaseId}>
              <SelectTrigger id="conv-phase">
                <SelectValue placeholder="First phase" />
              </SelectTrigger>
              <SelectContent>
                {phases.map((ph) => (
                  <SelectItem key={ph.id} value={ph.id}>
                    {ph.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="conv-manager">Project manager (optional)</Label>
            <Select value={managerId} onValueChange={setManagerId}>
              <SelectTrigger id="conv-manager">
                <SelectValue placeholder="Unassigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Unassigned</SelectItem>
                {people.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="conv-start">Start date</Label>
              <Input
                id="conv-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="conv-finish">Finish date</Label>
              <Input
                id="conv-finish"
                type="date"
                value={finishDate}
                onChange={(e) => setFinishDate(e.target.value)}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isPending || !name.trim()}>
            {isPending ? "Creating…" : "Create project"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Requests({ requests, people }: { requests: RequestView[]; people: Person[] }) {
  const canManage = useCan("manager");
  const { portfolio } = useCurrentPortfolio();
  const mutations = useRequestMutations();
  const [convertTarget, setConvertTarget] = useState<RequestView | null>(null);
  const onRecordChange = useBoardRecordSync<RequestInput>({
    toInput: (patch) => requestInputFromBoard(patch, people),
    create: (input) => {
      if (!input.title) return void toast.error("Give the request a title.");
      if (!portfolio) return void toast.error("Create a portfolio first.");
      mutations.create.mutate({ ...input, title: input.title, portfolioId: portfolio.id });
    },
    update: (id, input, lastSeen) => mutations.update.mutateAsync({ id, input, lastSeen }),
    remove: () => toast.error("Requests can't be deleted. Set the state to Rejected instead."),
    lastSeen: (id) => requests.find((item) => item.id === id)?.updatedAt,
  });
  const scored = requests.map((request) => ({ request, score: scoreRequest(request) }));
  const ranked = [...scored].sort((a, b) => b.score.priorityScore - a.score.priorityScore);
  const [selectedId, setSelectedId] = useState(requests[0]?.id ?? "");
  const selected = scored.find((entry) => entry.request.id === selectedId) ?? scored[0];

  const rows: BoardRow[] = scored.map(({ request, score }) => ({
    id: request.id,
    title: request.title,
    status: request.status,
    people: [request.requester],
    sponsor: request.sponsor ? [request.sponsor] : [],
    number: request.wholeLifeCost ?? request.estimatedCost,
    rawBenefit: score.rawBenefit,
    adjustedBenefit: score.adjustedBenefit,
    ratio: `${score.adjustedRatio.toFixed(2)} : 1`,
    payback:
      score.adjustedPaybackYears === undefined
        ? "—"
        : `${score.adjustedPaybackYears.toFixed(1)} yrs`,
    alignment: request.alignment,
    priority: request.priority,
    tags: request.themes,
    formula: String(score.priorityScore),
    group: request.status,
  }));

  const totalAdjusted = scored.reduce((sum, entry) => sum + entry.score.adjustedBenefit, 0);
  const totalRaw = scored.reduce((sum, entry) => sum + entry.score.rawBenefit, 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Requests in the pipeline"
          value={String(requests.length)}
          detail={`${requests.filter((item) => item.status === "In Review" || item.status === "New").length} awaiting a decision`}
          icon="projects"
        />
        <KpiCard
          label="Raw benefit claimed"
          value={money(totalRaw)}
          detail="Before optimism bias"
          icon="budget"
        />
        <KpiCard
          label="Adjusted benefit"
          value={money(totalAdjusted)}
          detail={`${Math.round((1 - totalAdjusted / Math.max(1, totalRaw)) * 100)}% reduction after bias`}
          icon="forecast"
        />
        <KpiCard
          label="Highest priority score"
          value={String(ranked[0]?.score.priorityScore ?? 0)}
          detail={ranked[0]?.request.title ?? "—"}
          icon="health"
        />
      </div>

      <BoardWorkspace
        key={String(canManage)}
        title="Requests"
        boardKey="requests"
        itemLabel="request"
        rows={rows}
        columns={canManage ? columns : columns.map((column) => ({ ...column, editable: false }))}
        manage={canManage}
        canDelete={false}
        onRecordChange={onRecordChange}
        groupOptions={["group", "priority", "sponsor"]}
        initialView="kanban"
        renderTitle={(row) => (
          <button
            onClick={(event) => {
              event.stopPropagation();
              setSelectedId(row.id);
            }}
            className="text-left text-primary hover:underline"
          >
            {row.title}
          </button>
        )}
      />

      <section className="rounded-lg border border-border/70 bg-card p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold">Prioritisation ranking</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Ranked by adjusted value for money (60%) and strategic alignment (40%).
        </p>
        <div className="mt-4 divide-y">
          {ranked.map(({ request, score }, index) => (
            <button
              key={request.id}
              onClick={() => setSelectedId(request.id)}
              className={cn(
                "grid w-full gap-2 py-3 text-left hover:bg-accent/30 sm:grid-cols-[2rem_1fr_auto_auto_auto] sm:items-center",
                request.id === selectedId && "bg-accent/40",
              )}
            >
              <span className="text-sm font-semibold text-muted-foreground">{index + 1}</span>
              <div>
                <p className="text-sm font-medium">{request.title}</p>
                <p className="text-xs text-muted-foreground">
                  {request.sponsor} · {request.status} · {request.draftBenefits?.length ?? 0} draft
                  benefit profile{(request.draftBenefits?.length ?? 0) === 1 ? "" : "s"}
                </p>
              </div>
              <span className="text-xs text-muted-foreground">
                {money(score.adjustedBenefit)} adjusted
              </span>
              <span className="text-xs text-muted-foreground">
                {score.adjustedRatio.toFixed(2)} : 1
              </span>
              <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                {score.priorityScore}
              </span>
            </button>
          ))}
        </div>
      </section>

      {selected && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold">
              Appraisal · {selected.request.title}
            </h2>
            <div className="flex items-center gap-2">
              {selected.request.convertedProjectCode && (
                <span className="text-sm text-muted-foreground">
                  Converted →{" "}
                  <Link
                    to="/portfolio/projects/$projectCode"
                    params={{ projectCode: selected.request.convertedProjectCode }}
                    className="font-mono text-primary hover:underline"
                  >
                    {selected.request.convertedProjectCode}
                  </Link>
                </span>
              )}
              <Button size="sm" variant="outline" asChild>
                <Link
                  to="/portfolio/requests/$requestId/business-case"
                  params={{ requestId: selected.request.id }}
                >
                  Business case
                </Link>
              </Button>
            </div>
          </div>
          <AppraisalPanel
            drafts={selected.request.draftBenefits ?? []}
            wholeLifeCost={selected.request.wholeLifeCost ?? selected.request.estimatedCost}
            years={selected.request.appraisalYears ?? 5}
            alignment={selected.request.alignment}
          />
          <RelevantLessons
            categories={["Requirements", "Procurement", "Testing", "Change Management & Adoption"]}
            projectTypeTags={selected.request.themes}
            compact
          />
          {canManage && !selected.request.convertedProjectCode && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={mutations.update.isPending || selected.request.status === "On Hold"}
                onClick={() =>
                  mutations.update.mutate(
                    {
                      id: selected.request.id,
                      input: { status: "On Hold" },
                      lastSeen: selected.request.updatedAt,
                    },
                    {
                      onSuccess: () =>
                        toast.success(`${selected.request.title} is on hold for more detail.`),
                    },
                  )
                }
              >
                Send back for more detail
              </Button>
              {selected.request.status === "Rejected" ? null : (
                <Button
                  disabled={mutations.convert.isPending}
                  onClick={() => setConvertTarget(selected.request)}
                >
                  {selected.request.status === "Approved"
                    ? "Convert to project"
                    : "Approve and create project"}
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {convertTarget && (
        <ConvertDialog
          request={convertTarget}
          open={!!convertTarget}
          onOpenChange={(open) => {
            if (!open) setConvertTarget(null);
          }}
        />
      )}
    </div>
  );
}
