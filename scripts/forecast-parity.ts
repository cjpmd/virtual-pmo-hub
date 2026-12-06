/**
 * Forecast parity fixture (3.3): the database's forecast engine (private.forecast_engine,
 * docs/sql/3-3-sprint-forecast.sql) against the specification, services/forecast.ts.
 *
 *   npx tsx scripts/forecast-parity.ts        rewrite supabase/tests/forecast-cases.json
 *   supabase/tests/local/run.sh migrate && supabase/tests/local/run.sh forecast
 *
 * The cases are the forecast.test.ts worked example ("Forecast Demo") under every basis and its
 * what-if overrides, plus a few hundred seeded random projects: short and long histories, ahead
 * and behind the plan, scope shrinking and growing, a recovery-plan velocity or none, and
 * velocity / scope-growth overrides. Each case stores the input and the full ForecastResult the
 * TypeScript engine gives; the SQL test runs the same input through the database and fails on
 * any field that differs. forecast-parity.test.ts fails if this file is out of date with
 * forecast.ts.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  getProjectForecast,
  type ForecastInput,
  type ForecastOverrides,
  type ForecastResult,
  type VelocityBasis,
} from "../src/services/forecast";

export const CASES_PATH = fileURLToPath(
  new URL("../supabase/tests/forecast-cases.json", import.meta.url),
);

/** Dates at UTC midnight, so adding whole days never crosses a clock change. */
const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : null);

export interface JsonInput {
  baselineStart: string;
  periodLengthDays: number;
  baselinePeriods: number;
  baselineScope: number;
  completed: number[];
  scopeHistory: number[];
  planVelocity?: number;
  ragToleranceDays: number;
}
export interface ParityCase {
  id: string;
  input: JsonInput;
  basis: VelocityBasis;
  velocity?: number;
  scopeGrowth?: number;
  expected: Record<string, unknown>;
}

/** A ForecastResult as the database returns it: dates as YYYY-MM-DD, nulls kept. */
export function serialise(result: ForecastResult) {
  return {
    ...result,
    recoveryDate: iso(result.recoveryDate),
    forecastFinishDate: iso(result.forecastFinishDate),
    baselineEndDate: iso(result.baselineEndDate),
    range: {
      worst: iso(result.range.worst),
      likely: iso(result.range.likely),
      best: iso(result.range.best),
    },
  };
}

function toInput(input: JsonInput): ForecastInput {
  return { ...input, baselineStart: utc(input.baselineStart) };
}

function makeCase(
  id: string,
  input: JsonInput,
  basis: VelocityBasis,
  overrides: ForecastOverrides = {},
): ParityCase {
  return {
    id,
    input,
    basis,
    ...(overrides.velocity !== undefined && { velocity: overrides.velocity }),
    ...(overrides.scopeGrowth !== undefined && { scopeGrowth: overrides.scopeGrowth }),
    expected: serialise(getProjectForecast(toInput(input), basis, overrides)),
  };
}

/** Deterministic pseudo-random numbers (LCG), so the file is stable. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildCases(): ParityCase[] {
  const demo: JsonInput = {
    baselineStart: "2026-01-05",
    periodLengthDays: 14,
    baselinePeriods: 12,
    baselineScope: 480,
    completed: [22, 24, 26, 30, 38, 46],
    scopeHistory: [485, 490, 495, 500, 505, 510],
    ragToleranceDays: 14,
  };
  const bases: VelocityBasis[] = ["last", "rolling3", "best", "worst", "plan"];
  const cases: ParityCase[] = [
    ...bases.map((basis) => makeCase(`demo-${basis}`, demo, basis)),
    makeCase("demo-v60", demo, "last", { velocity: 60 }),
    makeCase("demo-v5", demo, "last", { velocity: 5 }),
    makeCase("demo-growth-20", demo, "rolling3", { scopeGrowth: 20 }),
    makeCase("demo-shrinking", demo, "rolling3", { scopeGrowth: -10 }),
    makeCase("demo-short", { ...demo, completed: [22, 24], scopeHistory: [485, 490] }, "rolling3"),
    makeCase("demo-empty", { ...demo, completed: [], scopeHistory: [] }, "rolling3"),
    makeCase("demo-plan", { ...demo, planVelocity: 55 }, "plan"),
  ];
  const r = rng(20261206);
  const pick = <T>(list: T[]) => list[Math.floor(r() * list.length)]!;
  for (let i = 0; i < 300; i++) {
    const n = Math.floor(r() * 14);
    const periods = Math.max(1, n + Math.floor(r() * 12) - 3);
    const base = 5 + Math.floor(r() * 40);
    const trend = (r() - 0.4) * 4;
    const completed = Array.from({ length: n }, (_, k) =>
      Math.max(0, Math.round(base + trend * k + (r() - 0.5) * 10)),
    );
    const growth = Math.floor(r() * 12) - 3;
    const baselineScope = Math.round(base * periods * (0.6 + r() * 0.9));
    let scope = baselineScope;
    const scopeHistory = completed.map(() => {
      scope = Math.max(0, scope + growth + Math.floor((r() - 0.5) * 6));
      return scope;
    });
    const input: JsonInput = {
      baselineStart: pick(["2026-01-05", "2026-03-23", "2026-10-19", "2025-12-29"]),
      periodLengthDays: pick([7, 10, 14, 21]),
      baselinePeriods: periods,
      baselineScope,
      completed,
      scopeHistory,
      ragToleranceDays: pick([0, 5, 10, 14]),
      ...(r() > 0.6 && { planVelocity: Math.round((base + r() * 20) * 10) / 10 }),
    };
    const overrides: ForecastOverrides =
      r() > 0.7
        ? {
            ...(r() > 0.5 && { velocity: Math.round(r() * 60) }),
            ...(r() > 0.5 && { scopeGrowth: Math.round(r() * 30) - 10 }),
          }
        : {};
    cases.push(makeCase(`random-${i}`, input, pick(bases), overrides));
  }
  return cases;
}

/** One case per line, so a change to the engine shows as a readable diff. */
export const casesText = () =>
  `[\n${buildCases()
    .map((c) => JSON.stringify(c))
    .join(",\n")}\n]\n`;

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(CASES_PATH, casesText());
  console.log(`wrote ${buildCases().length} cases to ${CASES_PATH}`);
}
