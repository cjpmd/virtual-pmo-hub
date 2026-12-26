// GL-36: for ORMO's operators. Confirm, release or move each NHS claim, and see the monthly register
// check. The database refuses everyone else, whatever this page shows.
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRightLeft, Check, LoaderCircle, Undo2, Unlink } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { FormError } from "@/components/auth/auth-fields";
import { SignOutButton } from "@/components/auth/auth-gate";
import { useUser } from "@/components/auth/session-provider";
import { QueryState } from "@/components/query-state";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  useDecideNhsClaim,
  useNhsClaims,
  useNhsRegisterChecks,
  useOperatorAccess,
} from "@/hooks/use-nhs-operator";
import { formatDate } from "@/lib/format";
import { nhsPlaceLine, searchNhs } from "@/lib/nhs-search";
import { cn } from "@/lib/utils";
import { listNhsDirectory } from "@/services/nhs-directory";
import { describeRegisterChange, type NhsClaim } from "@/services/nhs-operator";
import { qk } from "@/services/query-keys";
import { errorMessage } from "@/services/service-error";
import { useSettings } from "@/services/settings";

export function NhsOperatorPage() {
  const access = useOperatorAccess();
  return (
    <QueryState query={access}>
      {(value) =>
        value === "ok" ? (
          <div className="space-y-8">
            <Claims />
            <RegisterChecks />
          </div>
        ) : value === "stronger_sign_in" ? (
          <Notice title="Sign in more securely to use this page">
            <p>
              This page needs a Microsoft sign-in or a code from your authenticator app. Sign out
              and use Microsoft, or{" "}
              <Link
                to="/settings/$section"
                params={{ section: "account" }}
                className="text-primary hover:underline"
              >
                set up two-step verification
              </Link>
              , then sign in again.
            </p>
            <SignOutButton />
          </Notice>
        ) : (
          <Notice title="This page is for ORMO's operators">
            <p>There's nothing here for your account.</p>
          </Notice>
        )
      }
    </QueryState>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="max-w-xl space-y-3 rounded-lg border bg-card p-6 text-sm">
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

type Open = { claim: NhsClaim; action: "release" | "move" } | null;

function Claims() {
  const claims = useNhsClaims();
  const [open, setOpen] = useState<Open>(null);
  return (
    <QueryState query={claims}>
      {(all) => {
        const needsMove = (claim: NhsClaim) => claim.status !== "released" && claim.closed;
        const groups = [
          {
            title: "To check",
            empty: "Nothing to check.",
            rows: all.filter((c) => c.status === "unconfirmed" && !needsMove(c)),
          },
          { title: "Merged: move to the new organisation", rows: all.filter(needsMove) },
          {
            title: "Confirmed",
            rows: all.filter((c) => c.status === "confirmed" && !needsMove(c)),
          },
          { title: "Released", rows: all.filter((c) => c.status === "released") },
        ];
        return (
          <div className="space-y-6">
            {groups.map(
              (group) =>
                (group.rows.length > 0 || group.empty) && (
                  <section key={group.title} aria-label={group.title}>
                    <h2 className="font-display text-lg font-semibold">
                      {group.title}
                      {group.rows.length > 0 && (
                        <span className="ml-2 text-sm font-normal text-muted-foreground">
                          {group.rows.length}
                        </span>
                      )}
                    </h2>
                    {group.rows.length ? (
                      <ul className="mt-3 divide-y rounded-lg border bg-card">
                        {group.rows.map((claim) => (
                          <ClaimRow
                            key={claim.id}
                            claim={claim}
                            onOpen={(action) => setOpen({ claim, action })}
                          />
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-sm text-muted-foreground">{group.empty}</p>
                    )}
                  </section>
                ),
            )}
            {open?.action === "release" && (
              <ReleaseDialog claim={open.claim} onClose={() => setOpen(null)} />
            )}
            {open?.action === "move" && (
              <MoveDialog claim={open.claim} onClose={() => setOpen(null)} />
            )}
          </div>
        );
      }}
    </QueryState>
  );
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function ClaimRow({
  claim,
  onOpen,
}: {
  claim: NhsClaim;
  onOpen: (action: "release" | "move") => void;
}) {
  const decide = useDecideNhsClaim();
  const settings = useSettings();
  const day = (iso: string) => formatDate(iso.slice(0, 10), settings);
  const released = claim.status === "released";
  const confirm = () =>
    decide.mutate(
      { claimId: claim.id, decision: { kind: "confirm" } },
      {
        onSuccess: () =>
          toast.success(
            released ? `${claim.nhsName} is linked again.` : `${claim.nhsName} confirmed.`,
          ),
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 p-4">
      <div className="min-w-0 flex-1 basis-72 space-y-1 text-sm">
        <p className="font-medium">{claim.nhsName}</p>
        {claim.organisationName !== claim.nhsName && (
          <p className="text-xs text-muted-foreground">Called {claim.organisationName} in ORMO</p>
        )}
        <p className="break-words">
          {claim.claimedByName || "Someone whose account has closed"}
          {claim.claimedByEmail && (
            <>
              {" · "}
              <a
                className="break-all text-primary hover:underline"
                href={`mailto:${claim.claimedByEmail}`}
              >
                {claim.claimedByEmail}
              </a>
            </>
          )}
        </p>
        <p className="text-xs text-muted-foreground">
          Set up {day(claim.claimedAt)} · {count(claim.members, "member")} ·{" "}
          {count(claim.workspaces, "team")}
          {!claim.writable && " · read-only (trial or subscription ended)"}
          {claim.decidedAt && ` · decided ${day(claim.decidedAt)}`}
        </p>
        {claim.closed && !released && (
          <p className="text-xs text-health-warn-foreground">
            {claim.successors.length
              ? `Now part of ${claim.successors.join(", ")}.`
              : "Closed on the NHS register."}
          </p>
        )}
        {claim.note && <p className="text-xs">Note: {claim.note}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {released ? (
          <Button size="sm" variant="outline" disabled={decide.isPending} onClick={confirm}>
            <Undo2 />
            Link again
          </Button>
        ) : (
          <>
            {claim.status === "unconfirmed" && !claim.closed && (
              <Button size="sm" disabled={decide.isPending} onClick={confirm}>
                {decide.isPending ? <LoaderCircle className="animate-spin" /> : <Check />}
                Confirm
              </Button>
            )}
            <Button
              size="sm"
              variant={claim.closed ? "default" : "outline"}
              onClick={() => onOpen("move")}
            >
              <ArrowRightLeft />
              Move
            </Button>
            <Button size="sm" variant="outline" onClick={() => onOpen("release")}>
              <Unlink />
              Release
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

function NoteField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm">
      Note <span className="text-muted-foreground">(optional, only operators see it)</span>
      <Textarea
        className="mt-1"
        rows={2}
        maxLength={500}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function ReleaseDialog({ claim, onClose }: { claim: NhsClaim; onClose: () => void }) {
  const decide = useDecideNhsClaim();
  const [note, setNote] = useState("");
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Release {claim.nhsName}?</DialogTitle>
          <DialogDescription>
            Someone else can then be the first to set it up. This organisation keeps its name, data,
            members and trial, but new people can't find it at sign-up. Requests still waiting are
            withdrawn within 15 minutes, and linking it again doesn't bring them back.
          </DialogDescription>
        </DialogHeader>
        <NoteField value={note} onChange={setNote} />
        <FormError error={decide.error} />
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Keep it
          </Button>
          <Button
            variant="destructive"
            disabled={decide.isPending}
            onClick={() =>
              decide.mutate(
                { claimId: claim.id, decision: { kind: "release" }, note },
                {
                  onSuccess: () => {
                    toast.success(`${claim.nhsName} released.`);
                    onClose();
                  },
                },
              )
            }
          >
            {decide.isPending && <LoaderCircle className="animate-spin" />}
            Release
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MoveDialog({ claim, onClose }: { claim: NhsClaim; onClose: () => void }) {
  const user = useUser();
  const decide = useDecideNhsClaim();
  const [note, setNote] = useState("");
  const [query, setQuery] = useState(claim.successors[0] ?? "");
  const [chosen, setChosen] = useState<string | null>(null);
  const directory = useQuery({
    queryKey: [...qk.nhsDirectory(user.id), "all"],
    queryFn: listNhsDirectory,
    staleTime: 5 * 60_000,
  });
  const matches = searchNhs(directory.data ?? [], query)
    .filter((place) => place.key !== claim.nhsKey)
    .slice(0, 6);
  const target = directory.data?.find((place) => place.key === chosen);
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Move {claim.nhsName}</DialogTitle>
          <DialogDescription>
            After a merger, or when the wrong organisation was picked. New people then find it under
            the one you choose. Its admins can change its name in Settings.
          </DialogDescription>
        </DialogHeader>
        <label className="block text-sm">
          Which organisation is it?
          <Input
            className="mt-1"
            value={query}
            placeholder="Search by name, hospital, town or initials"
            onChange={(event) => {
              setQuery(event.target.value);
              setChosen(null);
            }}
          />
        </label>
        <FormError error={directory.error} />
        {matches.length > 0 && (
          <div
            role="radiogroup"
            aria-label="NHS organisations"
            className="divide-y rounded-lg border"
          >
            {matches.map((place) => (
              <button
                key={place.key}
                type="button"
                role="radio"
                aria-checked={chosen === place.key}
                onClick={() => setChosen(place.key)}
                className={cn(
                  "block w-full p-3 text-left text-sm hover:bg-muted/50",
                  chosen === place.key && "bg-primary/10",
                )}
              >
                <span className="flex items-center gap-1.5 font-medium">
                  {chosen === place.key && <Check className="size-3.5 shrink-0" />}
                  {place.name}
                </span>
                <span className="text-xs text-muted-foreground">{nhsPlaceLine(place)}</span>
              </button>
            ))}
          </div>
        )}
        {directory.isSuccess && query.trim() && !matches.length && (
          <p className="text-sm text-muted-foreground">No match.</p>
        )}
        <NoteField value={note} onChange={setNote} />
        <FormError error={decide.error} />
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!target || decide.isPending}
            onClick={() =>
              target &&
              decide.mutate(
                { claimId: claim.id, decision: { kind: "move", nhsKey: target.key }, note },
                {
                  onSuccess: () => {
                    toast.success(`Moved to ${target.name}.`);
                    onClose();
                  },
                },
              )
            }
          >
            {decide.isPending && <LoaderCircle className="animate-spin" />}
            Move and confirm
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RegisterChecks() {
  const checks = useNhsRegisterChecks();
  const settings = useSettings();
  const day = (iso: string) => formatDate(iso.slice(0, 10), settings);
  return (
    <section aria-label="NHS register checks">
      <h2 className="font-display text-lg font-semibold">NHS register checks</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        On the 1st of each month ORMO looks for changes in the NHS register and emails you if there
        are any. It never changes the list itself.
      </p>
      <QueryState query={checks}>
        {(rows) =>
          rows.length ? (
            <ul className="mt-3 divide-y rounded-lg border bg-card">
              {rows.map((check) => (
                <li key={check.ranAt} className="space-y-1 p-4 text-sm">
                  <p className="font-medium">
                    {day(check.ranAt)}
                    <span className="ml-2 font-normal text-muted-foreground">
                      {check.error
                        ? "didn't work"
                        : check.changes.length
                          ? count(check.changes.length, "change")
                          : "no changes"}
                    </span>
                  </p>
                  {check.error && <p className="text-health-bad-foreground">{check.error}</p>}
                  {check.changes.length > 0 && (
                    <ul className="list-disc space-y-1 pl-5">
                      {check.changes.map((change) => (
                        <li key={change.ods_code}>{describeRegisterChange(change)}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              None yet. The first is on 1 January 2027.
            </p>
          )
        }
      </QueryState>
    </section>
  );
}
