import { SettingsCard } from "@/components/settings/settings-shell";
import { IntegrationsWorkspace } from "@/components/integrations/integrations-workspace";
import { PlannerAccountPanel, PlannerLinksList } from "@/components/planner/planner-import";
import { useProjects } from "@/hooks/use-hierarchy";
import { plannerImport, plannerSync } from "@/lib/features";

export function IntegrationSettings() {
  if (plannerSync) return <IntegrationsWorkspace />;
  if (plannerImport) return <PlannerImportSettings />;
  return (
    <SettingsCard title="Microsoft Planner" description="Two-way task sync with Microsoft Planner.">
      <p className="text-sm text-muted-foreground">
        Planner sync is coming later. For now, projects, tasks and people are managed in ORMO PMO.
      </p>
    </SettingsCard>
  );
}

/** Planner import (one-way): your Microsoft account, and the plans linked to projects. */
function PlannerImportSettings() {
  const projects = useProjects().data ?? [];
  return (
    <div className="space-y-6">
      <SettingsCard
        title="Your Microsoft account"
        description="Used to read Planner plans you choose to bring into ORMO PMO. Each person connects their own work account."
        editable
      >
        <PlannerAccountPanel />
      </SettingsCard>
      <SettingsCard
        title="Plans from Microsoft Planner"
        description="Projects whose tasks come from a Planner Basic plan. They update every 15 minutes; tasks are changed in Planner. Unlink a plan from the project's Plan › Tasks."
        editable
      >
        <PlannerLinksList projects={projects} />
      </SettingsCard>
    </div>
  );
}
