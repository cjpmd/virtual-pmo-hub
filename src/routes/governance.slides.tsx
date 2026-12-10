import { createFileRoute } from "@tanstack/react-router";
import { AutoBreadcrumbs } from "@/components/section-nav";
import { PageHeader } from "@/components/pmo-ui";
import { BoardSlidesBuilder } from "@/features/board-slides/BoardSlidesBuilder";

const title = "Board slides — ORMO PMO",
  description =
    "A quick, editable PowerPoint pack: cover, agenda, and portfolio, programme and project summaries.";

export const Route = createFileRoute("/governance/slides")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }] }),
  component: Page,
});

function Page() {
  return (
    <div className="space-y-6">
      <AutoBreadcrumbs />
      <PageHeader eyebrow="Governance" title="Board slides" description={description} />
      <BoardSlidesBuilder />
    </div>
  );
}
