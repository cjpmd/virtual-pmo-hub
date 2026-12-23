import { describe, expect, it } from "vitest";
import { editableField } from "@/components/board/board-helpers";
import { requestColumns, requestInputFromBoard } from "./request-board-data";

const people = [{ id: "p1", name: "Freya Walsh" }] as never;

describe("requestInputFromBoard", () => {
  it("keeps every value the New request form offers", () => {
    expect(
      requestInputFromBoard(
        {
          title: "Campus Wi-Fi",
          status: "New",
          people: ["Freya Walsh"],
          sponsor: ["Freya Walsh"],
          number: 50000,
          alignment: 80,
          priority: "High",
          tags: ["Teaching", "Estate"],
        },
        people,
      ),
    ).toEqual({
      title: "Campus Wi-Fi",
      status: "New",
      requesterId: "p1",
      sponsorId: "p1",
      wholeLifeCost: 50000,
      alignment: 80,
      priority: "High",
      themes: ["Teaching", "Estate"],
    });
  });
  it("offers no input for the calculated columns", () => {
    const offered = requestColumns.filter(editableField).map((column) => column.key);
    expect(offered).toEqual([
      "title",
      "status",
      "people",
      "sponsor",
      "number",
      "alignment",
      "priority",
      "tags",
    ]);
  });
  it("clears a cost or an alignment, and refuses an unknown person", () => {
    expect(requestInputFromBoard({ number: null, alignment: null } as never, people)).toEqual({
      wholeLifeCost: null,
      alignment: null,
    });
    expect(requestInputFromBoard({ people: ["Nobody"] }, people)).toBeUndefined();
  });
});
