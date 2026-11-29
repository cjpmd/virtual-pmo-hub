import { useSettings } from "@/services/settings";
import { anyModuleEnabled, isModuleEnabled, moduleTerm } from "@/lib/modules";
import { ListEditor, SettingsCard } from "@/components/settings/settings-shell";
import { patch } from "./settings-helpers";

export function ListsSettings() {
  const settings = useSettings();
  const lists = settings.lists;
  return (
    <SettingsCard
      requires="pmo"
      title="Lists & categories"
      description="Shared controlled lists used across lessons, projects, collections and financials. Removing a cost category hides it from new lines; existing lines keep it."
    >
      <div className="grid gap-6 sm:grid-cols-2">
        <ListEditor
          label="Lessons categories"
          values={lists.lessonCategories}
          onChange={(values) => patch("lists", { lessonCategories: values })}
        />
        <ListEditor
          label="Project types"
          values={lists.projectTypes}
          onChange={(values) => patch("lists", { projectTypes: values })}
        />
        <div>
          <ListEditor
            label={
              settings.modules.pack === "nhs"
                ? `Business units (${moduleTerm("orgUnitPlural", settings).toLowerCase()})`
                : "Business units"
            }
            values={lists.businessUnits}
            onChange={(values) => patch("lists", { businessUnits: values })}
          />
          {/* NHS-8: schemes and targets store the unit's name, not a link to the list entry. */}
          {isModuleEnabled("efficiency", settings) && (
            <p className="mt-1 text-xs text-muted-foreground">
              {moduleTerm("efficiency.scheme", settings)}s and targets keep the name they were saved
              with, so renaming an entry here doesn't update them.
            </p>
          )}
        </div>
        <ListEditor
          label="Collection types"
          values={lists.collectionTypes}
          onChange={(values) => patch("lists", { collectionTypes: values })}
        />
        <ListEditor
          label="Tags"
          values={lists.tags}
          onChange={(values) => patch("lists", { tags: values })}
        />
        <ListEditor
          label="Cost categories"
          values={lists.costCategories}
          onChange={(values) => patch("lists", { costCategories: values })}
        />
        <ListEditor
          label="Funding sources"
          values={lists.fundingSources}
          onChange={(values) => patch("lists", { fundingSources: values })}
        />
        {/* NHS-0: shown once a module is on (or the organisation already has roles). */}
        {(anyModuleEnabled(settings) || lists.governanceRoles.length > 0) && (
          <ListEditor
            label="Governance roles"
            values={lists.governanceRoles}
            onChange={(values) => patch("lists", { governanceRoles: values })}
          />
        )}
        {/* NHS-1: strategic risk appetite levels (Board assurance). */}
        {(isModuleEnabled("assurance", settings) || lists.riskAppetite.length > 0) && (
          <ListEditor
            label="Risk appetite levels"
            values={lists.riskAppetite}
            onChange={(values) => patch("lists", { riskAppetite: values })}
          />
        )}
        {/* NHS-2: unit presets offered on benefit measures (free text still allowed). */}
        {(isModuleEnabled("benefit_categories_nhs", settings) || lists.measureUnits.length > 0) && (
          <ListEditor
            label="Measure units"
            values={lists.measureUnits}
            onChange={(values) => patch("lists", { measureUnits: values })}
          />
        )}
        {/* NHS-4: efficiency (CIP) scheme categories. */}
        {(isModuleEnabled("efficiency", settings) || lists.efficiencyCategories.length > 0) && (
          <ListEditor
            label={`${moduleTerm("efficiency.scheme", settings)} categories`}
            values={lists.efficiencyCategories}
            onChange={(values) => patch("lists", { efficiencyCategories: values })}
          />
        )}
      </div>
    </SettingsCard>
  );
}
