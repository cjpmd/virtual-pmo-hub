// GL-31: Projects › Shared with me. Projects the person sees only through a share, with the
// workspace they belong to and the access given. They stay out of the Projects board and its totals.
import { Link } from "@tanstack/react-router";
import { Share2 } from "lucide-react";
import { HealthPill } from "@/components/health-pill";
import { useFormat } from "@/lib/format";
import type { Database } from "@/integrations/supabase/types";

type Enums = Database["public"]["Enums"];
import { projectStateLabel, toHealth } from "@/services/labels";
import { accessLabel, type SharedProject } from "@/services/project-sharing";

export function SharedWithMe({ projects }: { projects: SharedProject[] }) {
  const format = useFormat();
  if (!projects.length) return null;
  return (
    <section aria-labelledby="shared-with-me" className="space-y-3">
      <div>
        <h2 id="shared-with-me" className="flex items-center gap-2 text-lg font-semibold">
          <Share2 className="size-4" />
          Shared with me
        </h2>
        <p className="text-sm text-muted-foreground">
          Projects from other workspaces that have been shared with you or your workspace. They
          aren't counted in the totals above.
        </p>
      </div>
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-table-head text-xs text-muted-foreground">
            <tr>
              <th className="h-10 px-3 font-semibold">Project</th>
              <th className="px-3 font-semibold">Workspace</th>
              <th className="px-3 font-semibold">Health</th>
              <th className="px-3 font-semibold">Your access</th>
              <th className="px-3 font-semibold">Shared</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => {
              const state =
                projectStateLabel[project.state as Enums["project_state"]] ?? project.state;
              return (
                <tr key={project.projectId} className="border-t">
                  <td className="px-3 py-2.5">
                    <Link
                      to="/portfolio/projects/$projectCode"
                      params={{ projectCode: project.code }}
                      className="font-medium text-primary hover:underline"
                    >
                      {project.name}
                    </Link>
                    <span className="ml-2 font-mono text-xs text-muted-foreground">
                      {project.code}
                    </span>
                    <span className="ml-2 text-xs text-muted-foreground">{state}</span>
                  </td>
                  <td className="px-3 py-2.5">{project.homeWorkspaceName}</td>
                  <td className="px-3 py-2.5">
                    <HealthPill
                      health={toHealth(project.overall as Enums["health"] | null)}
                      closed={state === "Closed"}
                    />
                  </td>
                  <td className="px-3 py-2.5">{accessLabel(project.access)}</td>
                  <td className="px-3 py-2.5 text-muted-foreground">
                    {project.sharedBy}, {format.date(project.sharedAt.slice(0, 10))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
