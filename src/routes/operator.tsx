import { createFileRoute } from "@tanstack/react-router";
import { NhsOperatorPage } from "@/components/operator/nhs-operator-page";
import { PageHeader } from "@/components/pmo-ui";

export const Route = createFileRoute("/operator")({
  head: () => ({
    meta: [
      { title: "NHS claims — ORMO PMO" },
      { name: "description", content: "For ORMO's operators." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="ORMO operators"
        title="NHS claims"
        description="Who set up each NHS organisation, and what has changed in the NHS register."
      />
      <NhsOperatorPage />
    </div>
  );
}
