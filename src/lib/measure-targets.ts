// A measure's target for each period, from the baseline and the target at the end. Periods left
// blank get an even step, so a measure always has the full profile its progress is worked out from.

/** Rounded to two decimals without trailing noise. */
const tidy = (value: number) => Math.round(value * 100) / 100;

/** An even run from the baseline (exclusive) to the final target, one value per period. */
export function spreadTargets(baseline: number, final: number, periods: number): number[] {
  return Array.from({ length: periods }, (_, index) =>
    index === periods - 1 ? final : tidy(baseline + ((final - baseline) * (index + 1)) / periods),
  );
}

export type TargetsResult = { ok: true; values: number[] } | { ok: false; message: string };

/**
 * What was typed for each period (in order, the last being the final target) as numbers, with
 * blanks filled by the even run. The final target is needed and must differ from the baseline:
 * otherwise there is no change to measure progress against.
 */
export function readTargets(baseline: number, typed: readonly string[]): TargetsResult {
  const numbers = typed.map((text) => (text.trim() === "" ? null : Number(text)));
  if (numbers.some((value) => value !== null && !Number.isFinite(value)))
    return { ok: false, message: "Enter each target as a number." };
  const final = numbers.at(-1);
  if (final === null || final === undefined)
    return { ok: false, message: "Enter the target for the last period." };
  if (final === baseline)
    return { ok: false, message: "The final target must be different from the baseline." };
  const even = spreadTargets(baseline, final, numbers.length);
  return { ok: true, values: numbers.map((value, index) => value ?? even[index]!) };
}
