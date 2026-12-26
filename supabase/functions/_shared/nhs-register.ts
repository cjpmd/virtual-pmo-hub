// GL-36: the only place ORMO talks to the NHS register (the Organisation Data Service). It uses the
// open ORD API, which NHS England expects to retire in September 2027. Its replacement, the Organisation
// Data Terminology FHIR R4 API, needs onboarding and an API key: move this module to it before then.
// Plain TypeScript, unit-tested with a stubbed fetch.

const ORD_URL = "https://directory.spineservices.nhs.uk/ORD/2-0-0/organisations";
// The kinds of organisation in our directory: trusts, integrated care boards, Welsh and Scottish
// health boards, Northern Irish trusts and special health authorities.
const ROLES = ["RO197", "RO261", "RO142", "RO190", "RO154", "RO189"];
/** The register asks for fewer than 5 requests a second. */
const PACE_MS = 250;
const MAX_DETAILS = 300;
const PAGE = 1000;

export interface DirectoryEntry {
  key: string;
  ods_code: string;
  name: string;
  status: string;
}

export interface RegisterChange {
  kind: "new" | "renamed" | "merged" | "closed";
  ods_code: string;
  /** Our key for it, when it is in the directory. */
  key: string | null;
  our_name: string | null;
  register_name: string;
  /** For a merger: the code of the organisation that takes over, and when. */
  successor_code?: string;
  successor_name?: string | null;
  from?: string | null;
}

interface Listed {
  Name?: string;
  OrgId?: string;
  Status?: string;
}
interface Detail {
  Organisation?: {
    Name?: string;
    Status?: string;
    Succs?: {
      Succ?: Array<{
        Type?: string;
        Date?: Array<{ Type?: string; Start?: string }>;
        Target?: { OrgId?: { extension?: string } };
      }>;
    };
  };
}

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** The register writes in capitals and words some names its own way: "LOCAL HEALTH BOARD", "TAYSIDE". */
export function comparableName(name: string) {
  return name
    .toUpperCase()
    .replace(/['’.]/g, "")
    .replace(/&/g, " AND ")
    .replace(/[^A-Z0-9]+/g, " ")
    .replace(/\bLOCAL HEALTH BOARD\b/g, "HEALTH BOARD")
    .trim()
    .replace(/^NHS /, "");
}

/** What the register has changed since a date, for the organisations we list or might need to add. */
export async function registerChanges(
  directory: DirectoryEntry[],
  since: string,
  fetcher: Fetch = fetch,
  sleep: (ms: number) => Promise<unknown> = (ms) => new Promise((done) => setTimeout(done, ms)),
): Promise<RegisterChange[]> {
  let first = true;
  const get = async <T>(url: string): Promise<T> => {
    if (!first) await sleep(PACE_MS);
    first = false;
    const response = await fetcher(url, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`The NHS register answered ${response.status}`);
    return (await response.json()) as T;
  };

  const changed = new Map<string, Listed>();
  for (const role of ROLES) {
    const page = await get<{ Organisations?: Listed[] }>(
      `${ORD_URL}?PrimaryRoleId=${role}&LastChangeDate=${encodeURIComponent(since)}&Limit=${PAGE}`,
    );
    if (!Array.isArray(page.Organisations)) throw new Error("The NHS register sent something unexpected");
    if (page.Organisations.length >= PAGE) throw new Error(`Too many changes to read for ${role}`);
    for (const item of page.Organisations) if (item.OrgId) changed.set(item.OrgId, item);
  }
  if (changed.size > MAX_DETAILS)
    throw new Error(`${changed.size} organisations changed at once: check the register by hand`);

  const byCode = new Map(directory.map((entry) => [entry.ods_code, entry]));
  const changes: RegisterChange[] = [];
  for (const [code, item] of changed) {
    const ours = byCode.get(code);
    // Already closed in our list: nothing more to learn about it.
    if (ours?.status === "closed") continue;
    // The register keeps a merged trust "Active"; only its own record says who took over.
    const detail = await get<Detail>(`${ORD_URL}/${encodeURIComponent(code)}`);
    const org = detail.Organisation;
    const name = org?.Name ?? item.Name ?? code;
    const active = (org?.Status ?? item.Status ?? "").toLowerCase() === "active";
    const successor = org?.Succs?.Succ?.find((entry) => entry.Type === "Successor");
    const base = { ods_code: code, key: ours?.key ?? null, our_name: ours?.name ?? null, register_name: name };
    if (!ours) {
      // An old organisation we rightly don't list can still change.
      if (active && !successor) changes.push({ kind: "new", ...base });
    } else if (successor) {
      const target = successor.Target?.OrgId?.extension ?? "";
      changes.push({
        kind: "merged",
        ...base,
        successor_code: target,
        successor_name: byCode.get(target)?.name ?? null,
        from: successor.Date?.find((date) => date.Start)?.Start ?? null,
      });
    } else if (!active) changes.push({ kind: "closed", ...base });
    else if (comparableName(name) !== comparableName(ours.name)) changes.push({ kind: "renamed", ...base });
  }
  const order = ["merged", "closed", "renamed", "new"];
  return changes.sort(
    (a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.register_name.localeCompare(b.register_name),
  );
}
