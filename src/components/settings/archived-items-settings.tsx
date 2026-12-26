// Settings › Data › Archived items: bring back an archived portfolio, programme or project. An item
// inside an archived programme or portfolio waits until that is restored, or it would still be hidden
// from the lists that go through its parent. The database checks the role again (RLS).
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { ReadOnlyTip } from "@/components/org-access-banner";
import { SettingsCard } from "@/components/settings/settings-shell";
import { Button } from "@/components/ui/button";
import { useArchivedItems, useEntityMutations } from "@/hooks/use-entities";
import { useOrgWritable } from "@/hooks/use-org-access";
import { useWorkspaceRoles } from "@/hooks/use-permissions";
import { formatDate } from "@/lib/format";
import { atLeast } from "@/services/auth";
import type { Kind } from "@/services/entities";
import { errorMessage } from "@/services/service-error";

const KIND: Record<Kind, string> = {
  portfolios: "Portfolio",
  programmes: "Programme",
  projects: "Project",
};

export function ArchivedItemsSettings() {
  const archived = useArchivedItems();
  const { restore } = useEntityMutations();
  const roles = useWorkspaceRoles().data ?? [];
  const writable = useOrgWritable();
  const can = (kind: Kind, workspaceId: string) =>
    atLeast(
      roles.find((row) => row.workspaceId === workspaceId)?.role ?? null,
      kind === "portfolios" ? "pmo" : "manager",
    );
  const items = (archived.data ?? []).filter((item) => can(item.kind, item.workspaceId));
  return (
    <SettingsCard
      requires="self"
      title="Archived items"
      description="Portfolios, programmes and projects that were archived. Restoring one puts it back in every list and report, with everything recorded on it."
    >
      {archived.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : archived.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(archived.error)}
        </p>
      ) : !items.length ? (
        <p className="text-sm text-muted-foreground">Nothing is archived.</p>
      ) : (
        <ul className="divide-y" aria-label="Archived items">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {item.code ? `${item.code} · ` : ""}
                  {item.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {KIND[item.kind]} · archived {formatDate(item.archivedAt.slice(0, 10))}
                  {item.blockedBy ? ` · restore ${item.blockedBy} first` : ""}
                </p>
              </div>
              <ReadOnlyTip readOnly={!writable}>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={`Restore ${item.name}`}
                  disabled={!writable || !!item.blockedBy || restore.isPending}
                  onClick={() =>
                    restore.mutate(
                      { kind: item.kind, id: item.id, lastSeen: item.updatedAt },
                      {
                        onSuccess: () => toast.success(`${item.name} restored`),
                        onError: (error) => toast.error(errorMessage(error)),
                      },
                    )
                  }
                >
                  <RotateCcw />
                  Restore
                </Button>
              </ReadOnlyTip>
            </li>
          ))}
        </ul>
      )}
    </SettingsCard>
  );
}
