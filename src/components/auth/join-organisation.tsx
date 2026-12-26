// "Your organisation is already here" on organisation setup (GL-32, replacing 2.1's "Ask to join"
// box). Someone whose confirmed email domain or Microsoft account is on an organisation's join list
// chooses how to join: an existing team (workspace), a new team they will manage, or a separate
// organisation of their own. An admin approves every request (find_joinable_organisations,
// joinable_workspaces, request_to_join_team).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Building2, Check, LoaderCircle, Plus, Send, Users } from "lucide-react";
import { useState } from "react";
import { FormError } from "@/components/auth/auth-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { newTeamNameProblem } from "@/lib/team-name";
import { cn } from "@/lib/utils";
import {
  listJoinableWorkspaces,
  myPendingJoinRequestDetails,
  requestToJoin,
  withdrawJoinRequest,
  type JoinableOrganisation,
  type JoinableWorkspace,
  type JoinTeamChoice,
} from "@/services/members";
import { qk } from "@/services/query-keys";

type Mode = "existing" | "new";

/** Where an organisation came from decides how its teams are listed and asked for (GL-32, GL-35). */
export interface JoinSource {
  name: string;
  requestStatus: JoinableOrganisation["requestStatus"];
  /** Why they can ask, e.g. "Your email address lets you ask to join." */
  why: string;
  /** What a workspace is called: "team", or "directorate or team" for the NHS. */
  teamWord: string;
  /** Prefix for this organisation's queries, and the list to read again after a request changes. */
  queryKey: readonly unknown[];
  listKey: readonly unknown[];
  listWorkspaces: () => Promise<JoinableWorkspace[]>;
  send: (message: string, team: JoinTeamChoice) => Promise<unknown>;
  pending: () => ReturnType<typeof myPendingJoinRequestDetails>;
  /** The way out of joining this organisation. */
  otherLabel: string;
  pendingOtherLabel: string;
}

const joinableSource = (userId: string, org: JoinableOrganisation): JoinSource => ({
  name: org.name,
  requestStatus: org.requestStatus,
  why: `Your ${org.matchedBy === "entra_tenant" ? "Microsoft account" : "email address"} lets you ask to join.`,
  teamWord: "team",
  queryKey: [...qk.joinable(userId), org.organisationId],
  listKey: qk.joinable(userId),
  listWorkspaces: () => listJoinableWorkspaces(org.organisationId),
  send: (message, team) => requestToJoin(org.organisationId, message, team),
  pending: () => myPendingJoinRequestDetails(org.organisationId, userId),
  otherLabel: `Not part of ${org.name}? Set up a separate organisation`,
  pendingOtherLabel: "Set up a separate organisation instead",
});

export function JoinOrganisation({
  userId,
  organisations,
  onSeparate,
  onCheckAccess,
}: {
  userId: string;
  organisations: JoinableOrganisation[];
  /** The person wants their own, separate organisation: continue to the setup wizard. */
  onSeparate: () => void;
  /** Re-reads memberships, so an approved person moves on to their organisation. */
  onCheckAccess: () => void;
}) {
  const [orgId, setOrgId] = useState(organisations[0]?.organisationId ?? "");
  const [confirmSeparate, setConfirmSeparate] = useState(false);
  const org = organisations.find((item) => item.organisationId === orgId) ?? organisations[0];
  if (!org) return null;

  if (confirmSeparate)
    return (
      <SeparateWarning
        orgName={org.name}
        onBack={() => setConfirmSeparate(false)}
        onContinue={onSeparate}
      />
    );

  return (
    <div className="space-y-5">
      {organisations.length > 1 && (
        <div role="radiogroup" aria-label="Organisation" className="flex flex-wrap gap-2">
          {organisations.map((item) => (
            <button
              key={item.organisationId}
              type="button"
              role="radio"
              aria-checked={item.organisationId === org.organisationId}
              onClick={() => setOrgId(item.organisationId)}
              className={cn(
                "rounded-full border px-3 py-1 text-sm",
                item.organisationId === org.organisationId && "border-primary bg-primary/10",
              )}
            >
              {item.name}
            </button>
          ))}
        </div>
      )}
      {org.requestStatus === "pending" ? (
        <PendingRequest
          source={joinableSource(userId, org)}
          onCheckAccess={onCheckAccess}
          onSeparate={() => setConfirmSeparate(true)}
        />
      ) : (
        <ChooseTeam
          key={org.organisationId}
          source={joinableSource(userId, org)}
          onSeparate={() => setConfirmSeparate(true)}
        />
      )}
    </div>
  );
}

