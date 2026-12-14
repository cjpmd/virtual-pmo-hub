// "Project slide" on the project page: one editable PowerPoint slide for this project, in the
// same layout as the board pack, for a project manager to share.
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
import { useForums } from "@/hooks/use-forums";
import { useProjectOverview } from "@/hooks/use-project-overview";
import { downloadBlob } from "@/lib/xlsx-write";
import { todayIso } from "@/lib/today";
import type { Phase, ProjectSummary } from "@/services/hierarchy";
import { errorMessage } from "@/services/service-error";
import { orgDisplayNames, useSettings } from "@/services/settings";
import { loadLogo, toProjectInput } from "./load";
import { buildProjectSlide, fileNameFor } from "./model";

export function ProjectSlideButton({
  project,
  phases,
  className,
}: {
  project: ProjectSummary;
  phases: Phase[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" className={className} onClick={() => setOpen(true)}>
        <Presentation />
        Project slide
      </Button>
      {open && (
        <ProjectSlideDialog project={project} phases={phases} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function ProjectSlideDialog({
  project,
  phases,
  onClose,
}: {
  project: ProjectSummary;
  phases: Phase[];
  onClose: () => void;
}) {
  const overview = useProjectOverview(project.id);
  const forums = useForums();
  const settings = useSettings();
  const [forumId, setForumId] = useState("");
  const [headline, setHeadline] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const forum = forums.data?.find((f) => f.id === forumId) ?? null;
  const today = overview.data?.today ?? todayIso();

  const slide = useMemo(() => {
    if (overview.isLoading) return null;
    const input = toProjectInput(project, overview.data ?? null, phases.length);
    return buildProjectSlide(
      {
        title: project.name,
        forumName: forum?.name ?? null,
        orgName: orgDisplayNames(settings).name,
        meetingDate: today,
        today,
        logo: null,
        appUrl: typeof window === "undefined" ? null : window.location.origin,
      },
      input,
    );
  }, [overview.isLoading, overview.data, project, phases.length, forum, settings, today]);

  useEffect(() => {
    if (slide && headline === null) setHeadline(slide.header.headline);
  }, [slide, headline]);

  const download = async () => {
    if (!slide) return;
    setBusy(true);
    try {
      const [{ renderDeck }, logo] = await Promise.all([
        import("./render-pptx"),
        loadLogo(settings.organisation.logoDataUrl),
      ]);
      const blob = await renderDeck(
        {
          title: `${project.name} – project update`,
          logo,
          accent: settings.organisation.brandColour,
          slides: [
            { ...slide, header: { ...slide.header, headline: headline ?? slide.header.headline } },
          ],
        },
        today,
      );
      downloadBlob(fileNameFor(`${project.code} ${project.name} project slide`), blob);
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Project slide</DialogTitle>
          <DialogDescription>
            One PowerPoint slide for {project.name}, from its stored health, milestones and last
            highlight report. You can edit it after download.
          </DialogDescription>
        </DialogHeader>
        {overview.isError ? (
          <p className="text-sm text-destructive">{errorMessage(overview.error)}</p>
        ) : !slide ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Reading the project…
          </p>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="ps-forum">Board or forum (top label)</Label>
              <select
                id="ps-forum"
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
              <Label htmlFor="ps-headline">Headline</Label>
              <Textarea
                id="ps-headline"
                rows={3}
                value={headline ?? ""}
                onChange={(e) => setHeadline(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Status: {slide.header.status?.label ?? "Not set"} · {slide.milestones.length}{" "}
                milestones · {slide.decisions.length} decisions needed
              </p>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void download()} disabled={!slide || busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            Download slide
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
