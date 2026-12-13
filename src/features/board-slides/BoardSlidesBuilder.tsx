// Governance › Board slides: pick a forum, a portfolio and what to include, check the
// headlines, then download an editable PowerPoint. Nothing is saved in ORMO.
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Loader2, Minus, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { useOrgId } from "@/components/auth/organisation-provider";
import { QueryState } from "@/components/query-state";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useForums } from "@/hooks/use-forums";
import { downloadBlob } from "@/lib/xlsx-write";
import { todayIso } from "@/lib/today";
import { errorMessage } from "@/services/service-error";
import { orgDisplayNames, useSettings } from "@/services/settings";
import type { ProjectSummary } from "@/services/hierarchy";
import { type BoardScope, loadBoardScope, loadProjectInputs, loadLogo } from "./load";
import {
  type BoardSlide,
  type SlideDeck,
  buildDeck,
  defaultPackTitle,
  fileNameFor,
  withHeadline,
} from "./model";

const select = "h-9 w-full rounded-md border bg-background px-2 text-sm";

const KIND_LABEL: Record<BoardSlide["kind"], string> = {
  cover: "Cover",
  agenda: "Agenda",
  portfolio: "Portfolio summary",
  programme: "Programme summary",
  project: "Project summary",
};

export function BoardSlidesBuilder() {
  const orgId = useOrgId();
  const scope = useQuery({
    queryKey: ["board-slides", orgId, "scope"],
    queryFn: () => loadBoardScope(orgId),
  });
  return <QueryState query={scope}>{(data) => <Builder scope={data} />}</QueryState>;
}

