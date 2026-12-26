// GL-35: searching the NHS directory in the browser on organisation setup. The whole list (about
// 280 rows) is loaded once, so results follow every keystroke. Matches names, former names,
// hospitals, towns and initials ("UHB", "Addenbrooke's", "Tayside").

export type NhsNation = "england" | "scotland" | "wales" | "northern_ireland";
export type NhsKind =
  | "trust"
  | "foundation_trust"
  | "ambulance_trust"
  | "icb"
  | "health_board"
  | "hsc_trust"
  | "national_body";

export interface NhsPlace {
  key: string;
  name: string;
  nation: NhsNation;
  kind: NhsKind;
  /** The town or city, for telling similar names apart. */
  area: string | null;
  alsoKnownAs: string[];
}

export const NHS_RESULTS_SHOWN = 8;

export const nhsFilters: Array<{ label: string; test: (place: NhsPlace) => boolean }> = [
  { label: "All", test: () => true },
  { label: "Trusts", test: (p) => p.nation === "england" && p.kind.endsWith("trust") },
  { label: "ICBs", test: (p) => p.kind === "icb" },
  { label: "Scotland", test: (p) => p.nation === "scotland" },
  { label: "Wales", test: (p) => p.nation === "wales" },
  { label: "Northern Ireland", test: (p) => p.nation === "northern_ireland" },
  { label: "National bodies", test: (p) => p.kind === "national_body" },
];

const kindLabels: Record<NhsKind, string> = {
  trust: "NHS trust",
  foundation_trust: "NHS foundation trust",
  ambulance_trust: "Ambulance trust",
  icb: "Integrated care board",
  health_board: "Health board",
  hsc_trust: "Health and social care trust",
  national_body: "National body",
};
const nationLabels: Record<NhsNation, string> = {
  england: "England",
  scotland: "Scotland",
  wales: "Wales",
  northern_ireland: "Northern Ireland",
};

/** "NHS trust · near Leeds", "Health board · Scotland". */
export const nhsPlaceLine = (place: NhsPlace) =>
  [
    kindLabels[place.kind],
    place.area && `near ${place.area}`,
    place.nation !== "england" && nationLabels[place.nation],
  ]
    .filter(Boolean)
    .join(" · ");

const normalise = (text: string) =>
  text
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const NOT_IN_INITIALS = new Set("nhs foundation trust and of the board on".split(" "));
const initialsOf = (name: string) =>
  name
    .split(" ")
    .filter((word) => word && !NOT_IN_INITIALS.has(word))
    .map((word) => word[0])
    .join("");

const startsAWord = (text: string, words: string[]) =>
  words.every((word) => ` ${text}`.includes(` ${word}`));

/** Matching organisations, best first. Nothing until there is a search or a filter. */
export function searchNhs<T extends NhsPlace>(places: T[], query: string, filter = 0): T[] {
  const words = normalise(query).split(" ").filter(Boolean);
  if (!words.length && !filter) return [];
  const joined = words.join("");
  const matches: Array<{ place: T; score: number }> = [];
  for (const place of places) {
    if (!nhsFilters[filter]?.test(place)) continue;
    const name = normalise(place.name);
    const aliases = normalise(place.alsoKnownAs.join(" "));
    const initials = initialsOf(name);
    const all = [
      name,
      aliases,
      normalise(place.area ?? ""),
      normalise(nationLabels[place.nation]),
      normalise(place.key),
      initials,
      place.kind === "icb" ? "icb" : "",
    ].join(" ");
    if (!startsAWord(all, words)) continue;
    let score = 0;
    if (words.length) {
      if (initials === joined) score += 6;
      if (aliases.split(" ").includes(joined)) score += 5;
      if (name.startsWith(words.join(" "))) score += 4;
      if (startsAWord(name, words)) score += 3;
    }
    matches.push({ place, score });
  }
  return matches
    .sort((a, b) => b.score - a.score || a.place.name.localeCompare(b.place.name))
    .map((match) => match.place);
}

/** The former or local name a search matched, when the official name doesn't show why. */
export function matchedAlias(place: NhsPlace, query: string): string | null {
  const words = normalise(query).split(" ").filter(Boolean);
  if (!words.length || startsAWord(normalise(place.name), words)) return null;
  return place.alsoKnownAs.find((alias) => startsAWord(normalise(alias), words)) ?? null;
}

/** Suggested first directorates or teams for a new NHS organisation. */
export function nhsStarterTeams(kind: NhsKind): string[] {
  if (kind === "icb")
    return [
      "Programme office",
      "Strategic commissioning",
      "Primary care",
      "Digital and data",
      "Finance",
      "Transformation",
    ];
  if (kind === "national_body")
    return ["Corporate PMO", "Digital and data", "Finance", "Operations", "Transformation"];
  return [
    "Corporate PMO",
    "Transformation and improvement",
    "Digital and IT",
    "Estates and facilities",
    "Finance",
    "Workforce",
    "Medicine",
    "Surgery",
    "Women and children",
    kind === "health_board" ? "Health and social care partnership" : "Community services",
  ];
}

/** Only picks "NHS" to start with on the sector question; the database decides what the address allows. */
export const looksLikeNhsEmail = (email: string) =>
  /[@.](nhs\.net|nhs\.uk|nhs\.scot|hscni\.net)$/i.test(email.trim());
