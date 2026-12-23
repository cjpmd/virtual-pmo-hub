import { scopeBenefits, usePortfolioScope } from "@/hooks/use-portfolio-scope";
import { PortfolioScopeBar } from "@/components/portfolio-scope-bar";
import { AutoBreadcrumbs } from "@/components/section-nav";
import { formatCompactCurrency } from "@/lib/format";
import { createFileRoute, Link } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import { benefitAutomationRecipes, BoardWorkspace } from "@/components/board-workspace";
import { PageHeader, KpiCard } from "@/components/pmo-ui";
import { useSampleAdornment } from "@/components/sample-badge";
import { benefitColumnsFor, benefitsToRows, benefitViews } from "@/lib/benefit-board-data";
import { defaultClassification } from "@/lib/benefit-classification";
import { useSettings } from "@/services/settings";
import { useMemo } from "react";
import { toast } from "sonner";
import { QueryState } from "@/components/query-state";
import { useBenefitMutations, useBenefits } from "@/hooks/use-benefits";
import { useBoardRecordSync } from "@/hooks/use-board-record-sync";
import { useCurrentPortfolio } from "@/hooks/use-current-portfolio";
import { useCan } from "@/hooks/use-permissions";
import { useOrgWritable } from "@/hooks/use-org-access";
import { benefitInputFromBoard } from "@/lib/benefit-board-data";
import { getBenefitMetrics, getBenefitWarnings } from "@/services/benefits-value";
import type { BenefitInput, BenefitsData } from "@/services/benefits";
export const Route = createFileRoute("/benefits/register")({
  head: () => ({
    meta: [
      { title: "Benefits Register — ORMO PMO" },
      {
        name: "description",
        content: "Portfolio benefits, disbenefits, ownership and realisation evidence.",
      },
      { property: "og:title", content: "Benefits Register — ORMO PMO" },
      {
        property: "og:description",
        content: "Portfolio benefits, disbenefits, ownership and realisation evidence.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BenefitsRegister,
});
const money = formatCompactCurrency;
function BenefitsRegister() {
  const benefits = useBenefits();
  const scope = usePortfolioScope();
  return (
    <div className="space-y-6">
      <AutoBreadcrumbs />
      <PageHeader
        eyebrow="Benefits management"
        title="Benefits Register"
        description="Own, evidence and realise portfolio outcomes using MSP and Green Book-aligned controls."
      />
      <PortfolioScopeBar what="benefits" />
      <QueryState query={benefits}>
        {(data) => <Register data={scopeBenefits(data, scope)} />}
      </QueryState>
    </div>
  );
}
function Register({ data }: { data: BenefitsData }) {
  const benefits = data.benefits,
    metrics = getBenefitMetrics(benefits),
    warnings = getBenefitWarnings(benefits);
  // GL-5: the register locks while the organisation is read-only.
  const writable = useOrgWritable();
  const canEdit = useCan("contributor") && writable,
    canDelete = useCan("manager") && writable;
  const { portfolio } = useCurrentPortfolio();
  const mutations = useBenefitMutations();
  const rows = useMemo(() => benefitsToRows(data), [data]);
  const sampleChip = useSampleAdornment("benefit");
  const benefitSettings = useSettings().benefits;
  const columns = useMemo(() => benefitColumnsFor(data.categories), [data.categories]);
  const onRecordChange = useBoardRecordSync<BenefitInput>({
    toInput: (patch) => benefitInputFromBoard(patch, data.people, data.categories, benefitSettings),
    create: (input) => {
      const category =
        data.categories.find((item) => item.id === input.categoryId) ?? data.categories[0];
      if (!input.title) return void toast.error("Give the benefit a title.");
      if (!portfolio || !category)
        return void toast.error("Set up a portfolio and benefit categories first.");
      mutations.create.mutate({
        ...input,
        title: input.title,
        portfolioId: portfolio.id,
        ownerId: input.ownerId ?? null,
        categoryId: category.id,
        classification:
          input.classification ??
          defaultClassification(category, benefitSettings) ??
          "Non-cash-releasing",
      });
    },
    update: (id, input, lastSeen) => mutations.update.mutateAsync({ id, input, lastSeen }),
    remove: (ids) => mutations.remove.mutate(ids),
    lastSeen: (id) => data.benefits.find((item) => item.id === id)?.updatedAt,
  });
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          label="Benefits"
          value={String(benefits.filter((item) => item.type === "Benefit").length)}
          detail={`Across ${new Set(benefits.flatMap((item) => item.enablingProjects.map((link) => link.projectId))).size} projects`}
          icon="projects"
        />
        <KpiCard
          label="Disbenefits"
          value={String(benefits.filter((item) => item.type === "Disbenefit").length)}
          detail="Explicitly monitored"
          icon="health"
        />
        <KpiCard
          label="Planned value"
          value={money(metrics.planned)}
          detail={`${money(metrics.split.cashPlanned)} cash-releasing · ${money(metrics.split.nonCashPlanned)} non-cash`}
          icon="budget"
        />
        <KpiCard
          label="Realised"
          value={`${metrics.percent}%`}
          detail={`${money(metrics.split.cashRealised)} cash-releasing · ${money(metrics.split.nonCashRealised)} non-cash`}
          icon="forecast"
        />
        <KpiCard
          label="Measurements overdue"
          value={String(metrics.overdue)}
          detail="Require evidence"
          icon="health"
        />
      </div>
      {warnings.length > 0 && (
        <div className="flex gap-3 rounded-md border border-health-warn/40 bg-health-warn/10 p-4">
          <TriangleAlert className="size-5 shrink-0 text-health-warn-foreground" />
          <div>
            <p className="text-sm font-semibold">Assurance warnings</p>
            {warnings.map((item) => (
              <p key={item} className="mt-1 text-xs text-muted-foreground">
                {item}
              </p>
            ))}
          </div>
        </div>
      )}
      <BoardWorkspace
        key={String(canEdit)}
        title="Benefits register"
        boardKey="benefits"
        itemLabel="benefit"
        seededAutomations={benefitAutomationRecipes}
        rows={rows}
        columns={canEdit ? columns : columns.map((column) => ({ ...column, editable: false }))}
        manage={canEdit}
        canDelete={canDelete}
        onRecordChange={onRecordChange}
        groupOptions={[
          "objective",
          "programme",
          "classification",
          "category",
          "status",
          "confidence",
        ]}
        seededViews={benefitViews}
        titleAdornment={sampleChip}
        renderTitle={(row) => (
          <Link
            to="/benefits/$benefitId"
            params={{ benefitId: row.id }}
            className="text-primary hover:underline"
          >
            {Boolean(row["disbenefit"]) && <span className="mr-2 text-health-bad">●</span>}
            {row.title}
          </Link>
        )}
      />
    </>
  );
}