export function ChooseTeam({
  source: org,
  onSeparate,
}: {
  source: JoinSource;
  onSeparate: () => void;
}) {
  const queryClient = useQueryClient();
  const workspaces = useQuery({
    queryKey: [...org.queryKey, "workspaces"],
    queryFn: org.listWorkspaces,
  });
  const list = workspaces.data ?? [];
  const [mode, setMode] = useState<Mode>("existing");
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [teamName, setTeamName] = useState("");
  const [message, setMessage] = useState("");
  const [touched, setTouched] = useState(false);
  // With no team to join, starting a new one is the only choice.
  const effectiveMode: Mode = workspaces.isSuccess && list.length === 0 ? "new" : mode;
  const chosenWorkspace = workspaceId ?? (list.length === 1 ? list[0]!.id : null);
  const nameProblem =
    effectiveMode === "new"
      ? newTeamNameProblem(
          teamName,
          list.map((item) => item.name),
          org.teamWord,
        )
      : null;
  const choice: JoinTeamChoice | null =
    effectiveMode === "existing"
      ? chosenWorkspace
        ? { kind: "existing", workspaceId: chosenWorkspace }
        : null
      : nameProblem
        ? null
        : { kind: "new", name: teamName };
  const send = useMutation({
    meta: { silent: true },
    mutationFn: (team: JoinTeamChoice) => org.send(message, team),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: org.listKey }),
  });

  return (
    <form
      className="space-y-5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setTouched(true);
        if (choice) send.mutate(choice);
      }}
    >
      <div>
        <h1 className="text-2xl font-semibold">{org.name} is already on ORMO PMO</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {org.why} How do you want to join? An admin of {org.name} approves every request.
        </p>
        {org.requestStatus === "declined" && (
          <p className="mt-2 rounded-md border border-health-warn/40 bg-health-warn/10 p-3 text-sm">
            Your last request was declined. You can ask again 7 days after that.
          </p>
        )}
      </div>

      <div role="radiogroup" aria-label="How do you want to join?" className="grid gap-3">
        {!(workspaces.isSuccess && list.length === 0) && (
          <Option
            selected={effectiveMode === "existing"}
            onSelect={() => setMode("existing")}
            icon={<Users className="size-4" />}
            title={`Join an existing ${org.teamWord}`}
            description={`Ask to join one of ${org.name}'s teams.`}
          >
            {workspaces.isPending ? (
              <p className="text-xs text-muted-foreground">Loading teams…</p>
            ) : workspaces.isError ? (
              <FormError error={workspaces.error} />
            ) : (
              <div role="radiogroup" aria-label="Team" className="grid gap-2 sm:grid-cols-2">
                {list.map((workspace) => (
                  <button
                    key={workspace.id}
                    type="button"
                    role="radio"
                    aria-checked={chosenWorkspace === workspace.id}
                    onClick={() => {
                      setMode("existing");
                      setWorkspaceId(workspace.id);
                    }}
                    className={cn(
                      "rounded-md border bg-background p-3 text-left text-sm hover:bg-muted/50",
                      chosenWorkspace === workspace.id && "border-primary bg-primary/10",
                    )}
                  >
                    <span className="flex items-center gap-1.5 font-medium">
                      {chosenWorkspace === workspace.id && <Check className="size-3.5" />}
                      {workspace.name}
                    </span>
                    {workspace.description && (
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {workspace.description}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
            {touched && effectiveMode === "existing" && !chosenWorkspace && (
              <p role="alert" className="text-xs text-health-bad">
                Choose a {org.teamWord}.
              </p>
            )}
          </Option>
        )}
        <Option
          selected={effectiveMode === "new"}
          onSelect={() => setMode("new")}
          icon={<Plus className="size-4" />}
          title={`Start a new ${org.teamWord} in ${org.name}`}
          description="For a team that isn't here yet, e.g. a corporate PMO. You'll be the new team's admin and can add colleagues to it. Teams in the same organisation can share projects with each other."
        >
          <label className="block text-sm">
            {org.teamWord.charAt(0).toUpperCase() + org.teamWord.slice(1)} name
            <Input
              className="mt-1"
              value={teamName}
              maxLength={80}
              placeholder="e.g. Corporate PMO"
              aria-invalid={touched && !!nameProblem}
              onFocus={() => setMode("new")}
              onChange={(event) => setTeamName(event.target.value)}
            />
          </label>
          {touched && nameProblem && (
            <p role="alert" className="text-xs text-health-bad">
              {nameProblem}
            </p>
          )}
        </Option>
      </div>

      <label className="block text-sm">
        Message for the admins <span className="text-muted-foreground">(optional)</span>
        <Textarea
          className="mt-1"
          rows={2}
          maxLength={500}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="e.g. your role or department"
        />
      </label>
      <FormError error={send.error} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onSeparate}
          className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          {org.otherLabel}
        </button>
        <Button type="submit" disabled={send.isPending}>
          {send.isPending ? <LoaderCircle className="animate-spin" /> : <Send />}
          Send request
        </Button>
      </div>
    </form>
  );
}

function Option({
  selected,
  onSelect,
  icon,
  title,
  description,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border p-4 transition-colors",
        selected ? "border-primary bg-primary/5" : "hover:bg-muted/40",
      )}
    >
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        onClick={onSelect}
        className="flex w-full items-start gap-3 text-left"
      >
        <span
          aria-hidden
          className={cn(
            "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border",
            selected && "border-primary",
          )}
        >
          {selected && <span className="size-2 rounded-full bg-primary" />}
        </span>
        <span>
          <span className="flex items-center gap-1.5 font-semibold [&_svg]:shrink-0">
            {icon}
            {title}
          </span>
          <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span>
        </span>
      </button>
      {selected && <div className="mt-3 space-y-2 pl-7">{children}</div>}
    </div>
  );
}

export function PendingRequest({
  source: org,
  onCheckAccess,
  onSeparate,
}: {
  source: JoinSource;
  onCheckAccess: () => void;
  onSeparate: () => void;
}) {
  const queryClient = useQueryClient();
  const details = useQuery({
    queryKey: [...org.queryKey, "pending"],
    queryFn: org.pending,
  });
  const workspaces = useQuery({
    queryKey: [...org.queryKey, "workspaces"],
    queryFn: org.listWorkspaces,
    enabled: !!details.data?.workspaceId,
  });
  const withdraw = useMutation({
    meta: { silent: true },
    mutationFn: async () => {
      if (details.data) await withdrawJoinRequest(details.data.id);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: org.listKey }),
  });
  const teamName = details.data?.newWorkspaceName
    ? `a new team, ${details.data.newWorkspaceName}`
    : details.data?.workspaceId
      ? (workspaces.data?.find((item) => item.id === details.data?.workspaceId)?.name ?? "a team")
      : null;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Request sent to {org.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {teamName ? (
            <>
              You asked to join <strong className="text-foreground">{teamName}</strong>.{" "}
            </>
          ) : null}
          An admin of {org.name} will approve it, and we'll email you when they have. Then sign in
          again, or check below, and you'll go straight in.
        </p>
      </div>
      <FormError error={withdraw.error} />
      <div className="flex flex-wrap gap-2">
        <Button onClick={onCheckAccess}>Check again</Button>
        <Button variant="ghost" disabled={withdraw.isPending} onClick={() => withdraw.mutate()}>
          Withdraw request
        </Button>
      </div>
      <button
        type="button"
        onClick={onSeparate}
        className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
      >
        {org.pendingOtherLabel}
      </button>
    </div>
  );
}

function SeparateWarning({
  orgName,
  onBack,
  onContinue,
}: {
  orgName: string;
  onBack: () => void;
  onContinue: () => void;
}) {
  return (
    <div className="space-y-4">
      <h1 className="flex items-center gap-2 text-2xl font-semibold">
        <Building2 className="size-5" />
        Set up a separate organisation?
      </h1>
      <div className="space-y-2 rounded-md border border-health-warn/40 bg-health-warn/10 p-4 text-sm">
        <p>A separate organisation is completely apart from {orgName}:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>it has its own admins, settings and subscription;</li>
          <li>
            its projects can't be shared with {orgName}, and {orgName}'s can't be shared with it;
          </li>
          <li>nothing rolls up between the two.</li>
        </ul>
        <p>
          If you work in {orgName} and want your own space, start a new team in {orgName} instead.
        </p>
      </div>
      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft />
          Back to joining {orgName}
        </Button>
        <Button variant="outline" onClick={onContinue}>
          Set up a separate organisation
        </Button>
      </div>
    </div>
  );
}
