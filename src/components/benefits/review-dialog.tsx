// Record a review of a benefit. A post-implementation review is what lets a benefit move to
// Realised or Partially realised (v_benefit_realisation.lifecycle_valid).
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { FormProblem, FormRow, nativeSelect } from "@/components/form-row";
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
import { useBenefitMutations } from "@/hooks/use-benefits";
import { useMyResourceId, usePeople } from "@/hooks/use-hierarchy";
import { todayIso } from "@/lib/today";
import type { BenefitReviewType, BenefitView } from "@/services/benefits";
import { errorMessage } from "@/services/service-error";

const TYPES: BenefitReviewType[] = ["Scheduled review", "Post-implementation review"];

export function ReviewDialog({ benefit, onClose }: { benefit: BenefitView; onClose: () => void }) {
  const { createReview } = useBenefitMutations();
  const people = usePeople().data ?? [];
  const me = useMyResourceId();
  const [type, setType] = useState<BenefitReviewType>("Scheduled review");
  const [date, setDate] = useState(todayIso());
  const [reviewer, setReviewer] = useState<string | null>(null);
  const [findings, setFindings] = useState("");
  const [lessons, setLessons] = useState("");
  const [problem, setProblem] = useState("");
  const save = (event: FormEvent) => {
    event.preventDefault();
    setProblem("");
    createReview.mutate(
      {
        benefitId: benefit.id,
        input: {
          type,
          date,
          reviewerId: (reviewer ?? me) || null,
          findings,
          lessonsLearned: lessons,
        },
      },
      {
        onSuccess: () => {
          toast.success("Review added");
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
            <DialogTitle>Add a review</DialogTitle>
            <DialogDescription>
              {benefit.reference} · {benefit.title}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormRow label="Type of review">
              <select
                className={nativeSelect}
                value={type}
                onChange={(event) => setType(event.target.value as BenefitReviewType)}
              >
                {TYPES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </FormRow>
            <FormRow label="Date">
              <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </FormRow>
          </div>
          <FormRow label="Reviewer">
            <select
              className={nativeSelect}
              value={reviewer ?? me ?? ""}
              onChange={(event) => setReviewer(event.target.value)}
            >
              <option value="">Unassigned</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </FormRow>
          <FormRow label="What did it find?">
            <Textarea
              rows={3}
              value={findings}
              onChange={(event) => setFindings(event.target.value)}
            />
          </FormRow>
          <FormRow label="Lesson learned (optional)">
            <Textarea
              rows={2}
              value={lessons}
              onChange={(event) => setLessons(event.target.value)}
            />
          </FormRow>
          <FormProblem>{problem}</FormProblem>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={createReview.isPending}>
              Add review
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
