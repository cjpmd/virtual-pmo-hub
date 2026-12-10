// GL-30: Resources › People. Everyone the organisation names on its work, with or without an ORMO
// login. Managers and above add and edit people without a login; PMO and admins edit everyone,
// link a login-less person to a member, and (admins) invite them to ORMO. Writes go through
// src/services/people.ts; the database enforces every rule.
import { useMemo, useState } from "react";
import {
  Link2,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { NoLoginBadge } from "@/components/no-login-badge";
import { QueryState } from "@/components/query-state";
import { ReadOnlyTip } from "@/components/org-access-banner";
import { InviteDialog } from "@/components/settings/members-settings";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useMembers } from "@/hooks/use-members";
import { useOrgWritable } from "@/hooks/use-org-access";
import { usePeopleDirectory, usePeopleMutations, useTeams } from "@/hooks/use-people";
import { useOrgRole } from "@/hooks/use-permissions";
import { cn } from "@/lib/utils";
import { atLeast } from "@/services/auth";
import {
  emailTaken,
  filterDirectory,
  type DirectoryPerson,
  type PeopleFilter,
  type PersonInput,
} from "@/services/people";
import { errorMessage } from "@/services/service-error";

const selectClass = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";
const FILTERS: { key: PeopleFilter; label: string }[] = [
  { key: "all", label: "Everyone" },
  { key: "login", label: "With a login" },
  { key: "no_login", label: "No ORMO login" },
  { key: "inactive", label: "Inactive" },
];

export function PeopleDirectory() {
  const query = usePeopleDirectory();
  return <QueryState query={query}>{(people) => <Directory people={people} />}</QueryState>;
}

type Dialogs =
  | { kind: "add" }
  | { kind: "edit"; person: DirectoryPerson }
  | { kind: "link"; person: DirectoryPerson }
  | { kind: "remove"; person: DirectoryPerson }
  | { kind: "invite"; person: DirectoryPerson }
  | null;

