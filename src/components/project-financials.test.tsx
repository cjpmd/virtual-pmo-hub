// @vitest-environment jsdom
// The monthly grid: a saved figure stays on screen until the refetch lands, a refused one goes back,
// and typing in a cell replaces its figure.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultSettings } from "@/data/settings-data";
import type { ProjectFinancialData } from "@/services/financials";
import type { ProjectDetail } from "@/services/hierarchy";

const state = vi.hoisted(() => ({ data: null as unknown, saveCell: vi.fn() }));
vi.mock("@/hooks/use-financials", () => ({
  useProjectFinancials: () => ({ data: state.data, isSuccess: true }),
  useLookupOptions: () => ({ data: [] }),
  useFinancialMutations: () => ({
    saveCell: { mutateAsync: state.saveCell },
    updateLine: { mutate: vi.fn() },
    addLine: { mutate: vi.fn() },
    addBaseline: { mutate: vi.fn() },
  }),
}));
vi.mock("@/hooks/use-hierarchy", () => ({ useProjectPermissions: () => ({ canEdit: true }) }));
vi.mock("@/hooks/use-permissions", () => ({ useCan: () => true }));
vi.mock("@/services/settings", async (original) => ({
  ...(await original<object>()),
  useSettings: () => defaultSettings,
}));
vi.mock("@/components/query-state", () => ({
  QueryState: ({
    query,
    children,
  }: {
    query: { data: unknown };
    children: (d: unknown) => unknown;
  }) => children(query.data),
}));
vi.mock("@/components/actuals-import-dialog", () => ({ ActualsImportDialog: () => null }));
vi.mock("recharts", () => {
  const None = () => null;
  return {
    CartesianGrid: None,
    ComposedChart: None,
    Line: None,
    ReferenceLine: None,
    ResponsiveContainer: None,
    Tooltip: None,
    XAxis: None,
    YAxis: None,
  };
});
vi.mock("@tanstack/react-router", () => ({
  useRouter: () => ({ subscribe: () => () => undefined }),
}));
import { ProjectFinancials } from "./project-financials";

const withAmount = (amount: number, updatedAt: string) =>
  ({
    lines: [
      {
        id: "l1",
        name: "Supplier",
        categoryId: "c",
        spendType: "operating",
        archived: false,
        sortOrder: 0,
        updatedAt: "1",
      },
    ],
    values: [
      {
        id: "v1",
        costLineId: "l1",
        periodMonth: "2027-01-01",
        kind: "forecast",
        amount,
        updatedAt,
      },
    ],
    baselines: [],
    imports: [],
    closedMonths: [],
    summary: {
      hasBaseline: true,
      budget: 120000,
      actualToDate: 0,
      actualsThrough: "2026-11-01",
      eac: amount,
      forecastRemaining: amount,
      variance: 0,
      variancePercent: 0,
      budgetPhased: 0,
      phasingGap: 0,
      openMonthOverrun: false,
      overrunMonth: null,
    },
  }) as unknown as ProjectFinancialData;
const project = {
  id: "p1",
  workspaceId: "w1",
  code: "SPU",
  startDate: "2026-12-01",
  finishDate: "2027-02-01",
} as unknown as ProjectDetail;
const cell = () => screen.getByLabelText<HTMLInputElement>(/^Supplier, Jan.* 2027, Forecast$/);

beforeEach(() => {
  vi.useFakeTimers();
  state.data = withAmount(5000, "1");
  state.saveCell.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("monthly grid", () => {
  it("selects the figure on focus, so typing replaces it", () => {
    render(<ProjectFinancials project={project} />);
    cell().focus();
    expect(cell().selectionStart).toBe(0);
    expect(cell().selectionEnd).toBe(cell().value.length);
  });

  it("keeps the typed figure after saving until the server's copy arrives", async () => {
    state.saveCell.mockResolvedValue({ id: "v1", updatedAt: "2" });
    const view = render(<ProjectFinancials project={project} />);
    fireEvent.change(cell(), { target: { value: "27000" } });
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(state.saveCell).toHaveBeenCalledWith(expect.objectContaining({ amount: 27000 }));
    // Saved, but the refetch hasn't landed: never the old 5,000.
    expect(cell().value).toBe("27000");
    state.data = withAmount(27000, "2");
    view.rerender(<ProjectFinancials project={{ ...project }} />);
    expect(cell().value).toBe("27,000");
  });

  it("goes back to the server's figure when the save is refused", async () => {
    state.saveCell.mockRejectedValue(new Error("no"));
    render(<ProjectFinancials project={project} />);
    fireEvent.change(cell(), { target: { value: "27000" } });
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(cell().value).toBe("5,000");
  });
});
