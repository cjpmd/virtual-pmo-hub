import { AutoBreadcrumbs } from "@/components/section-nav";
import { createFileRoute } from "@tanstack/react-router";
import { PeopleDirectory } from "@/components/people-directory";
import { PageHeader } from "@/components/pmo-ui";
export const Route = createFileRoute("/resources/people")({
  head: () => ({
    meta: [
      { title: "People — ORMO PMO" },
      {
        name: "description",
        content: "Everyone named on your work, including people without an ORMO login.",
      },
      { property: "og:title", content: "People — ORMO PMO" },
      {
        property: "og:description",
        content: "Everyone named on your work, including people without an ORMO login.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return (
    <div className="space-y-6">
      <AutoBreadcrumbs />
      <PageHeader
        eyebrow="Portfolio capacity"
        title="People"
        description="Everyone your projects name: members who sign in, and people who don't need a login."
      />
      <PeopleDirectory />
    </div>
  );
}
