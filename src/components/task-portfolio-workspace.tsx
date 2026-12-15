import { formatDate } from "@/lib/format";
import { usePortfolioScope } from "@/hooks/use-portfolio-scope";
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChevronDown, ChevronRight, ExternalLink, ListPlus } from "lucide-react";
import {
  BoardWorkspace,
  DeliveryStatusIcon,
  type BoardColumn,
  type BoardRow,
} from "@/components/board-workspace";
import { ChartCard } from "@/components/charts/chart-card";
import { KpiCard } from "@/components/pmo-ui";
import { Button } from "@/components/ui/button";
import type { MilestoneStatus } from "@/data/types";
import { openIssueTask } from "@/components/issue-task-sheet";
import { QueryState } from "@/components/query-state";
import { useMyResourceId } from "@/hooks/use-hierarchy";
import { usePortfolioTasks } from "@/hooks/use-work-items";
import { today } from "@/lib/today";
import {
  getTaskMetrics,
  personalTaskGroup,
  type PortfolioTaskView as PortfolioTask,
  type PortfolioTasksData,
} from "@/services/work-items";
import { cn } from "@/lib/utils";

type DisplayTask = PortfolioTask & { personalGroup?: string | undefined };

const parse = (value: string) => {
  const [day = 1, month = 1, year = 1970] = value.split("/").map(Number);
  return new Date(year, month - 1, day).getTime();
};
const statusOrder: MilestoneStatus[] = ["Completed", "Future", "On Track", "Late", "Overdue"];
const statusColour: Record<MilestoneStatus, string> = {
  Completed: "var(--health-good)",
  Future: "var(--muted-foreground)",
  "On Track": "var(--chart-2)",
  Late: "var(--health-warn)",
  Overdue: "var(--health-bad)",
};
const columns: BoardColumn[] = [
  { key: "title", label: "Task", type: "text", summary: "count", width: 260 },
  { key: "project", label: "Project", type: "text", width: 230 },
  { key: "bucket", label: "Bucket", type: "tags" },
  { key: "deliveryStatus", label: "Status", type: "status", summary: "rag" },
  { key: "people", label: "Assignee", type: "people" },
  { key: "start", label: "Start", type: "date" },
  { key: "finish", label: "Finish", type: "date" },
  { key: "progress", label: "% complete", type: "progress", summary: "average", unit: "%" },
  { key: "effort", label: "Effort", type: "number", unit: " hrs", summary: "sum" },
  { key: "effortCompleted", label: "Completed", type: "number", unit: " hrs", summary: "sum" },
  { key: "effortRemaining", label: "Remaining", type: "number", unit: " hrs", summary: "sum" },
  { key: "planner", label: "Planner", type: "link" },
];
export const portfolioTasksToRows = (items: DisplayTask[], personal = false): BoardRow[] =>
  items.map((item) => ({
    id: item.id,
    title: item.title,
    project: item.projectName,
    projectId: item.projectId,
    projectCode: item.projectCode,
    programme: item.programmeName,
    bucket: [item.bucket],
    bucketName: item.bucket,
    deliveryStatus: item.deliveryStatus,
    status: item.deliveryStatus,
    people: item.assignees,
    start: item.start,
    finish: item.finish,
    baselineFinish: item.baselineFinish ?? item.finish,
    progress: item.percentComplete,
    effort: item.effortHours,
    effortCompleted: item.effortCompleted,
    effortRemaining: item.effortRemaining,
    planner: "",
    complete: item.percentComplete === 100,
    isMilestone: item.isMilestone,
    group: personal ? (item.personalGroup ?? "Later") : item.projectName,
  }));

export function TaskKpis({ items }: { items: PortfolioTask[] }) {
  const metric = getTaskMetrics(items);
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {[
        ["Projects", metric.projects, "Represented in this view"],
        ["Tasks", metric.tasks, "Across selected projects"],
        ["Completed", metric.completed, "100% complete"],
        ["Future", metric.future, "Not started yet"],
        ["On track", metric.onTrack, "Active and on schedule"],
        ["Late", metric.late, "Beyond baseline"],
        ["Overdue", metric.overdue, "Past finish and incomplete"],
        ["Effort", metric.effort, "Estimated hours"],
        ["Effort completed", metric.effortCompleted, "Based on task progress"],
        ["Effort remaining", metric.effortRemaining, "Estimated hours left"],
      ].map(([label, value, detail], index) => (
        <KpiCard
          key={String(label)}
          label={String(label)}
          value={Number(value).toLocaleString("en-GB")}
          detail={String(detail)}
          icon={index === 0 ? "projects" : index > 6 ? "forecast" : "health"}
        />
      ))}
    </div>
  );
}

