import { describe, expect, it } from "vitest";
import { emailTaken, filterDirectory, type DirectoryPerson } from "./people";

const person = (extra: Partial<DirectoryPerson>): DirectoryPerson => ({
  id: "p",
  name: "Someone",
  email: null,
  jobTitle: "",
  teamId: null,
  team: "",
  isBookable: true,
  isActive: true,
  hasLogin: true,
  updatedAt: "2026-12-10T00:00:00Z",
  ...extra,
});

const people = [
  person({ id: "a", name: "Ada Member", email: "ada@example.com", team: "PMO" }),
  person({
    id: "b",
    name: "Bo Contractor",
    email: "bo@supplier.com",
    hasLogin: false,
    jobTitle: "Analyst",
  }),
  person({ id: "c", name: "Cy Leaver", hasLogin: false, isActive: false }),
];

describe("filterDirectory", () => {
  it("shows active people by default and inactive ones only on their own", () => {
    expect(filterDirectory(people, "all", "").map((p) => p.id)).toEqual(["a", "b"]);
    expect(filterDirectory(people, "inactive", "").map((p) => p.id)).toEqual(["c"]);
  });
  it("splits by login", () => {
    expect(filterDirectory(people, "login", "").map((p) => p.id)).toEqual(["a"]);
    expect(filterDirectory(people, "no_login", "").map((p) => p.id)).toEqual(["b"]);
  });
  it("searches name, email, job title and team, ignoring case", () => {
    expect(filterDirectory(people, "all", "SUPPLIER").map((p) => p.id)).toEqual(["b"]);
    expect(filterDirectory(people, "all", "analyst").map((p) => p.id)).toEqual(["b"]);
    expect(filterDirectory(people, "all", "pmo").map((p) => p.id)).toEqual(["a"]);
  });
});

describe("emailTaken", () => {
  it("matches another person's address, trimmed and in any case", () => {
    expect(emailTaken(people, "  ADA@example.com ")).toBe(true);
    expect(emailTaken(people, "new@example.com")).toBe(false);
  });
  it("ignores the person being edited and blank addresses", () => {
    expect(emailTaken(people, "bo@supplier.com", "b")).toBe(false);
    expect(emailTaken(people, "  ")).toBe(false);
  });
});
