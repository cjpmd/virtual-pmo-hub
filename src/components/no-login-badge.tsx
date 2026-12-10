// GL-30: marks a person who is named on work in ORMO but doesn't sign in.
import { cn } from "@/lib/utils";

export function NoLoginBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-dashed px-2 py-0.5 text-[11px] font-medium text-muted-foreground",
        className,
      )}
      title="Named on work in ORMO, but doesn't sign in"
    >
      No ORMO login
    </span>
  );
}
