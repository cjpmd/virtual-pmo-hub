// @vitest-environment jsdom
// The New form and item window: only saved columns take input, numbers outside the allowed range
// are refused rather than replaced, and the keyboard works as in any dialog.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { benefitColumnsFor } from "@/lib/benefit-board-data";
import { riskColumns } from "@/lib/board-data";
import { CreatePanel, ItemPanel } from "./item-panels";

afterEach(cleanup);

const createRisk = () => {
  const onCreate = vi.fn();
  const onCancel = vi.fn();
  render(
    <CreatePanel columns={riskColumns} itemLabel="risk" onCancel={onCancel} onCreate={onCreate} />,
  );
  fireEvent.change(screen.getByLabelText("Risk"), { target: { value: "Supplier slips" } });
  const score = (probability: string, impact: string) => {
    fireEvent.change(screen.getByLabelText("Probability"), { target: { value: probability } });
    fireEvent.change(screen.getByLabelText("Impact"), { target: { value: impact } });
  };
  const submit = () => fireEvent.click(screen.getByRole("button", { name: "Add risk" }));
  return { onCreate, onCancel, score, submit };
};

describe("New risk", () => {
  it("doesn't add a risk without scores, or with scores out of range", () => {
    const { onCreate, score, submit } = createRisk();
    submit();
    expect(onCreate).not.toHaveBeenCalled();
    score("9", "9");
    expect(screen.getAllByRole("alert")[0]?.textContent).toContain("from 1 to 5");
    submit();
    expect(onCreate).not.toHaveBeenCalled();
  });
  it("adds it with the scores entered", () => {
    const { onCreate, score, submit } = createRisk();
    score("4", "5");
    submit();
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Supplier slips", probability: 4, impact: 5 }),
    );
  });
  it("has no input for the calculated score", () => {
    createRisk();
    expect(screen.queryByLabelText("Score")).toBeNull();
  });
  it("starts in the first field and closes with Escape", () => {
    const { onCancel } = createRisk();
    expect(document.activeElement).toBe(screen.getByLabelText("Risk"));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledOnce();
  });
});

describe("New benefit", () => {
  it("offers only saved fields, with confidence at the database's default", () => {
    render(
      <CreatePanel
        columns={benefitColumnsFor([{ label: "Research" }])}
        itemLabel="benefit"
        onCancel={vi.fn()}
        onCreate={vi.fn()}
      />,
    );
    expect(screen.queryByLabelText("Realised to date")).toBeNull();
    expect(screen.queryByLabelText("Reference")).toBeNull();
    expect((screen.getByLabelText("Confidence") as HTMLSelectElement).value).toBe("Medium");
  });
});

describe("Item window", () => {
  it("reports a valid score, not an out-of-range one", () => {
    const edit = vi.fn();
    render(
      <ItemPanel
        item={{ id: "r1", title: "Supplier slips", probability: 4, impact: 5 }}
        columns={riskColumns}
        tab="details"
        setTab={vi.fn()}
        close={vi.fn()}
        manage
        edit={edit}
        closed={false}
        onToggleClosed={vi.fn()}
      />,
    );
    const probability = screen.getByLabelText("Probability");
    fireEvent.change(probability, { target: { value: "8" } });
    expect(edit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("Not saved");
    fireEvent.change(probability, { target: { value: "2" } });
    expect(edit).toHaveBeenCalledWith("probability", 2);
  });
});