function Directory({ people }: { people: DirectoryPerson[] }) {
  const role = useOrgRole();
  const writable = useOrgWritable();
  const mutations = usePeopleMutations();
  const [filter, setFilter] = useState<PeopleFilter>("all");
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<Dialogs>(null);
  const shown = useMemo(() => filterDirectory(people, filter, search), [people, filter, search]);
  const isManager = atLeast(role, "manager");
  const isPmo = atLeast(role, "pmo");
  const isAdmin = role === "admin";
  const withoutLogin = people.filter((person) => person.isActive && !person.hasLogin).length;
  // Managers handle people without a login; PMO and admins handle everyone.
  const canEdit = (person: DirectoryPerson) =>
    writable && (isPmo || (isManager && !person.hasLogin));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            aria-label="Search people"
            className="pl-8"
            placeholder="Search name, email, team"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
          {FILTERS.map((item) => (
            <Button
              key={item.key}
              size="sm"
              variant={filter === item.key ? "default" : "outline"}
              aria-pressed={filter === item.key}
              onClick={() => setFilter(item.key)}
            >
              {item.label}
            </Button>
          ))}
        </div>
        {isManager && (
          <ReadOnlyTip readOnly={!writable}>
            <Button
              className="ml-auto"
              disabled={!writable}
              onClick={() => setDialog({ kind: "add" })}
            >
              <Plus />
              Add person
            </Button>
          </ReadOnlyTip>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        {people.filter((person) => person.isActive).length} people, {withoutLogin} without an ORMO
        login. People without a login can be named on tasks, teams, bookings and RAID; if they join
        ORMO with the same email address, their record becomes theirs.
      </p>
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-table-head text-xs text-muted-foreground">
            <tr>
              <th className="h-10 px-3 font-semibold">Name</th>
              <th className="px-3 font-semibold">Job title</th>
              <th className="px-3 font-semibold">Team</th>
              <th className="px-3 font-semibold">Bookable</th>
              <th className="px-3" />
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">
                  No one matches.
                </td>
              </tr>
            )}
            {shown.map((person) => (
              <tr key={person.id} className="border-t align-top">
                <td className="px-3 py-2.5">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {person.name}
                    {!person.hasLogin && <NoLoginBadge />}
                  </p>
                  {person.email && <p className="text-xs text-muted-foreground">{person.email}</p>}
                </td>
                <td className="px-3 py-2.5">{person.jobTitle || "—"}</td>
                <td className="px-3 py-2.5">{person.team || "—"}</td>
                <td className="px-3 py-2.5 text-muted-foreground">
                  {person.isBookable ? "Yes" : "No"}
                </td>
                <td className="px-3 py-2 text-right">
                  <PersonMenu
                    person={person}
                    canEdit={canEdit(person)}
                    canInvite={
                      isAdmin && writable && !person.hasLogin && !!person.email && person.isActive
                    }
                    canLink={isPmo && writable && !person.hasLogin}
                    canRemove={isManager && writable && !person.hasLogin}
                    onOpen={setDialog}
                    onActive={(active) =>
                      mutations.setActive.mutate(
                        { person, active },
                        {
                          onSuccess: () =>
                            toast.success(
                              active ? `${person.name} restored.` : `${person.name} deactivated.`,
                            ),
                        },
                      )
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(dialog?.kind === "add" || dialog?.kind === "edit") && (
        <PersonDialog
          people={people}
          person={dialog.kind === "edit" ? dialog.person : null}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "link" && (
        <LinkDialog person={dialog.person} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === "remove" && (
        <RemoveDialog person={dialog.person} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === "invite" && (
        <InviteDialog initialEmails={dialog.person.email ?? ""} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}

function PersonMenu({
  person,
  canEdit,
  canInvite,
  canLink,
  canRemove,
  onOpen,
  onActive,
}: {
  person: DirectoryPerson;
  canEdit: boolean;
  canInvite: boolean;
  canLink: boolean;
  canRemove: boolean;
  onOpen: (dialog: Dialogs) => void;
  onActive: (active: boolean) => void;
}) {
  if (!canEdit && !canInvite && !canLink && !canRemove) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="ghost" aria-label={`Actions for ${person.name}`}>
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {canEdit && (
          <DropdownMenuItem onSelect={() => onOpen({ kind: "edit", person })}>
            <Pencil className="size-4" />
            Edit
          </DropdownMenuItem>
        )}
        {canInvite && (
          <DropdownMenuItem onSelect={() => onOpen({ kind: "invite", person })}>
            <UserPlus className="size-4" />
            Invite to ORMO
          </DropdownMenuItem>
        )}
        {canLink && (
          <DropdownMenuItem onSelect={() => onOpen({ kind: "link", person })}>
            <Link2 className="size-4" />
            Link to a member
          </DropdownMenuItem>
        )}
        {canEdit && (
          <DropdownMenuItem onSelect={() => onActive(!person.isActive)}>
            {person.isActive ? <UserX className="size-4" /> : <RotateCcw className="size-4" />}
            {person.isActive ? "Deactivate" : "Restore"}
          </DropdownMenuItem>
        )}
        {canRemove && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-health-bad-foreground"
              onSelect={() => onOpen({ kind: "remove", person })}
            >
              <Trash2 className="size-4" />
              Remove
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function PersonDialog({
  people,
  person,
  onClose,
}: {
  people: DirectoryPerson[];
  person: DirectoryPerson | null;
  onClose: () => void;
}) {
  const teams = useTeams().data ?? [];
  const mutations = usePeopleMutations();
  const [values, setValues] = useState<PersonInput>({
    name: person?.name ?? "",
    email: person?.email ?? "",
    jobTitle: person?.jobTitle ?? "",
    teamId: person?.teamId ?? null,
    isBookable: person?.isBookable ?? true,
  });
  const set = (patch: Partial<PersonInput>) => setValues((current) => ({ ...current, ...patch }));
  const mutation = person ? mutations.update : mutations.add;
  const clash = !person?.hasLogin && emailTaken(people, values.email, person?.id);
  const valid = values.name.trim().length > 0 && !clash;
  const submit = () =>
    (person
      ? mutations.update.mutateAsync({ person, values })
      : mutations.add.mutateAsync(values)
    ).then(() => {
      toast.success(person ? "Saved." : `${values.name.trim()} added.`);
      onClose();
    });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{person ? `Edit ${person.name}` : "Add person"}</DialogTitle>
          <DialogDescription>
            {person?.hasLogin
              ? "This person signs in to ORMO, so their email address is their sign-in address."
              : "They don't need an ORMO login to be named on tasks, teams, bookings and RAID. If they join ORMO later with this email address, this record becomes theirs."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (valid) void submit().catch(() => undefined);
          }}
        >
          <label className="block text-sm">
            <span className="font-medium">Name</span>
            <Input
              className="mt-1.5"
              value={values.name}
              required
              onChange={(e) => set({ name: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium">Email address</span>
            <span className="text-muted-foreground"> (optional)</span>
            <Input
              className="mt-1.5"
              type="email"
              value={values.email}
              disabled={person?.hasLogin}
              aria-invalid={clash}
              onChange={(e) => set({ email: e.target.value })}
            />
            {clash && (
              <span role="alert" className="mt-1 block text-xs text-health-bad-foreground">
                Someone in this organisation already uses this address.
              </span>
            )}
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium">Job title</span>
              <Input
                className="mt-1.5"
                value={values.jobTitle}
                onChange={(e) => set({ jobTitle: e.target.value })}
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium">Team</span>
              <select
                className={cn(selectClass, "mt-1.5")}
                value={values.teamId ?? ""}
                onChange={(e) => set({ teamId: e.target.value || null })}
              >
                <option value="">No team</option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex items-start gap-3 text-sm">
            <Switch
              checked={values.isBookable}
              onCheckedChange={(checked) => set({ isBookable: checked })}
            />
            <span>
              <span className="font-medium">Bookable</span>
              <span className="block text-muted-foreground">
                Shows in resource allocation and can be booked on projects.
              </span>
            </span>
          </label>
          {mutation.error && (
            <p
              role="alert"
              className="rounded-md border border-health-bad/40 bg-health-bad/10 p-3 text-sm"
            >
              {errorMessage(mutation.error)}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!valid || mutation.isPending}>
              {person ? "Save" : "Add person"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function LinkDialog({ person, onClose }: { person: DirectoryPerson; onClose: () => void }) {
  const members = useMembers();
  const mutations = usePeopleMutations();
  const [profileId, setProfileId] = useState("");
  const submit = () =>
    mutations.link.mutate(
      { resourceId: person.id, profileId },
      {
        onSuccess: () => {
          toast.success(`${person.name} is linked.`);
          onClose();
        },
      },
    );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Link {person.name} to a member</DialogTitle>
          <DialogDescription>
            Use this when {person.name} joined ORMO with a different email address. Their tasks,
            bookings and records move with this entry to the member you choose. The member's own
            entry is removed if nothing names it yet.
          </DialogDescription>
        </DialogHeader>
        <label className="block text-sm">
          <span className="font-medium">Member</span>
          <select
            className={cn(selectClass, "mt-1.5")}
            value={profileId}
            onChange={(event) => setProfileId(event.target.value)}
          >
            <option value="">Choose a member</option>
            {(members.data ?? []).map((member) => (
              <option key={member.profileId} value={member.profileId}>
                {member.name} ({member.email})
              </option>
            ))}
          </select>
        </label>
        {mutations.link.error && (
          <p
            role="alert"
            className="rounded-md border border-health-bad/40 bg-health-bad/10 p-3 text-sm"
          >
            {errorMessage(mutations.link.error)}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!profileId || mutations.link.isPending} onClick={submit}>
            Link
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RemoveDialog({ person, onClose }: { person: DirectoryPerson; onClose: () => void }) {
  const mutations = usePeopleMutations();
  const submit = () =>
    mutations.remove.mutate(person.id, {
      onSuccess: (result) => {
        toast.success(
          result === "deleted"
            ? `${person.name} removed.`
            : `${person.name}'s details were removed. Records that named them now show "Removed person".`,
        );
        onClose();
      },
    });
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Remove {person.name}?</DialogTitle>
          <DialogDescription>
            Their name, email address, job title, skills and leave are removed from ORMO. If tasks,
            bookings or other records name them, those records keep a "Removed person" entry
            instead. To keep their history, deactivate them instead.
          </DialogDescription>
        </DialogHeader>
        {mutations.remove.error && (
          <p
            role="alert"
            className="rounded-md border border-health-bad/40 bg-health-bad/10 p-3 text-sm"
          >
            {errorMessage(mutations.remove.error)}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="destructive" disabled={mutations.remove.isPending} onClick={submit}>
            Remove
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