function Builder({ scope }: { scope: BoardScope }) {
  const settings = useSettings();
  const forums = useForums();
  const names = orgDisplayNames(settings);
  const [forumId, setForumId] = useState("");
  const [meetingDate, setMeetingDate] = useState(todayIso());
  const [title, setTitle] = useState(() => defaultPackTitle(names.shortName, todayIso()));
  const [titleEdited, setTitleEdited] = useState(false);
  const [portfolioId, setPortfolioId] = useState(scope.portfolios[0]?.id ?? "");
  const [includeCover, setIncludeCover] = useState(true);
  const [includeAgenda, setIncludeAgenda] = useState(true);
  const [agenda, setAgenda] = useState<string[]>(["", "", "", ""]);
  const [includePortfolio, setIncludePortfolio] = useState(true);
  const [programmeIds, setProgrammeIds] = useState<Set<string>>(new Set());
  const [projectIds, setProjectIds] = useState<Set<string>>(new Set());
  const [deck, setDeck] = useState<SlideDeck | null>(null);
  const [today, setToday] = useState(todayIso());
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [downloading, setDownloading] = useState(false);

  const forum = forums.data?.find((f) => f.id === forumId) ?? null;
  const portfolio = scope.portfolios.find((p) => p.id === portfolioId) ?? null;
  const inPortfolio = useMemo(
    () => scope.projects.filter((p) => p.portfolioId === portfolioId),
    [scope.projects, portfolioId],
  );
  const active = useMemo(() => inPortfolio.filter((p) => p.state === "Active"), [inPortfolio]);
  const programmes = useMemo(
    () =>
      scope.programmes.filter(
        (g) => g.portfolioId === portfolioId && active.some((p) => p.programmeId === g.id),
      ),
    [scope.programmes, portfolioId, active],
  );

  // A new portfolio selects all its programmes and active projects.
  useEffect(() => {
    setProgrammeIds(new Set(programmes.map((g) => g.id)));
    setProjectIds(new Set(active.map((p) => p.id)));
    setDeck(null);
  }, [programmes, active]);

  useEffect(() => {
    if (!titleEdited) setTitle(defaultPackTitle(names.shortName, meetingDate));
  }, [meetingDate, names.shortName, titleEdited]);

  const toggle = (set: Set<string>, id: string, on: boolean) => {
    const next = new Set(set);
    if (on) next.add(id);
    else next.delete(id);
    return next;
  };

  const groups = useMemo(() => {
    const map = new Map<string, ProjectSummary[]>();
    for (const p of active) {
      const key = p.programmeName || "No programme";
      map.set(key, [...(map.get(key) ?? []), p]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [active]);

  const prepare = async () => {
    try {
      setProgress({ done: 0, total: active.length });
      const [{ inputs, today: dbToday }, logo] = await Promise.all([
        loadProjectInputs(active, scope.phaseCount, (done, total) => setProgress({ done, total })),
        loadLogo(settings.organisation.logoDataUrl),
      ]);
      const day = dbToday ?? todayIso();
      setToday(day);
      const order = new Map(active.map((p, i) => [p.id, i]));
      setDeck(
        buildDeck(
          {
            title,
            forumName: forum?.name ?? null,
            orgName: names.name,
            meetingDate,
            today: day,
            logo,
            appUrl: window.location.origin,
          },
          {
            cover: includeCover,
            agenda: includeAgenda ? agenda : null,
            portfolio:
              includePortfolio && portfolio
                ? { id: portfolio.id, name: portfolio.name, overall: portfolio.overall }
                : null,
            programmeIds: programmes.filter((g) => programmeIds.has(g.id)).map((g) => g.id),
            projectIds: [...projectIds].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0)),
          },
          inputs,
          programmes,
        ),
      );
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setProgress(null);
    }
  };

  const download = async () => {
    if (!deck) return;
    setDownloading(true);
    try {
      const { renderDeck } = await import("./render-pptx");
      downloadBlob(
        fileNameFor(deck.title),
        await renderDeck({ ...deck, accent: settings.organisation.brandColour }, today),
      );
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDownloading(false);
    }
  };

  const nothing =
    !includeCover &&
    !includeAgenda &&
    !includePortfolio &&
    programmeIds.size === 0 &&
    projectIds.size === 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="space-y-5 rounded-lg border bg-card p-5" aria-label="Pack settings">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="bs-forum">Board or forum</Label>
            <select
              id="bs-forum"
              className={select}
              value={forumId}
              onChange={(e) => {
                setForumId(e.target.value);
                const next = forums.data?.find((f) => f.id === e.target.value);
                if (next?.nextMeetingDate) setMeetingDate(next.nextMeetingDate.slice(0, 10));
                setDeck(null);
              }}
            >
              <option value="">None</option>
              {(forums.data ?? [])
                .filter((f) => f.active)
                .map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="bs-date">Meeting date</Label>
            <Input
              id="bs-date"
              type="date"
              value={meetingDate}
              onChange={(e) => {
                setMeetingDate(e.target.value);
                setDeck(null);
              }}
            />
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="bs-title">Pack name</Label>
          <div className="flex gap-2">
            <Input
              id="bs-title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setTitleEdited(true);
                setDeck(null);
              }}
            />
            {titleEdited && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Use the suggested name"
                onClick={() => setTitleEdited(false)}
              >
                <RotateCcw className="size-4" />
              </Button>
            )}
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="bs-portfolio">Portfolio</Label>
          <select
            id="bs-portfolio"
            className={select}
            value={portfolioId}
            onChange={(e) => setPortfolioId(e.target.value)}
          >
            {scope.portfolios.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Include</legend>
          <CheckRow
            label="Cover"
            checked={includeCover}
            onChange={(v) => {
              setIncludeCover(v);
              setDeck(null);
            }}
          />
          <CheckRow
            label="Agenda"
            checked={includeAgenda}
            onChange={(v) => {
              setIncludeAgenda(v);
              setDeck(null);
            }}
          />
          {includeAgenda && (
            <ol className="ml-7 space-y-2">
              {agenda.map((item, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="w-6 text-sm tabular-nums text-muted-foreground">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <Input
                    aria-label={`Agenda item ${i + 1}`}
                    placeholder="Leave blank to fill in later"
                    value={item}
                    onChange={(e) => {
                      setAgenda(agenda.map((a, k) => (k === i ? e.target.value : a)));
                      setDeck(null);
                    }}
                  />
                </li>
              ))}
              <li className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={agenda.length >= 8}
                  onClick={() => setAgenda([...agenda, ""])}
                >
                  <Plus className="size-4" /> Add line
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={agenda.length <= 1}
                  onClick={() => setAgenda(agenda.slice(0, -1))}
                >
                  <Minus className="size-4" /> Remove line
                </Button>
              </li>
            </ol>
          )}
          <CheckRow
            label="Portfolio summary"
            checked={includePortfolio}
            onChange={(v) => {
              setIncludePortfolio(v);
              setDeck(null);
            }}
          />
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Programme summaries</legend>
          {programmes.length === 0 && (
            <p className="text-sm text-muted-foreground">No programmes with active projects.</p>
          )}
          {programmes.map((g) => (
            <CheckRow
              key={g.id}
              label={g.name}
              checked={programmeIds.has(g.id)}
              onChange={(v) => {
                setProgrammeIds(toggle(programmeIds, g.id, v));
                setDeck(null);
              }}
            />
          ))}
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Project summaries</legend>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setProjectIds(new Set(active.map((p) => p.id)));
                setDeck(null);
              }}
            >
              All
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setProjectIds(
                  new Set(
                    active
                      .filter(
                        (p) => p.health.overall === "At Risk" || p.health.overall === "Off Track",
                      )
                      .map((p) => p.id),
                  ),
                );
                setDeck(null);
              }}
            >
              Amber and red only
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setProjectIds(new Set());
                setDeck(null);
              }}
            >
              None
            </Button>
          </div>
          {groups.map(([name, list]) => (
            <div key={name} className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {name}
              </p>
              {list.map((p) => (
                <CheckRow
                  key={p.id}
                  label={`${p.name} (${statusWord(p.health.overall)})`}
                  checked={projectIds.has(p.id)}
                  onChange={(v) => {
                    setProjectIds(toggle(projectIds, p.id, v));
                    setDeck(null);
                  }}
                />
              ))}
            </div>
          ))}
          {active.length === 0 && (
            <p className="text-sm text-muted-foreground">No active projects in this portfolio.</p>
          )}
        </fieldset>

        <Button onClick={() => void prepare()} disabled={!!progress || nothing || !portfolio}>
          {progress ? <Loader2 className="size-4 animate-spin" /> : null}
          {progress
            ? `Reading projects ${progress.done} of ${progress.total}…`
            : deck
              ? "Prepare again"
              : "Prepare slides"}
        </Button>
      </section>

      <section className="space-y-4" aria-label="Slides">
        {!deck ? (
          <div className="rounded-lg border border-dashed p-8 text-sm text-muted-foreground">
            Choose what to include, then Prepare slides. You can edit each headline before you
            download. Headlines, status and figures come from each project's stored health and last
            highlight report.
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                {deck.slides.length} slides · PowerPoint, editable after download
              </p>
              <Button onClick={() => void download()} disabled={downloading}>
                {downloading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Download className="size-4" />
                )}
                Download PowerPoint
              </Button>
            </div>
            <ol className="space-y-3">
              {deck.slides.map((slide, i) => (
                <SlideRow
                  key={slide.id}
                  index={i}
                  slide={slide}
                  onHeadline={(text) => setDeck(withHeadline(deck, slide.id, text))}
                />
              ))}
            </ol>
          </>
        )}
      </section>
    </div>
  );
}

