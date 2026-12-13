// "Portfolio slide" on the portfolio overview and "Programme slide" on a programme page: the
// board pack's portfolio or programme summary on its own, as an editable PowerPoint file. Reads
// only through src/services (load.ts), like the board pack.
import { useEffect, useMemo, useState } from "react";
import { Loader2, Presentation } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useOrgId } from "@/components/auth/organisation-provider";
import type { Health } from "@/data/types";
import { useForums } from "@/hooks/use-forums";
import { downloadBlob } from "@/lib/xlsx-write";
import { todayIso } from "@/lib/today";
import { errorMessage } from "@/services/service-error";
import { orgDisplayNames, useSettings } from "@/services/settings";
import { loadBoardScope, loadLogo, loadProjectInputs } from "./load";
import {
  buildPortfolioSlide,
  buildProgrammeSlides,
  fileNameFor,
  type BoardSlide,
  type PackOptions,
  type ProgrammeInput,
  type ProjectInput,
} from "./model";

export type SummaryTarget =
  | { kind: "portfolio"; id: string; name: string; health: Health }
  | {
      kind: "programme";
      id: string;
      name: string;
      health: Health;
      managerName: string;
      portfolioId: string | null;
    };

const LABEL = { portfolio: "Portfolio slide", programme: "Programme slide" } as const;

export function SummarySlideButton({
  target,
  className,
}: {
  target: SummaryTarget;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" className={className} onClick={() => setOpen(true)}>
        <Presentation />
        {LABEL[target.kind]}
      </Button>
      {open && <SummarySlideDialog target={target} onClose={() => setOpen(false)} />}
    </>
  );
}

interface Loaded {
  projects: ProjectInput[];
  programmes: ProgrammeInput[];
  today: string;
}

function SummarySlideDialog({ target, onClose }: { target: SummaryTarget; onClose: () => void }) {
  const orgId = useOrgId();
  const forums = useForums();
  const settings = useSettings();
  const [forumId, setForumId] = useState("");
  const [headline, setHeadline] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const forum = forums.data?.find((f) => f.id === forumId) ?? null;

  // The active projects in scope, each with its overview (as the board pack reads them).
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const scope = await loadBoardScope(orgId);
        const active = scope.projects.filter(
          (p) =>
            p.state === "Active" &&
            (target.kind === "portfolio"
              ? p.portfolioId === target.id
              : p.programmeId === target.id),
        );
        setProgress({ done: 0, total: active.length });
        const { inputs, today } = await loadProjectInputs(
          active,
          scope.phaseCount,
          (done, total) => {
            if (!cancelled) setProgress({ done, total });
          },
        );
        if (cancelled) return;
        setLoaded({
          projects: inputs,
          programmes: scope.programmes.filter(
            (g) =>
              target.kind === "portfolio" &&
              g.portfolioId === target.id &&
              inputs.some((p) => p.programmeId === g.id),
          ),
          today: today ?? todayIso(),
        });
      } catch (error) {
        if (!cancelled) setFailed(errorMessage(error));
      } finally {
        if (!cancelled) setProgress(null);
      }
    })();
    return () => {
      cancelled = true;
    };
    // The target object is rebuilt on every render of the page; its kind and id are what count.
  }, [orgId, target.kind, target.id]);

  const slides = useMemo<BoardSlide[] | null>(() => {
    if (!loaded) return null;
    const options: PackOptions = {
      title: target.name,
      forumName: forum?.name ?? null,
      orgName: orgDisplayNames(settings).name,
      meetingDate: loaded.today,
      today: loaded.today,
      logo: null,
      appUrl: typeof window === "undefined" ? null : window.location.origin,
    };
    return target.kind === "portfolio"
      ? [
          buildPortfolioSlide(
            options,
            { id: target.id, name: target.name, overall: target.health },
            loaded.projects,
            loaded.programmes,
          ),
        ]
      : buildProgrammeSlides(
          options,
          {
            id: target.id,
            name: target.name,
            overall: target.health,
            managerName: target.managerName,
            portfolioId: target.portfolioId,
          },
          loaded.projects,
        );
  }, [loaded, target, forum, settings]);

  const first = slides?.[0];
  const firstHeadline = first && "header" in first ? first.header.headline : null;
  useEffect(() => {
    if (firstHeadline !== null && headline === null) setHeadline(firstHeadline);
  }, [firstHeadline, headline]);

  const download = async () => {
    if (!slides || !loaded) return;
    setBusy(true);
    try {
      const [{ renderDeck }, logo] = await Promise.all([
        import("./render-pptx"),
        loadLogo(settings.organisation.logoDataUrl),
      ]);
      const edited = slides.map((s, i) =>
        i === 0 && "header" in s && headline !== null
          ? { ...s, header: { ...s.header, headline } }
          : s,
      );
      const what = target.kind === "portfolio" ? "portfolio summary" : "programme summary";
      const blob = await renderDeck(
        {
          title: `${target.name} – ${what}`,
          logo,
          accent: settings.organisation.brandColour,
          slides: edited,
        },
        loaded.today,
      );
      downloadBlob(fileNameFor(`${target.name} ${what}`), blob);
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const kind = target.kind === "portfolio" ? "portfolio" : "programme";
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{LABEL[target.kind]}</DialogTitle>
          <DialogDescription>
            The {kind} summary from the board pack for {target.name}: its active projects' stored
            health, milestones and decisions needed. You can edit it after download.
          </DialogDescription>
        </DialogHeader>
        {failed ? (
          <p className="text-sm text-destructive">{failed}</p>
        ) : !slides ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            {progress && progress.total > 0
              ? `Reading projects… ${progress.done} of ${progress.total}`
              : `Reading the ${kind}…`}
          </p>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="ss-forum">Board or forum (top label)</Label>
              <select
                id="ss-forum"
                className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                value={forumId}
                onChange={(e) => setForumId(e.target.value)}
              >
                <option value="">Programme Board</option>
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
              <Label htmlFor="ss-headline">Headline</Label>
              <Textarea
                id="ss-headline"
                rows={3}
                value={headline ?? ""}
                onChange={(e) => setHeadline(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                {loaded?.projects.length ?? 0} active project
                {loaded?.projects.length === 1 ? "" : "s"}
                {slides.length > 1 ? ` · ${slides.length} slides` : ""}
              </p>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void download()} disabled={!slides || busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            {slides && slides.length > 1 ? "Download slides" : "Download slide"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