function TaskFilters({
  items,
  data,
  onChange,
}: {
  items: DisplayTask[];
  data: PortfolioTasksData;
  onChange: (items: DisplayTask[]) => void;
}) {
  const programmes = data.programmes,
    projects = data.projects;
  const [programme, setProgramme] = useState(""),
    [project, setProject] = useState(""),
    [bucket, setBucket] = useState(""),
    [assignee, setAssignee] = useState(""),
    [status, setStatus] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const buckets = Array.from(new Set(items.map((item) => item.bucket))).sort(),
    assignees = Array.from(new Set(items.flatMap((item) => item.assignees))).sort();
  const apply = (next = { programme, project, bucket, assignee, status, from, to }) =>
    onChange(
      items.filter(
        (item) =>
          (!next.programme || item.programmeId === next.programme) &&
          (!next.project || item.projectId === next.project) &&
          (!next.bucket || item.bucket === next.bucket) &&
          (!next.assignee || item.assignees.includes(next.assignee)) &&
          (!next.status || item.deliveryStatus === next.status) &&
          (!next.from || parse(item.finish) >= new Date(`${next.from}T00:00:00`).getTime()) &&
          (!next.to || parse(item.finish) <= new Date(`${next.to}T00:00:00`).getTime()),
      ),
    );
  const set = (key: string, value: string) => {
    const next = { programme, project, bucket, assignee, status, from, to, [key]: value };
    if (key === "programme") {
      setProgramme(value);
      setProject("");
    }
    if (key === "project") setProject(value);
    if (key === "bucket") setBucket(value);
    if (key === "assignee") setAssignee(value);
    if (key === "status") setStatus(value);
    if (key === "from") setFrom(value);
    if (key === "to") setTo(value);
    apply(next);
  };
  const selectClass = "h-9 min-w-36 rounded-md border bg-background px-3 text-xs";
  return (
    <div className="flex flex-wrap gap-2 rounded-lg border border-border/70 bg-card p-3">
      <select
        aria-label="Programme filter"
        value={programme}
        onChange={(event) => set("programme", event.target.value)}
        className={selectClass}
      >
        <option value="">All programmes</option>
        {programmes.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
      <select
        aria-label="Project filter"
        value={project}
        onChange={(event) => set("project", event.target.value)}
        className={selectClass}
      >
        <option value="">All projects</option>
        {projects
          .filter((item) => !programme || item.programmeId === programme)
          .map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
      </select>
      <select
        aria-label="Bucket filter"
        value={bucket}
        onChange={(event) => set("bucket", event.target.value)}
        className={selectClass}
      >
        <option value="">All buckets</option>
        {buckets.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </select>
      <select
        aria-label="Assignee filter"
        value={assignee}
        onChange={(event) => set("assignee", event.target.value)}
        className={selectClass}
      >
        <option value="">All assignees</option>
        {assignees.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </select>
      <select
        aria-label="Task status filter"
        value={status}
        onChange={(event) => set("status", event.target.value)}
        className={selectClass}
      >
        <option value="">All statuses</option>
        {statusOrder.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </select>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        From{" "}
        <input
          aria-label="Date range from"
          type="date"
          value={from}
          onChange={(event) => set("from", event.target.value)}
          className="h-9 rounded-md border bg-background px-2"
        />
      </label>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        To{" "}
        <input
          aria-label="Date range to"
          type="date"
          value={to}
          onChange={(event) => set("to", event.target.value)}
          className="h-9 rounded-md border bg-background px-2"
        />
      </label>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          setProgramme("");
          setProject("");
          setBucket("");
          setAssignee("");
          setStatus("");
          setFrom("");
          setTo("");
          onChange(items);
        }}
      >
        Clear
      </Button>
    </div>
  );
}

function TaskCharts({ items }: { items: PortfolioTask[] }) {
  const statusData = statusOrder
    .map((name) => ({ name, value: items.filter((item) => item.deliveryStatus === name).length }))
    .filter((item) => item.value);
  const projects = Array.from(new Set(items.map((item) => item.projectName))).slice(0, 10),
    buckets = Array.from(new Set(items.map((item) => item.bucket)));
  const projectData = projects.map((name) => ({
    name: name.length > 20 ? `${name.slice(0, 18)}…` : name,
    ...Object.fromEntries(
      buckets.map((bucket) => [
        bucket,
        items.filter((item) => item.projectName === name && item.bucket === bucket).length,
      ]),
    ),
  }));
  const effortData = projects.map((name) => ({
    name: name.length > 20 ? `${name.slice(0, 18)}…` : name,
    completed: items
      .filter((item) => item.projectName === name)
      .reduce((sum, item) => sum + item.effortCompleted, 0),
    remaining: items
      .filter((item) => item.projectName === name)
      .reduce((sum, item) => sum + item.effortRemaining, 0),
  }));
  const assignees = Array.from(new Set(items.flatMap((item) => item.assignees)))
    .map((name) => ({
      name,
      overdue: items.filter(
        (item) => item.deliveryStatus === "Overdue" && item.assignees.includes(name),
      ).length,
    }))
    .filter((item) => item.overdue)
    .sort((a, b) => b.overdue - a.overdue);
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {[
        [
          "Tasks by status",
          "Current status distribution",
          <PieChart key="status">
            <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90}>
              {statusData.map((item) => (
                <Cell key={item.name} fill={statusColour[item.name as MilestoneStatus]} />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>,
        ],
        [
          "Tasks by project and bucket",
          "Top ten projects in the filtered view",
          <BarChart key="project" data={projectData}>
            <CartesianGrid />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 9 }}
              interval={0}
              angle={-20}
              textAnchor="end"
              height={70}
            />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Legend />
            {buckets.map((bucket, index) => (
              <Bar
                key={bucket}
                dataKey={bucket}
                stackId="tasks"
                fill={`var(--viz-cat-${(index % 8) + 1})`}
              />
            ))}
          </BarChart>,
        ],
        [
          "Effort completed vs remaining",
          "Estimated hours by project",
          <BarChart key="effort" data={effortData}>
            <CartesianGrid />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 9 }}
              interval={0}
              angle={-20}
              textAnchor="end"
              height={70}
            />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="completed" name="Completed" stackId="effort" fill="var(--viz-good)" />
            <Bar dataKey="remaining" name="Remaining" stackId="effort" fill="var(--viz-cat-1)" />
          </BarChart>,
        ],
        [
          "Overdue tasks by assignee",
          "People needing delivery support",
          <BarChart key="assignee" data={assignees} layout="vertical">
            <CartesianGrid />
            <XAxis type="number" allowDecimals={false} />
            <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 10 }} />
            <Tooltip />
            <Bar dataKey="overdue" fill="var(--viz-critical)" radius={[0, 4, 4, 0]} />
          </BarChart>,
        ],
      ].map(([title, description, chart]) => (
        <ChartCard
          key={String(title)}
          title={String(title)}
          subtitle={String(description)}
          info={String(description)}
        >
          <div className="h-72">
            <ResponsiveContainer>{chart as React.ReactElement}</ResponsiveContainer>
          </div>
        </ChartCard>
      ))}
    </div>
  );
}

