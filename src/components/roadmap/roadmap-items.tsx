// Adding to a roadmap (PMO): a project, whose dates and health the roadmap follows, or a planned
// initiative typed in here. "Edit items" takes items off again; planned ones are moved by dragging
// their bar. Also starts a portfolio's first roadmap.
import { ListChecks, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { FormProblem, FormRow, nativeSelect } from "@/components/form-row";
import { ReadOnlyTip } from "@/components/org-access-banner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Priority } from "@/data/types";
import { useMyResourceId, usePeople, useProgrammesLight, useProjects } from "@/hooks/use-hierarchy";
import { useOrgWritable } from "@/hooks/use-org-access";
import { useCan } from "@/hooks/use-permissions";
import { useRoadmapMutations } from "@/hooks/use-roadmaps";
import { formatDate } from "@/lib/format";
import { addDaysIso, todayIso } from "@/lib/today";
import type { RoadmapView } from "@/services/roadmaps";
import { errorMessage } from "@/services/service-error";

const PRIORITIES: Priority[] = ["Critical", "High", "Moderate", "Low"];

export function RoadmapItemActions({ roadmap }: { roadmap: RoadmapView }) {
  const canEdit = useCan("pmo", roadmap.workspaceId);
  const writable = useOrgWritable();
  const [open, setOpen] = useState<"add" | "edit" | null>(null);
  if (!canEdit) return null;
  return (
    <>
      <ReadOnlyTip readOnly={!writable}>
        <Button size="sm" disabled={!writable} onClick={() => setOpen("add")}>
          <Plus />
          Add item
        </Button>
      </ReadOnlyTip>
      <ReadOnlyTip readOnly={!writable}>
        <Button
          size="sm"
          variant="outline"
          disabled={!writable || !roadmap.items.length}
          onClick={() => setOpen("edit")}
        >
          <ListChecks />
          Edit items
        </Button>
      </ReadOnlyTip>
      {open === "add" && <AddItemDialog roadmap={roadmap} onClose={() => setOpen(null)} />}
      {open === "edit" && <EditItemsDialog roadmap={roadmap} onClose={() => setOpen(null)} />}
    </>
  );
}

function AddItemDialog({ roadmap, onClose }: { roadmap: RoadmapView; onClose: () => void }) {
  const { add } = useRoadmapMutations();
  const projects = useProjects().data ?? [];
  const programmes = useProgrammesLight().data ?? [];
  const people = usePeople().data ?? [];
  const me = useMyResourceId();
  const [kind, setKind] = useState<"Linked" | "Standalone">("Linked");
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [start, setStart] = useState(todayIso());
  const [finish, setFinish] = useState(() => addDaysIso(90));
  const [priority, setPriority] = useState<Priority | "">("");
  const [owner, setOwner] = useState<string | null>(null);
  const [programmeId, setProgrammeId] = useState("");
  const [problem, setProblem] = useState("");
  const onRoadmap = new Set(roadmap.items.map((item) => item.projectId));
  const inScope = (portfolioId: string | null | undefined, workspaceId: string) =>
    roadmap.portfolioId ? portfolioId === roadmap.portfolioId : workspaceId === roadmap.workspaceId;
  const choices = projects.filter(
    (project) => !onRoadmap.has(project.id) && inScope(project.portfolioId, project.workspaceId),
  );
  const programmeChoices = programmes.filter((item) => inScope(item.portfolioId, item.workspaceId));
  const programmeName = (id: string | null | undefined) =>
    programmes.find((item) => item.id === id)?.name ?? "";
  const save = (event: FormEvent) => {
    event.preventDefault();
    setProblem("");
    const project = projects.find((item) => item.id === projectId);
    add.mutate(
      {
        roadmap,
        input:
          kind === "Linked"
            ? {
                kind,
                projectId,
                programmeId: project?.programmeId || null,
                programmeName: programmeName(project?.programmeId),
              }
            : {
                kind,
                title,
                start,
                finish,
                priority: priority || null,
                ownerId: (owner ?? me) || null,
                programmeId: programmeId || null,
                programmeName: programmeName(programmeId),
              },
      },
      {
        onSuccess: () => {
          toast.success("Added to the roadmap");
          onClose();
        },
        onError: (error) => setProblem(errorMessage(error)),
      },
    );
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <form onSubmit={save} noValidate className="space-y-4">
          <DialogHeader>
            <DialogTitle>Add to {roadmap.name}</DialogTitle>
            <DialogDescription>
              A project follows its own dates and health. A planned initiative is an idea with dates
              you set here.
            </DialogDescription>
          </DialogHeader>
          <div role="group" aria-label="What to add" className="flex gap-2">
            {(["Linked", "Standalone"] as const).map((value) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant={kind === value ? "default" : "outline"}
                aria-pressed={kind === value}
                onClick={() => {
                  setKind(value);
                  setProblem("");
                }}
              >
                {value === "Linked" ? "A project" : "A planned initiative"}
              </Button>
            ))}
          </div>
          {kind === "Linked" ? (
            <FormRow
              label="Project"
              {...(choices.length ? {} : { hint: "Every project here is already on the roadmap." })}
            >
              <select
                className={nativeSelect}
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
              >
                <option value="">Choose a project</option>
                {choices.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.code} · {project.name}
                  </option>
                ))}
              </select>
            </FormRow>
          ) : (
            <>
              <FormRow label="Title">
                <Input value={title} onChange={(event) => setTitle(event.target.value)} />
              </FormRow>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormRow label="Start">
                  <Input
                    type="date"
                    value={start}
                    onChange={(event) => setStart(event.target.value)}
                  />
                </FormRow>
                <FormRow label="Finish">
                  <Input
                    type="date"
                    value={finish}
                    onChange={(event) => setFinish(event.target.value)}
                  />
                </FormRow>
                <FormRow label="Programme">
                  <select
                    className={nativeSelect}
                    value={programmeId}
                    onChange={(event) => setProgrammeId(event.target.value)}
                  >
                    <option value="">No programme</option>
                    {programmeChoices.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </FormRow>
                <FormRow label="Priority">
                  <select
                    className={nativeSelect}
                    value={priority}
                    onChange={(event) => setPriority(event.target.value as Priority | "")}
                  >
                    <option value="">Not set</option>
                    {PRIORITIES.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </FormRow>
              </div>
              <FormRow label="Owner">
                <select
                  className={nativeSelect}
                  value={owner ?? me ?? ""}
                  onChange={(event) => setOwner(event.target.value)}
                >
                  <option value="">Unassigned</option>
                  {people.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </FormRow>
            </>
          )}
          <FormProblem>{problem}</FormProblem>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={add.isPending}>
              Add to roadmap
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditItemsDialog({ roadmap, onClose }: { roadmap: RoadmapView; onClose: () => void }) {
  const { remove } = useRoadmapMutations();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Items on {roadmap.name}</DialogTitle>
          <DialogDescription>
            Removing a project only takes it off this roadmap. A planned initiative exists only
            here, so removing it deletes it.
          </DialogDescription>
        </DialogHeader>
        <ul className="divide-y" aria-label="Roadmap items">
          {roadmap.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{item.title}</p>
                <p className="text-xs text-muted-foreground">
                  {item.kind === "Linked" ? "Project" : "Planned initiative"} ·{" "}
                  {formatDate(item.start)}–{formatDate(item.finish)}
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Remove ${item.title}`}
                disabled={remove.isPending}
                onClick={() => {
                  if (
                    item.kind === "Standalone" &&
                    !window.confirm(`Delete the planned initiative “${item.title}”?`)
                  )
                    return;
                  remove.mutate(item.id, {
                    onSuccess: () => toast.success(`${item.title} removed`),
                    onError: (error) => toast.error(errorMessage(error)),
                  });
                }}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
          {!roadmap.items.length && (
            <li className="py-6 text-center text-sm text-muted-foreground">Nothing left here.</li>
          )}
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** New roadmap for the selected portfolio (PMO in its workspace). */
export function NewRoadmapButton({
  portfolio,
  onCreated,
}: {
  portfolio: { id: string; name: string; workspaceId: string } | undefined;
  onCreated?: (id: string) => void;
}) {
  const canCreate = useCan("pmo", portfolio?.workspaceId);
  const writable = useOrgWritable();
  const { create } = useRoadmapMutations();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [problem, setProblem] = useState("");
  if (!portfolio || !canCreate) return null;
  const save = (event: FormEvent) => {
    event.preventDefault();
    setProblem("");
    create.mutate(
      { workspaceId: portfolio.workspaceId, portfolioId: portfolio.id, name, description },
      {
        onSuccess: (written) => {
          toast.success("Roadmap created");
          setOpen(false);
          onCreated?.(written.id);
        },
        onError: (error) => setProblem(errorMessage(error)),
      },
    );
  };
  return (
    <>
      <ReadOnlyTip readOnly={!writable}>
        <Button
          size="sm"
          variant="outline"
          disabled={!writable}
          onClick={() => {
            setName("");
            setDescription("");
            setProblem("");
            setOpen(true);
          }}
        >
          <Plus />
          New roadmap
        </Button>
      </ReadOnlyTip>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <form onSubmit={save} noValidate className="space-y-4">
            <DialogHeader>
              <DialogTitle>New roadmap</DialogTitle>
              <DialogDescription>For {portfolio.name}. Add projects to it next.</DialogDescription>
            </DialogHeader>
            <FormRow label="Name">
              <Input value={name} onChange={(event) => setName(event.target.value)} />
            </FormRow>
            <FormRow label="Description (optional)">
              <Textarea
                rows={2}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </FormRow>
            <FormProblem>{problem}</FormProblem>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={create.isPending}>
                Create roadmap
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
