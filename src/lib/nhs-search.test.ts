import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseCsv } from "./csv";
import {
  looksLikeNhsEmail,
  matchedAlias,
  nhsFilters,
  nhsPlaceLine,
  nhsStarterTeams,
  searchNhs,
  type NhsKind,
  type NhsNation,
  type NhsPlace,
} from "./nhs-search";

// The reviewed list, in the shape nhs_directory_list() returns it.
const kinds: Record<string, NhsKind> = {
  "NHS trust": "trust",
  "NHS foundation trust": "foundation_trust",
  "Ambulance trust": "ambulance_trust",
  "Integrated care board": "icb",
  "National body": "national_body",
  "Health board": "health_board",
};
const places: NhsPlace[] = parseCsv(
  readFileSync(join(__dirname, "../../docs/nhs-directory.csv"), "utf8"),
)
  .slice(1)
  .filter((row) => row.length > 7)
  .map(([key, , name, nation, kind, area, , aka]) => ({
    key: key!,
    name: name!,
    nation: nation!.toLowerCase().replace(" ", "_") as NhsNation,
    kind: kinds[kind!] ?? "hsc_trust",
    area: area || null,
    alsoKnownAs: aka ? aka.split(";").map((item) => item.trim()) : [],
  }));
const first = (query: string, filter = 0) => searchNhs(places, query, filter)[0]?.name;

describe("searchNhs (GL-35)", () => {
  it("reads the whole directory", () => expect(places).toHaveLength(284));

  it.each([
    ["addenbrooke's", "Cambridge University Hospitals NHS Foundation Trust"],
    ["Addenbrookes", "Cambridge University Hospitals NHS Foundation Trust"],
    ["uhb", "University Hospitals Birmingham NHS Foundation Trust"],
    ["southmead", "Bristol"],
    ["tavistock", "North London NHS Foundation Trust"],
    ["tayside", "NHS Tayside"],
    ["blmk", "Central East"],
    ["leeds teach", "Leeds Teaching Hospitals NHS Trust"],
    ["  LEEDS   teach ", "Leeds Teaching Hospitals NHS Trust"],
    ["swansea", "Swansea Bay"],
  ])("finds %s", (query, name) => expect(first(query)).toContain(name));

  it("matches the start of words only, and every word typed", () => {
    expect(searchNhs(places, "zzz")).toEqual([]);
    expect(searchNhs(places, "eeds")).toEqual([]);
    expect(searchNhs(places, "leeds zzz")).toEqual([]);
  });

  it("shows nothing until there is a search or a filter", () => {
    expect(searchNhs(places, "  ")).toEqual([]);
    expect(searchNhs(places, "'")).toEqual([]);
    expect(searchNhs(places, "", 3).every((place) => place.nation === "scotland")).toBe(true);
  });

  it("puts every organisation under a filter", () => {
    const covered = places.filter((place) => nhsFilters.slice(1).some((f) => f.test(place)));
    expect(covered).toHaveLength(places.length);
  });

  it("finds every organisation by its own name", () => {
    const lost = places.filter((place) => !searchNhs(places, place.name).includes(place));
    expect(lost).toEqual([]);
  });

  it("says which other name matched, only when the official name doesn't show it", () => {
    const cambridge = places.find((place) => place.name.startsWith("Cambridge University"))!;
    expect(matchedAlias(cambridge, "addenbrookes")).toMatch(/Addenbrooke/);
    expect(matchedAlias(cambridge, "cambridge")).toBeNull();
    expect(matchedAlias(cambridge, "")).toBeNull();
  });
});

describe("NHS sign-up helpers (GL-35)", () => {
  it("describes a place", () => {
    const place = { key: "X", name: "X", alsoKnownAs: [] };
    expect(nhsPlaceLine({ ...place, nation: "england", kind: "trust", area: "Leeds" })).toBe(
      "NHS trust · near Leeds",
    );
    expect(nhsPlaceLine({ ...place, nation: "scotland", kind: "health_board", area: null })).toBe(
      "Health board · Scotland",
    );
  });

  it("suggests teams that fit the kind of organisation", () => {
    expect(nhsStarterTeams("icb")).toContain("Strategic commissioning");
    expect(nhsStarterTeams("health_board")).toContain("Health and social care partnership");
    expect(nhsStarterTeams("foundation_trust")).toContain("Surgery");
  });

  it("recognises NHS addresses without being fooled by look-alikes", () => {
    for (const email of ["a@nhs.net", "a@leedsth.nhs.uk", "a@NHS.scot", "a@belfast.hscni.net"])
      expect(looksLikeNhsEmail(email)).toBe(true);
    for (const email of ["a@gmail.com", "a@notnhs.net", "a@nhs.net.example.com", ""])
      expect(looksLikeNhsEmail(email)).toBe(false);
  });
});
