// Slides › Project Board deck on the project page: choose the sections (ticked where the project
// has something to show), adjust the headlines and download an editable PowerPoint deck.
import { useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useBoardDeckData } from "@/hooks/use-board-deck";
import { useForums } from "@/hooks/use-forums";
import { currencySymbol, formatCompactCurrency } from "@/lib/format";
import { todayIso } from "@/lib/today";
import { downloadBlob } from "@/lib/xlsx-write";
import type { Phase, ProjectSummary } from "@/services/hierarchy";
import { errorMessage } from "@/services/service-error";
import { orgDisplayNames, useSettings } from "@/services/settings";
import {
  SECTIONS,
  buildBoardDeck,
  buildSections,
  buildSummary,
  taskAppendix,
  type BoardDeckOptions,
  type SectionKey,
} from "./board-deck";
import { loadLogo, toProjectInput } from "./load";
import { fileNameFor } from "./model";

export function ProjectBoardDeckDialog({
  project,
  phases,
  onClose,
}: {
  project: ProjectSummary;
  phases: Phase[];
  onClose: () => void;
}) {
  const load = useBoardDeckData(project.id);
  const forums = useForums();
  const settings = useSettings();
  const [forumId, setForumId] = useState("");
  const [meetingDate, setMeetingDate] = useState(todayIso());
  const [off, setOff] = useState<ReadonlySet<SectionKey>>(new Set());
  const [headlines, setHeadlines] = useState<Record<string, string>>({});
  const [rolesOnly, setRolesOnly] = useState(false);
  const [appendix, setAppendix] = useState(true);
  const [taskList, setTaskList] = useState(false);
  const [busy, setBusy] = useState(false);

  const forumName = forums.data?.find((f) => f.id === forumId)?.name ?? "Project Board";
  const data = load.data?.data;
  const built = useMemo(() => {
    if (!data) return null;
    // Always short amounts (£1.2m): full ones don't fit a slide's tables, and must not be cut.
    const short = { ...settings, regional: { ...settings.regional, compactFormatting: true } };
    const options: BoardDeckOptions = {
      title: project.name,
      forumName,
      orgName: orgDisplayNames(settings).name,
      meetingDate: meetingDate || data.today,
      today: data.today,
      logo: null,
      appUrl: typeof window === "undefined" ? null : window.location.origin,
      money: (value) => formatCompactCurrency(value, short),
      currency: currencySymbol(settings),
      rolesOnly,
    };
    const input = toProjectInput(project, data.overview, phases.length);
    return {
      options,
      input,
      summary: buildSummary(options, input, data),
      sections: buildSections(options, input, data),
      tasks: taskAppendix(options, input, data).length,
    };
  }, [data, project, phases.length, forumName, settings, meetingDate, rolesOnly]);

  const available = built ? SECTIONS.filter((s) => built.sections[s.key].main.length) : [];
  const missing = built ? SECTIONS.filter((s) => !built.sections[s.key].main.length) : [];
  const chosen = available.filter((s) => !off.has(s.key));
  const extra = built ? chosen.reduce((n, s) => n + built.sections[s.key].appendix.length, 0) : 0;
  const count = built
    ? 2 +
      chosen.reduce((n, s) => n + built.sections[s.key].main.length, 0) +
      (appendix ? extra : 0) +
      (taskList ? built.tasks : 0)
    : 0;

  const toggle = (key: SectionKey, on: boolean) =>
    setOff((current) => {
      const next = new Set(current);
      if (on) next.delete(key);
      else next.add(key);
      return next;
    });

  const download = async () => {
    if (!built || !data) return;
    setBusy(true);
    try {
      const [{ renderBoardDeck }, logo] = await Promise.all([
        import("./render-board-deck"),
        loadLogo(settings.organisation.logoDataUrl),
      ]);
      const deck = buildBoardDeck({ ...built.options, logo }, built.input, data, {
        sections: new Set(chosen.map((s) => s.key)),
        appendix,
        taskList,
        headlines,
      });
      const blob = await renderBoardDeck(
        { ...deck, accent: settings.organisation.brandColour },
        data.today,
      );
      downloadBlob(
        fileNameFor(`${project.code} ${project.name} ${forumName} ${built.options.meetingDate}`),
        blob,
      );
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const headlineBox = (id: string, label: string, fallback: string) => (
    <Textarea
      aria-label={`Headline: ${label}`}
      rows={2}
      className="min-h-0 text-sm"
      value={headlines[id] ?? fallback}
      onChange={(e) => setHeadlines((current) => ({ ...current, [id]: e.target.value }))}
    />
  );

  return (
    <Dialog open onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Project Board deck</DialogTitle>
          <DialogDescription>
            An editable PowerPoint deck for {project.name}, from what is recorded in ORMO today.
            Sections with nothing recorded are left out.
          </DialogDescription>
        </DialogHeader>
        {load.isError ? (
          <p className="text-sm text-destructive">{errorMessage(load.error)}</p>
        ) : !built || !load.data ? (
          <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Reading the project…
          </p>
        ) : (
          <div className="-mx-1 min-h-0 flex-1 space-y-5 overflow-y-auto px-1">
            {load.data.failed.length > 0 && (
              <p role="alert" className="rounded-md border border-destructive/40 p-3 text-sm">
                Couldn't read: {load.data.failed.join(", ")}. Their slides are left out. Close this
                and try again to include them.
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="pbd-forum">Board or forum</Label>
                <select
                  id="pbd-forum"
                  className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                  value={forumId}
                  onChange={(e) => setForumId(e.target.value)}
                >
                  <option value="">Project Board</option>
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
                <Label htmlFor="pbd-date">Meeting date</Label>
                <Input
                  id="pbd-date"
                  type="date"
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                />
              </div>
            </div>

            <fieldset className="space-y-3">
              <legend className="mb-2 text-sm font-medium">Slides and headlines</legend>
              <div className="space-y-1.5 rounded-md border p-3">
                <p className="text-sm font-medium">
                  Executive summary{" "}
                  <span className="font-normal text-muted-foreground">(always included)</span>
                </p>
                {"header" in built.summary &&
                  headlineBox(built.summary.id, "Executive summary", built.summary.header.headline)}
              </div>
              {available.map(({ key, label }) => {
                const slides = built.sections[key].main;
                const on = !off.has(key);
                return (
                  <div key={key} className="space-y-1.5 rounded-md border p-3">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id={`pbd-${key}`}
                        checked={on}
                        onCheckedChange={(value) => toggle(key, value === true)}
                      />
                      <Label htmlFor={`pbd-${key}`}>
                        {label}
                        {slides.length > 1 && (
                          <span className="font-normal text-muted-foreground">
                            {" "}
                            ({slides.length} slides)
                          </span>
                        )}
                      </Label>
                    </div>
                    {on &&
                      slides.map((s, i) => (
                        <div key={s.id}>
                          {headlineBox(
                            s.id,
                            slides.length > 1 ? `${label} ${i + 1}` : label,
                            s.header.headline,
                          )}
                        </div>
                      ))}
                  </div>
                );
              })}
              {missing.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Nothing to show for: {missing.map((s) => s.label.toLowerCase()).join(", ")}.
                </p>
              )}
            </fieldset>

            <div className="space-y-3">
              <Option
                id="pbd-roles"
                label="Show roles instead of names on the resources slide"
                checked={rolesOnly}
                onChange={setRolesOnly}
              />
              {extra > 0 && (
                <Option
                  id="pbd-appendix"
                  label={`Add an appendix with the full lists (${extra} ${extra === 1 ? "slide" : "slides"})`}
                  checked={appendix}
                  onChange={setAppendix}
                />
              )}
              {built.tasks > 0 && (
                <Option
                  id="pbd-tasks"
                  label={`Add every task (${built.tasks} ${built.tasks === 1 ? "slide" : "slides"})`}
                  checked={taskList}
                  onChange={setTaskList}
                />
              )}
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void download()} disabled={!built || busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            {built ? `Download ${count} slides` : "Download"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Option({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <Label htmlFor={id} className="font-normal">
        {label}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
