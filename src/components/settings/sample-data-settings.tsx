// Settings › Data › Sample data (GL-9): admins add the sample portfolio when none is active, and
// remove it (archive, never delete) when it is. The database checks the admin role again.
import { FlaskConical, Archive, Hospital } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ReadOnlyTip } from "@/components/org-access-banner";
import { SettingsCard } from "@/components/settings/settings-shell";
import { useOrgWritable } from "@/hooks/use-org-access";
import { useSampleDataMutations, useSampleIds } from "@/hooks/use-sample-data";
import { anyModuleEnabled } from "@/lib/modules";
import { useSettings } from "@/services/settings";
import { errorMessage } from "@/services/service-error";

export function SampleDataSettings() {
  const ids = useSampleIds();
  const { add, addNhs, remove } = useSampleDataMutations();
  const writable = useOrgWritable();
  const settings = useSettings();
  const active = ids.data?.active ?? false;
  const nhsActive = ids.data?.nhsActive ?? false;
  // NHS-8: offered while any NHS module is on; each part is added only for the modules that are.
  const nhsOffered = anyModuleEnabled(settings) && !nhsActive;
  const busy = add.isPending || addNhs.isPending || remove.isPending || ids.isPending;
  return (
    <SettingsCard
      title="Sample data"
      description="A small sample portfolio to explore the product, marked with a Sample chip. Removing it archives the sample records; nothing is deleted, and it never counts towards your seats."
    >
      <div className="flex flex-wrap items-center gap-3">
        <ReadOnlyTip readOnly={!writable}>
          {active ? (
            <Button
              variant="outline"
              disabled={busy || !writable}
              onClick={() => {
                if (
                  !window.confirm(
                    "Remove the sample data? The sample portfolio, programmes and projects are archived, their open risks, issues, decisions and benefits are closed, and any sample savings schemes, board assurance risks and committee are set aside.",
                  )
                )
                  return;
                remove.mutate(undefined, {
                  onSuccess: () => toast.success("Sample data removed."),
                  onError: (error) => toast.error(errorMessage(error)),
                });
              }}
            >
              <Archive />
              Remove sample data
            </Button>
          ) : (
            <Button
              variant="outline"
              disabled={busy || !writable}
              onClick={() =>
                add.mutate(undefined, {
                  onSuccess: () =>
                    toast.success("Sample data added: see the Sample portfolio in Portfolio."),
                  onError: (error) => toast.error(errorMessage(error)),
                })
              }
            >
              <FlaskConical />
              Add sample data
            </Button>
          )}
        </ReadOnlyTip>
        {nhsOffered && (
          <ReadOnlyTip readOnly={!writable}>
            <Button
              variant="outline"
              disabled={busy || !writable}
              onClick={() =>
                addNhs.mutate(undefined, {
                  onSuccess: () =>
                    toast.success(
                      "NHS sample trust added: see Elective recovery, Digital transformation and Integrated care in the Sample portfolio.",
                    ),
                  onError: (error) => toast.error(errorMessage(error)),
                })
              }
            >
              <Hospital />
              Add NHS sample trust
            </Button>
          </ReadOnlyTip>
        )}
        <p className="text-xs text-muted-foreground">
          {nhsActive
            ? "Sample data, including the NHS sample trust, is in this organisation."
            : active
              ? "Sample data is in this organisation."
              : "No sample data in this organisation."}
        </p>
      </div>
    </SettingsCard>
  );
}