const statusWord = (h: string) =>
  h === "On Track" ? "Green" : h === "At Risk" ? "Amber" : h === "Off Track" ? "Red" : "not set";

function CheckRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <Checkbox checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      {label}
    </label>
  );
}

function SlideRow({
  index,
  slide,
  onHeadline,
}: {
  index: number;
  slide: BoardSlide;
  onHeadline: (text: string) => void;
}) {
  const title =
    slide.kind === "cover"
      ? slide.title
      : slide.kind === "agenda"
        ? `${slide.items.filter(Boolean).length} of ${slide.items.length} lines filled in`
        : slide.header.tracker.split("|").pop()?.trim();
  return (
    <li className="rounded-lg border bg-card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {index + 1}. {KIND_LABEL[slide.kind]}
        {slide.kind !== "cover" && slide.kind !== "agenda" && slide.header.status
          ? ` · ${slide.header.status.label}`
          : ""}
      </p>
      <p className="mt-1 text-sm font-medium">{title}</p>
      {"header" in slide && (
        <div className="mt-2 space-y-1">
          <Label htmlFor={`bs-h-${slide.id}`} className="text-xs text-muted-foreground">
            Headline
          </Label>
          <Textarea
            id={`bs-h-${slide.id}`}
            rows={2}
            value={slide.header.headline}
            onChange={(e) => onHeadline(e.target.value)}
          />
        </div>
      )}
    </li>
  );
}
