// "Issue task" for the organisation-wide screens. Hidden from people who can't add tasks to any
// project; disabled, with the reason, while the organisation is read-only. Project pages decide
// from the project's own permissions instead.
import { ListPlus } from "lucide-react";
import { openIssueTask } from "@/components/issue-task-sheet";
import { ReadOnlyTip } from "@/components/org-access-banner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useOrgWritable } from "@/hooks/use-org-access";
import { useCanIssueTasks } from "@/hooks/use-project-sharing";

export function IssueTaskButton({ variant }: Pick<ButtonProps, "variant">) {
  const canIssue = useCanIssueTasks();
  const writable = useOrgWritable();
  if (!canIssue) return null;
  return (
    <ReadOnlyTip readOnly={!writable}>
      <Button variant={variant} disabled={!writable} onClick={() => openIssueTask()}>
        <ListPlus />
        Issue task
      </Button>
    </ReadOnlyTip>
  );
}
