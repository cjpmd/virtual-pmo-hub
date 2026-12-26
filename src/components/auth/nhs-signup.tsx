// GL-35: finding your NHS organisation on organisation setup. Someone picks it from the directory,
// then asks to join a directorate or team, or sets the organisation up as its first person. The
// database decides who may do either (GL-34); an admin approves every request.
import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, LoaderCircle, Search } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { FormError } from "@/components/auth/auth-fields";
import { SignOutButton } from "@/components/auth/auth-gate";
import { ChooseTeam, PendingRequest, type JoinSource } from "@/components/auth/join-organisation";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  matchedAlias,
  NHS_RESULTS_SHOWN,
  nhsFilters,
  nhsPlaceLine,
  nhsStarterTeams,
  searchNhs,
} from "@/lib/nhs-search";
import { newTeamNameProblem } from "@/lib/team-name";
import { cn } from "@/lib/utils";
import { setLastOrganisation } from "@/services/auth";
import {
  createNhsOrganisation,
  isNhsListStale,
  listNhsDirectory,
  listNhsWorkspaces,
  requestToJoinNhs,
  type NhsOrganisation,
  type NhsRequest,
} from "@/services/nhs-directory";
import { qk } from "@/services/query-keys";

export function NhsSignup({
  userId,
  email,
  requests,
  onCreated,
  onNotListed,
  onBack,
  onCheckAccess,
}: {
  userId: string;
  email: string;
  requests: NhsRequest[];
  onCreated: (name: string) => void;
  onNotListed: () => void;
  onBack: () => void;
  onCheckAccess: () => void;
}) {
  const queryClient = useQueryClient();
  const listKey = qk.nhsDirectory(userId);
  const directory = useQuery({
    // Read again when a request is sent, withdrawn or decided: each row carries its own state.
    queryKey: [...listKey, "list", requests.map((request) => request.id)],
    queryFn: listNhsDirectory,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
  // Someone coming back with a request waiting sees that first; null is the search.
  const [chosenKey, setChosenKey] = useState<string | null>(requests[0]?.nhsKey ?? null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(0);
  // Two people from the same organisation at once: the second is offered the join screen instead.
  const [beatenTo, setBeatenTo] = useState<string | null>(null);

  if (directory.isPending)
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" />
        Loading the NHS list…
      </p>
    );
  if (directory.isError)
    return (
      <div className="space-y-4">
        <FormError error={directory.error} />
        <div className="flex gap-2">
          <Button onClick={() => void directory.refetch()}>Try again</Button>
          <Button variant="ghost" onClick={onNotListed}>
            Set up without the list
          </Button>
        </div>
      </div>
    );

  const org = directory.data.find((item) => item.key === chosenKey);
  const toSearch = () => setChosenKey(null);
  if (!org)
    return (
      <FindOrganisation
        organisations={directory.data}
        query={query}
        onQuery={setQuery}
        filter={filter}
        onFilter={setFilter}
        onChoose={(key) => {
          setBeatenTo(null);
          setChosenKey(key);
        }}
        onNotListed={onNotListed}
        onBack={onBack}
      />
    );

  const request = requests.find((item) => item.nhsKey === org.key);
  const source: JoinSource = {
    name: org.name,
    requestStatus: request ? "pending" : org.requestStatus,
    why: "Your NHS email address lets you ask to join.",
    teamWord: "directorate or team",
    queryKey: [...listKey, org.key],
    listKey,
    listWorkspaces: () => listNhsWorkspaces(org.key),
    send: async (message, team) => {
      try {
        return await requestToJoinNhs(org.key, message, team);
      } catch (error) {
        if (isNhsListStale(error)) await queryClient.invalidateQueries({ queryKey: listKey });
        throw error;
      }
    },
    pending: async () => request ?? null,
    otherLabel: `Not part of ${org.name}? Choose a different organisation`,
    pendingOtherLabel: "Choose a different organisation",
  };

  if (request)
    return <PendingRequest source={source} onCheckAccess={onCheckAccess} onSeparate={toSearch} />;
  if (org.onOrmo === null) return <NeedsNhsEmail org={org} email={email} onBack={toSearch} />;
  if (org.isMember)
    return (
      <Outcome title={`You're already in ${org.name}`} onBack={toSearch}>
        <Button asChild>
          <Link to="/portfolio">Go to your organisation</Link>
        </Button>
      </Outcome>
    );
  if (org.onOrmo && !org.takesRequests)
    return (
      <Outcome title={`${org.name} is already on ORMO PMO`} onBack={toSearch}>
        <p className="text-sm text-muted-foreground">
          It isn't taking requests to join. Ask a colleague who uses ORMO to invite you.
        </p>
      </Outcome>
    );
  if (org.onOrmo)
    return (
      <div className="space-y-4">
        {beatenTo === org.key && (
          <p
            role="status"
            className="rounded-md border border-health-warn/40 bg-health-warn/10 p-3 text-sm"
          >
            A colleague has just set up {org.name}, so you can join them instead.
          </p>
        )}
        <ChooseTeam key={org.key} source={source} onSeparate={toSearch} />
      </div>
    );
  return (
    <FirstFromOrganisation
      key={org.key}
      userId={userId}
      org={org}
      onBack={toSearch}
      onCreated={() => onCreated(org.name)}
      onBeaten={() => {
        setBeatenTo(org.key);
        return queryClient.invalidateQueries({ queryKey: listKey });
      }}
    />
  );
}

function FindOrganisation({
  organisations,
  query,
  onQuery,
  filter,
  onFilter,
  onChoose,
  onNotListed,
  onBack,
}: {
  organisations: NhsOrganisation[];
  query: string;
  onQuery: (value: string) => void;
  filter: number;
  onFilter: (value: number) => void;
  onChoose: (key: string) => void;
  onNotListed: () => void;
  onBack: () => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState(-1);
  const matches = searchNhs(organisations, query, filter);
  const shown = matches.slice(0, NHS_RESULTS_SHOWN);
  const more = matches.length - shown.length;
  const searching = !!query.trim() || filter > 0;
  const optionId = (index: number) => `${id}-option-${index}`;

  useEffect(() => input.current?.focus(), []);

  const summary = !searching
    ? ""
    : matches.length === 0
      ? "No matches."
      : `${matches.length} ${matches.length === 1 ? "match" : "matches"}${more > 0 ? `, showing ${shown.length}` : ""}.`;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Where in the NHS do you work?</h1>
        <p id={`${id}-help`} className="mt-1 text-sm text-muted-foreground">
          Search by name, hospital, town or initials.
        </p>
      </div>
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          ref={input}
          role="combobox"
          aria-label="Search NHS organisations"
          aria-describedby={`${id}-help`}
          aria-expanded={shown.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={
            active >= 0 && active < shown.length ? optionId(active) : undefined
          }
          autoComplete="off"
          spellCheck={false}
          className="h-12 pl-11 text-base"
          placeholder="Try Addenbrooke's, UHB or Tayside"
          value={query}
          onChange={(event) => {
            onQuery(event.target.value);
            setActive(-1);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" && shown.length) {
              event.preventDefault();
              setActive((index) => (index + 1) % shown.length);
            } else if (event.key === "ArrowUp" && shown.length) {
              event.preventDefault();
              setActive((index) => (index <= 0 ? shown.length : index) - 1);
            } else if (event.key === "Enter") {
              // With one match left, Enter takes it.
              const pick = shown[active] ?? (shown.length === 1 ? shown[0] : undefined);
              event.preventDefault();
              if (pick) onChoose(pick.key);
            } else if (event.key === "Escape") {
              event.preventDefault();
              if (active >= 0) setActive(-1);
              else onQuery("");
            }
          }}
        />
      </div>
      <div role="group" aria-label="Narrow the list" className="flex flex-wrap gap-2">
        {nhsFilters.map((item, index) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={filter === index}
            onClick={() => {
              onFilter(index);
              setActive(-1);
            }}
            className={cn(
              "rounded-full border px-3 py-1 text-sm hover:bg-muted/50",
              filter === index && "border-primary bg-primary/10",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      <p role="status" className="sr-only">
        {summary}
      </p>
      <ul
        id={`${id}-list`}
        role="listbox"
        aria-label="NHS organisations"
        className={cn("divide-y rounded-lg border", !shown.length && "hidden")}
      >
        {shown.map((org, index) => {
          const alias = matchedAlias(org, query);
          return (
            // Chosen from the search box with the arrow keys and Enter, so options aren't tab stops.
            <li
              key={org.key}
              id={optionId(index)}
              role="option"
              aria-selected={index === active}
              onClick={() => onChoose(org.key)}
              onMouseMove={() => setActive(index)}
              className={cn(
                "flex cursor-pointer items-center justify-between gap-3 p-3",
                index === active && "bg-muted",
              )}
            >
              <span className="min-w-0">
                <span className="block text-sm font-medium">{org.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {nhsPlaceLine(org)}
                  {alias && ` · also ${alias}`}
                </span>
              </span>
              {org.onOrmo !== null && (
                <span
                  className={cn(
                    "shrink-0 rounded-full border px-2 py-0.5 text-xs",
                    org.onOrmo
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "text-muted-foreground",
                  )}
                >
                  {org.onOrmo ? "On ORMO" : "Be the first"}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {more > 0 && (
        <p className="text-xs text-muted-foreground">{more} more. Keep typing to narrow it down.</p>
      )}
      {searching && !matches.length && (
        <p className="text-sm text-muted-foreground">
          No match. Try the town, a hospital name or the initials
          {filter > 0 ? ", or choose All." : "."}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft />
          Back
        </Button>
        <Button variant="link" className="px-0" onClick={onNotListed}>
          My organisation isn't listed
        </Button>
      </div>
    </div>
  );
}

function FirstFromOrganisation({
  userId,
  org,
  onBack,
  onCreated,
  onBeaten,
}: {
  userId: string;
  org: NhsOrganisation;
  onBack: () => void;
  onCreated: () => void;
  onBeaten: () => Promise<unknown>;
}) {
  const [team, setTeam] = useState<string | null>(null);
  const [other, setOther] = useState(false);
  const [otherName, setOtherName] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [touched, setTouched] = useState(false);
  const name = other ? otherName.trim() : team;
  const teamProblem = other
    ? newTeamNameProblem(otherName, [])
    : team
      ? null
      : "Choose where you're starting.";
  const create = useMutation({
    meta: { silent: true },
    mutationFn: async (firstTeam: string) => {
      const id = await createNhsOrganisation(org.key, firstTeam);
      // Best effort: the organisation exists, and the app falls back to the first membership.
      if (id) await setLastOrganisation(userId, id).catch(() => undefined);
    },
    onSuccess: onCreated,
    onError: (error) => (isNhsListStale(error) ? onBeaten() : undefined),
  });
  const chip = (selected: boolean) =>
    cn(
      "rounded-full border px-3 py-1.5 text-sm hover:bg-muted/50",
      selected && "border-primary bg-primary/10",
    );
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        setTouched(true);
        if (name && !teamProblem && accepted) create.mutate(name);
      }}
    >
      <div>
        <h1 className="text-2xl font-semibold">You're the first from your organisation</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Set it up once and colleagues can find it and ask to join. You'll be its admin.
        </p>
      </div>
      <div className="rounded-lg border bg-muted/40 p-4">
        <p className="font-semibold">{org.name}</p>
        <p className="text-xs text-muted-foreground">{nhsPlaceLine(org)}</p>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">
          Which directorate or team are you starting with?
        </legend>
        <p className="text-xs text-muted-foreground">You can add more later.</p>
        <div className="flex flex-wrap gap-2">
          {nhsStarterTeams(org.kind).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={!other && team === item}
              onClick={() => {
                setOther(false);
                setTeam(item);
              }}
              className={chip(!other && team === item)}
            >
              {item}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={other}
            onClick={() => setOther(true)}
            className={chip(other)}
          >
            Something else
          </button>
        </div>
        {other && (
          <label className="block text-sm">
            Directorate or team name
            <Input
              autoFocus
              className="mt-1"
              maxLength={80}
              value={otherName}
              aria-invalid={touched && !!teamProblem}
              onChange={(event) => setOtherName(event.target.value)}
            />
          </label>
        )}
        {touched && teamProblem && (
          <p role="alert" className="text-xs text-health-bad">
            {teamProblem}
          </p>
        )}
      </fieldset>
      <p className="text-xs text-muted-foreground">
        We'll set up NHS wording (CIP, QIA / EqIA, BAF), a financial year from April, and UK data in
        pounds. You can change the wording and modules in Settings.
      </p>
      <div>
        <label className="flex items-start gap-3 text-sm">
          <Checkbox
            className="mt-0.5"
            checked={accepted}
            onCheckedChange={(value) => setAccepted(value === true)}
            aria-label="I work for the organisation and accept the terms for it"
          />
          <span>
            I work for {org.name} and accept the{" "}
            <a
              href="/terms"
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline"
            >
              Terms of service
            </a>{" "}
            and{" "}
            <a
              href="/dpa"
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline"
            >
              Data Processing Agreement
            </a>{" "}
            on its behalf.
          </span>
        </label>
        {touched && !accepted && (
          <p role="alert" className="mt-1 text-xs text-health-bad">
            Tick this to carry on.
          </p>
        )}
      </div>
      {!isNhsListStale(create.error) && <FormError error={create.error} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="ghost" disabled={create.isPending} onClick={onBack}>
          <ArrowLeft />
          Choose a different organisation
        </Button>
        <Button type="submit" disabled={create.isPending}>
          {create.isPending && <LoaderCircle className="animate-spin" />}
          Set up and start 14-day trial
        </Button>
      </div>
    </form>
  );
}

function NeedsNhsEmail({
  org,
  email,
  onBack,
}: {
  org: NhsOrganisation;
  email: string;
  onBack: () => void;
}) {
  return (
    <Outcome title="Use your NHS email to continue" onBack={onBack}>
      <p className="text-sm text-muted-foreground">
        You're signed in as <strong className="break-all text-foreground">{email}</strong>, which
        isn't an NHS address. To join or set up {org.name}, sign out and use your NHS email.
      </p>
      <p className="text-sm text-muted-foreground">
        No NHS email? Ask a colleague who already uses ORMO to invite you.
      </p>
      <SignOutButton />
    </Outcome>
  );
}

function Outcome({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {children}
      <div>
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft />
          Choose a different organisation
        </Button>
      </div>
    </div>
  );
}
