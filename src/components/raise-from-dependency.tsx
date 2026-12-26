import { useState } from "react";
import { ShieldAlert, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";
import { FormProblem } from "@/components/form-row";
import { Button } from "@/components/ui/button";
import { DialogPanel } from "@/components/ui/dialog-panel";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useDependencyMutations } from "@/hooks/use-dependencies";
import { usePeople } from "@/hooks/use-hierarchy";
import { PICK_OWNER, typedPersonId } from "@/lib/typed-person";
import { raidDraft, type ResolvedDependency } from "@/services/dependencies";

/** Records what an off-track dependency leads to, as a risk or an issue linked back to it. */
export function RaiseFromDependency({
  dependency,
  kind,
  close,
}: {
  dependency: ResolvedDependency;
  kind: "Risk" | "Issue";
  close: () => void;
}) {
  const people = usePeople().data ?? [];
  const { raise } = useDependencyMutations();
  const [draft, setDraft] = useState(() => raidDraft(dependency, kind));
  const [problem, setProblem] = useState("");
  const change = (patch: Partial<typeof draft>) => {
    setProblem("");
    setDraft({ ...draft, ...patch });
  };

  const save = () => {
    const ownerId = typedPersonId(people, draft.owner);
    if (!draft.title.trim()) return setProblem("Give it a title.");
    if (ownerId === undefined) return setProblem(PICK_OWNER);
    raise.mutate(
      {
        dependency,
        kind,
        title: draft.title,
        description: draft.description,
        ownerId,
        date: draft.dueDate || null,
      },
      {
        onSuccess: () => {
          toast.success(`${kind} raised and linked to ${dependency.reference}.`);
          close();
        },
      },
    );
  };

  return (
    <>
      <button
        aria-label="Close RAID draft"
        className="fixed inset-0 z-[60] bg-overlay"
        onClick={close}
      />
      <DialogPanel
        onClose={close}
        focusField
        aria-label={`Raise ${kind.toLowerCase()}`}
        className="fixed inset-y-0 right-0 z-[70] w-full max-w-lg overflow-y-auto border-l bg-background p-6 shadow-xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-primary">Linked RAID item</p>
            <h2 className="mt-2 font-display text-xl font-semibold">Raise {kind.toLowerCase()}</h2>
          </div>
          <Button size="icon" variant="ghost" onClick={close} aria-label="Close">
            <X />
          </Button>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Pre-filled from {dependency.reference}. It will be linked back to the dependency.
        </p>
        <label className="mt-5 block space-y-1.5">
          <span className="text-xs font-semibold text-muted-foreground">Title</span>
          <Input value={draft.title} onChange={(event) => change({ title: event.target.value })} />
        </label>
        <label className="mt-4 block space-y-1.5">
          <span className="text-xs font-semibold text-muted-foreground">Description</span>
          <Textarea
            rows={6}
            value={draft.description}
            onChange={(event) => change({ description: event.target.value })}
          />
        </label>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted-foreground">Owner</span>
            <Input
              list="raid-draft-people"
              value={draft.owner}
              onChange={(event) => change({ owner: event.target.value })}
            />
            <datalist id="raid-draft-people">
              {people.map((person) => (
                <option key={person.id} value={person.name} />
              ))}
            </datalist>
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-muted-foreground">
              {kind === "Risk" ? "Review date" : "Due date"}
            </span>
            <Input
              type="date"
              value={draft.dueDate}
              onChange={(event) => change({ dueDate: event.target.value })}
            />
          </label>
        </div>
        <div className="mt-4">
          <FormProblem>{problem}</FormProblem>
        </div>
        <div className="mt-4 flex gap-2">
          <Button disabled={raise.isPending} onClick={save}>
            {kind === "Risk" ? <ShieldAlert /> : <TriangleAlert />}Create {kind.toLowerCase()}
          </Button>
          <Button variant="outline" onClick={close}>
            Cancel
          </Button>
        </div>
      </DialogPanel>
    </>
  );
}
