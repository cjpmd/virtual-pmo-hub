// "Slides" on the project page: a one-page summary, or a full Project Board deck. Both are
// editable PowerPoint files; nothing is saved in ORMO.
import { useState } from "react";
import { ChevronDown, Presentation } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Phase, ProjectSummary } from "@/services/hierarchy";
import { ProjectBoardDeckDialog } from "./ProjectBoardDeckDialog";
import { ProjectSlideDialog } from "./ProjectSlideDialog";

export function ProjectSlidesMenu({
  project,
  phases,
  className,
}: {
  project: ProjectSummary;
  phases: Phase[];
  className?: string;
}) {
  const [open, setOpen] = useState<"slide" | "deck" | null>(null);
  const close = () => setOpen(null);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline" className={className}>
            <Presentation />
            Slides
            <ChevronDown aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72">
          <DropdownMenuItem onSelect={() => setOpen("deck")}>
            <span>
              <span className="block font-medium">Project Board deck</span>
              <span className="block text-xs text-muted-foreground">
                Plan, finances, risks, benefits and more
              </span>
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setOpen("slide")}>
            <span>
              <span className="block font-medium">One-page summary</span>
              <span className="block text-xs text-muted-foreground">
                A single slide for this project
              </span>
            </span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {open === "slide" && <ProjectSlideDialog project={project} phases={phases} onClose={close} />}
      {open === "deck" && (
        <ProjectBoardDeckDialog project={project} phases={phases} onClose={close} />
      )}
    </>
  );
}