export function TaskGantt({
  items,
  personal = false,
}: {
  items: DisplayTask[];
  personal?: boolean;
}) {
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const groups = Array.from(
    new Set(items.map((item) => (personal ? (item.personalGroup ?? "Later") : item.projectName))),
  );
  const now = today(),
    first = new Date(now.getFullYear(), now.getMonth() - 1, 1),
    months = Array.from(
      { length: 4 },
      (_, index) => new Date(first.getFullYear(), first.getMonth() + index, 1),
    ),
    start = first.getTime(),
    end = new Date(first.getFullYear(), first.getMonth() + 4, 1).getTime(),
    position = (value: string) =>
      Math.max(0, Math.min(100, ((parse(value) - start) / (end - start)) * 100));
  return (
    <section className="rounded-lg border border-border/70 bg-card shadow-sm">
      <div className="flex items-center justify-between border-b p-4">
        <div>
          <h2 className="font-display text-lg font-semibold">
            {personal ? "My personal Gantt" : "Portfolio Gantt"}
          </h2>
          <p className="text-xs text-muted-foreground">
            Task dates and delivery status from{" "}
            {months[0]?.toLocaleDateString("en-GB", { month: "long" })} to{" "}
            {months[3]?.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
          </p>
        </div>
        <div className="hidden gap-3 text-[10px] text-muted-foreground sm:flex">
          {statusOrder.map((status) => (
            <span key={status} className="flex items-center gap-1">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: statusColour[status] }}
              />
              {status}
            </span>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[900px]">
          <div className="grid grid-cols-[260px_1fr] border-b bg-table-head">
            <span />
            <div className="flex justify-between px-3 py-2 text-[10px] text-muted-foreground">
              {months.map((month) => (
                <span key={month.getTime()}>
                  {month.toLocaleDateString("en-GB", { month: "short" })}
                </span>
              ))}
            </div>
          </div>
          {groups.map((group) => {
            const rows = items.filter(
                (item) => (personal ? (item.personalGroup ?? "Later") : item.projectName) === group,
              ),
              closed = collapsed.includes(group);
            return (
              <div key={group}>
                <button
                  onClick={() =>
                    setCollapsed((current) =>
                      closed ? current.filter((item) => item !== group) : [...current, group],
                    )
                  }
                  className="flex w-full items-center gap-2 border-b bg-accent/35 px-3 py-2 text-left text-sm font-semibold"
                >
                  {closed ? (
                    <ChevronRight className="size-4" />
                  ) : (
                    <ChevronDown className="size-4" />
                  )}
                  {group}
                  <span className="text-xs font-normal text-muted-foreground">{rows.length}</span>
                </button>
                {!closed &&
                  rows.map((item) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-[260px_1fr] border-b last:border-0"
                    >
                      <Link
                        to="/portfolio/projects/$projectCode"
                        params={{ projectCode: item.projectCode }}
                        className="truncate px-4 py-3 text-xs font-medium text-primary hover:underline"
                      >
                        {item.title}
                      </Link>
                      <div
                        className="relative my-2 mr-4 bg-muted/40"
                        style={{
                          backgroundImage:
                            "linear-gradient(to right,var(--border) 1px,transparent 1px)",
                          backgroundSize: "25% 100%",
                        }}
                      >
                        <span
                          className="absolute inset-y-0 z-10 w-px bg-health-bad"
                          style={{
                            left: `${Math.max(0, Math.min(100, ((now.getTime() - start) / (end - start)) * 100))}%`,
                          }}
                        />
                        <span
                          title={`${item.title}: ${formatDate(item.start)}–${formatDate(item.finish)}`}
                          className="absolute top-1/2 h-4 -translate-y-1/2 rounded"
                          style={{
                            left: `${position(item.start)}%`,
                            width: `${Math.max(1, position(item.finish) - position(item.start))}%`,
                            backgroundColor: statusColour[item.deliveryStatus],
                          }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function PortfolioTaskWorkspace({
  personal = false,
  showCharts = true,
  scoped = false,
}: {
  personal?: boolean;
  showCharts?: boolean;
  /** Only the selected portfolio's tasks (Delivery › Tasks); personal views show everything. */
  scoped?: boolean;
}) {
  const query = usePortfolioTasks();
  const scope = usePortfolioScope();
  return (
    <QueryState query={query}>
      {(data) => (
        <PortfolioTasks
          data={
            scoped
              ? {
                  tasks: data.tasks.filter((task) => scope.hasProject(task.projectId)),
                  projects: data.projects.filter((project) => scope.hasProject(project.id)),
                  programmes: data.programmes.filter((programme) =>
                    scope.hasProgramme(programme.id),
                  ),
                }
              : data
          }
          personal={personal}
          showCharts={showCharts}
        />
      )}
    </QueryState>
  );
}
function PortfolioTasks({
  data,
  personal,
  showCharts,
}: {
  data: PortfolioTasksData;
  personal: boolean;
  showCharts: boolean;
}) {
  const me = useMyResourceId();
  const source = useMemo(
    () =>
      data.tasks
        .filter((item) => !personal || (me !== null && item.assigneeIds.includes(me)))
        .map((item) => (personal ? { ...item, personalGroup: personalTaskGroup(item) } : item)),
    [data.tasks, personal, me],
  );
  const [filtered, setFiltered] = useState<DisplayTask[] | null>(null);
  const shown = filtered ?? source;
  return (
    <div className="space-y-6">
      {!personal && <TaskFilters items={source} data={data} onChange={setFiltered} />}
      <TaskKpis items={shown} />
      {showCharts && <TaskCharts items={shown} />}
      <section>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold">
              {personal ? "My task register" : "Portfolio task register"}
            </h2>
            <p className="text-xs text-muted-foreground">{shown.length} tasks in this view</p>
          </div>
          <Button onClick={() => openIssueTask()}>
            <ListPlus />
            Issue task
          </Button>
        </div>
        <BoardWorkspace
          title={personal ? "My tasks" : "Portfolio tasks"}
          boardKey={personal ? "my-tasks" : "portfolio-tasks"}
          itemLabel="task"
          rows={portfolioTasksToRows(shown, personal)}
          columns={columns}
          groupOptions={
            personal
              ? ["group", "project", "deliveryStatus"]
              : ["project", "programme", "bucketName", "people", "deliveryStatus"]
          }
          renderTitle={(row) => (
            <Link
              to="/portfolio/projects/$projectCode"
              params={{ projectCode: String(row["projectCode"]) }}
              className="inline-flex items-center gap-2 text-primary hover:underline"
            >
              <DeliveryStatusIcon status={String(row["deliveryStatus"])} />
              {row.title}
            </Link>
          )}
        />
      </section>
      <TaskGantt items={shown} personal={personal} />
    </div>
  );
}
