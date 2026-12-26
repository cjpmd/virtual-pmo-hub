// A measure's target for each period, from the baseline to the last target entered. A blank before
// that gets an even step from the target before it; a blank after it stays blank, and the last
// target holds from then on (as v_benefit_period_values works it out).

/** Rounded to two decimals without trailing noise. */
const tidy = (value: number) => Math.round(value * 100) / 100;

/** An even run from the baseline (exclusive) to the final target, one value per period. */
export function spreadTargets(baseline: number, final: number, periods: number): number[] {
  return Array.from({ length: periods }, (_, index) =>
    index === periods - 1 ? final : tidy(baseline + ((final - baseline) * (index + 1)) / periods),
  );
}

export type TargetsResult =
  { ok: true; values: (number | null)[]; final: number } | { ok: false; message: string };

/**
 * What was typed for each period, in order. `final` is the index of the last one filled in: the
 * target progress is measured against, so it is needed and must differ from the baseline.
 */
export function readTargets(baseline: number, typed: readonly string[]): TargetsResult {
  const numbers = typed.map((text) => (text.trim() === "" ? null : Number(text)));
  if (numbers.some((value) => value !== null && !Number.isFinite(value)))
    return { ok: false, message: "Enter each target as a number." };
  const final = numbers.reduce<number>((last, value, index) => (value === null ? last : index), -1);
  if (final < 0) return { ok: false, message: "Enter at least one target." };
  if (numbers[final] === baseline)
    return { ok: false, message: "The final target must be different from the baseline." };
  const values: (number | null)[] = [...numbers];
  let from = -1;
  for (let index = 0; index <= final; index++) {
    const value = numbers[index];
    if (value === null || value === undefined) continue;
    const start = from < 0 ? baseline : numbers[from]!;
    spreadTargets(start, value, index - from).forEach((step, at) => (values[from + 1 + at] = step));
    from = index;
  }
  return { ok: true, values, final };
}

/** Periods in the form: whole years of four, from the first target (or this year) onwards. */
export function targetWindow(count: number, currentIndex: number, targetIndexes: number[]) {
  const year = (index: number) => Math.floor(index / 4) * 4;
  const current = year(Math.max(0, currentIndex));
  const first = targetIndexes.length ? Math.min(...targetIndexes) : current;
  const last = targetIndexes.length ? Math.max(...targetIndexes) : current;
  return { start: year(first), end: Math.min(count, year(last) + 4) };
}
