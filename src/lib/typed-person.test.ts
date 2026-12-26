import { expect, it } from "vitest";
import { typedPersonId } from "./typed-person";

const people = [{ id: "p1", name: "Alex Morgan" }];

it("tells a blank owner from a name nobody has", () => {
  expect(typedPersonId(people, " Alex Morgan ")).toBe("p1");
  expect(typedPersonId(people, "  ")).toBeNull();
  expect(typedPersonId(people, "Nobody Real")).toBeUndefined();
});
