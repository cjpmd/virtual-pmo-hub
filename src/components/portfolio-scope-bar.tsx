// The portfolio a list page is showing, with the same picker as Portfolio › Overview (the choice
// is shared). Hidden when the organisation has only one portfolio.
import { useCurrentPortfolio } from "@/hooks/use-current-portfolio";
import { useWorkspaces } from "@/hooks/use-workspaces";
import { cn } from "@/lib/utils";

export function PortfolioScopeBar({
  what = "records",
  className,
}: {
  /** What the page lists, for the sentence: "Showing projects in". */
  what?: string;
  className?: string;
}) {
  const { portfolio, portfolios, select } = useCurrentPortfolio();
  const workspaces = useWorkspaces().data ?? [];
  const items = portfolios.data ?? [];
  if (!portfolio || items.length < 2) return null;
  const workspaceName = (id: string) => workspaces.find((w) => w.id === id)?.name;
  const archived = new Set(workspaces.filter((w) => w.archivedAt).map((w) => w.id));
  const manyWorkspaces = new Set(items.map((item) => item.workspaceId)).size > 1;
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-md border border-border/70 bg-muted/30 px-3 py-2 text-sm",
        className,
      )}
      data-testid="portfolio-scope"
    >
      <label htmlFor="portfolio-scope-select" className="text-muted-foreground">
        Showing {what} in
      </label>
      <select
        id="portfolio-scope-select"
        className="h-8 min-w-0 max-w-full rounded-md border border-input bg-background px-2 text-sm font-medium"
        value={portfolio.id}
        onChange={(event) => select(event.target.value)}
      >
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
            {manyWorkspaces && workspaceName(item.workspaceId)
              ? ` · ${workspaceName(item.workspaceId)}`
              : ""}
            {archived.has(item.workspaceId) ? " (archived workspace)" : ""}
          </option>
        ))}
      </select>
    </div>
  );
}
