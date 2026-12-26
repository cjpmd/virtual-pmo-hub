// Add or edit a benefit's measure: what is measured, from what baseline, and the target for each
// measurement period. Without a measure nothing can be recorded against the benefit, and without
// targets its realisation can't be worked out, so at least one is needed: the last one filled in is
// the final target. The form opens on a year of periods and more years can be added.
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Plus } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useBenefitMutations } from "@/hooks/use-benefits";
import { readTargets, targetWindow } from "@/lib/measure-targets";
import { todayIso } from "@/lib/today";
import {
  periodFor,
  type BenefitPeriod,
  type BenefitView,
  type MeasureFrequency,
  type MeasureView,
} from "@/services/benefits";
import { errorMessage } from "@/services/service-error";
import { useSettings } from "@/services/settings";

const FREQUENCIES: MeasureFrequency[] = ["Monthly", "Quarterly", "Annually"];

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function MeasureDialog({
  benefit,
  measure,
  periods,
  onClose,
}: {
  benefit: BenefitView;
  /** The measure to edit, or null to add one. */
  measure: MeasureView | null;
  periods: BenefitPeriod[];
  onClose: () => void;
}) {
  const id = useId();
  const presets = useSettings().lists.measureUnits;
  const { createMeasure, updateMeasure } = useBenefitMutations();
  const [form, setForm] = useState(() => ({
    name: measure?.name ?? "",
    unit: measure?.unit ?? "",
    baseline: measure ? String(measure.baselineValue) : "",
    baselineDate: measure ? measure.baselineDate : todayIso(),
    frequency: measure?.frequency ?? ("Quarterly" as MeasureFrequency),
    nextDue: measure ? measure.nextDue : (periodFor(periods, todayIso())?.end ?? ""),
    method: measure?.measurementMethod ?? "",
    source: measure?.dataSource ?? "",
    provider: measure?.dataProvider ?? "",
  }));
  const [targets, setTargets] = useState(() =>
    periods.map((period) => {
      const existing = measure?.targetProfile.find((target) => target.periodId === period.id);
      return existing ? String(existing.value) : "";
    }),
  );
  const [shown, setShown] = useState(() =>
    targetWindow(
      periods.length,
      periods.findIndex((period) => period.id === periodFor(periods, todayIso())?.id),
      targets.flatMap((value, index) => (value === "" ? [] : [index])),
    ),
  );
  const [problem, setProblem] = useState("");
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => {
    setProblem("");
    setForm((current) => ({ ...current, [key]: event.target.value }));
  };
  const pending = createMeasure.isPending || updateMeasure.isPending;

  const baseline = form.baseline.trim() === "" ? NaN : Number(form.baseline);
  // Only the periods on screen: a step never starts in an earlier year that isn't shown.
  const read = Number.isFinite(baseline)
    ? readTargets(baseline, targets.slice(shown.start, shown.end))
    : null;

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) return setProblem("Give the measure a name.");
    if (!read) return setProblem("Enter the baseline as a number.");
    if (!read.ok) return setProblem(read.message);
    setProblem("");
    const input = {
      name: form.name,
      unit: form.unit,
      baselineValue: baseline,
      baselineDate: form.baselineDate,
      frequency: form.frequency,
      nextDue: form.nextDue,
      measurementMethod: form.method,
      dataSource: form.source,
      dataProvider: form.provider,
      targets: periods.slice(shown.start, shown.end).flatMap((period, at) => {
        const value = read.values[at];
        return value === null || value === undefined ? [] : [{ periodId: period.id, value }];
      }),
    };
    const done = {
      onSuccess: () => {
        toast.success(measure ? "Measure saved" : "Measure added");
        onClose();
      },
      onError: (error: Error) => setProblem(errorMessage(error)),
    };
    if (measure) updateMeasure.mutate({ measure, input }, done);
    else createMeasure.mutate({ benefit, input }, done);
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <form onSubmit={save} noValidate>
          <DialogHeader>
            <DialogTitle>{measure ? "Edit measure" : "Add a measure"}</DialogTitle>
            <DialogDescription>
              {benefit.reference} · {benefit.title}
            </DialogDescription>
          </DialogHeader>
          {periods.length === 0 ? (
            <p className="my-6 text-sm text-muted-foreground">
              Your organisation has no measurement periods yet, so targets can't be set.
            </p>
          ) : (
            <div className="my-5 space-y-5">
              <Field id={`${id}-name`} label="What will you measure?">
                <Input
                  id={`${id}-name`}
                  value={form.name}
                  onChange={set("name")}
                  placeholder="For example, average days to set up an account"
                  autoFocus
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field id={`${id}-unit`} label="Unit">
                  <Input
                    id={`${id}-unit`}
                    list={`${id}-units`}
                    value={form.unit}
                    onChange={set("unit")}
                    placeholder="For example, days"
                  />
                  <datalist id={`${id}-units`}>
                    {presets.map((preset) => (
                      <option key={preset} value={preset} />
                    ))}
                  </datalist>
                </Field>
                <Field id={`${id}-baseline`} label="Baseline (value now)">
                  <Input
                    id={`${id}-baseline`}
                    type="number"
                    step="any"
                    value={form.baseline}
                    onChange={set("baseline")}
                  />
                </Field>
                <Field id={`${id}-baseline-date`} label="Baseline date">
                  <Input
                    id={`${id}-baseline-date`}
                    type="date"
                    value={form.baselineDate}
                    onChange={set("baselineDate")}
                  />
                </Field>
              </div>
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Targets</legend>
                <p className="text-xs text-muted-foreground">
                  The last one you fill in is the final target, and it holds from then on. Blanks
                  before it step evenly towards it.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {periods.slice(shown.start, shown.end).map((period, at) => {
                    const index = shown.start + at;
                    const step = read?.ok ? read.values[at] : null;
                    return (
                      <Field
                        key={period.id}
                        id={`${id}-target-${index}`}
                        label={
                          read?.ok && read.final === at ? `${period.period} (final)` : period.period
                        }
                      >
                        <Input
                          id={`${id}-target-${index}`}
                          type="number"
                          step="any"
                          value={targets[index]}
                          placeholder={step === null || step === undefined ? "" : String(step)}
                          onChange={(event) => {
                            setProblem("");
                            setTargets((current) =>
                              current.map((value, at) =>
                                at === index ? event.target.value : value,
                              ),
                            );
                          }}
                        />
                      </Field>
                    );
                  })}
                </div>
                {shown.end < periods.length && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setShown((current) => ({
                        ...current,
                        end: Math.min(periods.length, current.end + 4),
                      }))
                    }
                  >
                    <Plus />
                    Add another year
                  </Button>
                )}
              </fieldset>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id={`${id}-frequency`} label="How often">
                  <select
                    id={`${id}-frequency`}
                    value={form.frequency}
                    onChange={set("frequency")}
                    className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    {FREQUENCIES.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </Field>
                <Field id={`${id}-next`} label="Next measurement due">
                  <Input
                    id={`${id}-next`}
                    type="date"
                    value={form.nextDue}
                    onChange={set("nextDue")}
                  />
                </Field>
                <Field id={`${id}-source`} label="Data source">
                  <Input id={`${id}-source`} value={form.source} onChange={set("source")} />
                </Field>
                <Field id={`${id}-provider`} label="Who provides the data">
                  <Input id={`${id}-provider`} value={form.provider} onChange={set("provider")} />
                </Field>
              </div>
              <Field id={`${id}-method`} label="How it's measured">
                <Input id={`${id}-method`} value={form.method} onChange={set("method")} />
              </Field>
            </div>
          )}
          {problem && (
            <p role="alert" className="mb-4 text-sm text-destructive">
              {problem}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || periods.length === 0}>
              {measure ? "Save measure" : "Add measure"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
