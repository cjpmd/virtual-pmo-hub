// A labelled control in a dialog. The label wraps its control, so clicking it focuses the field and
// screen readers name it.
import type { ReactNode } from "react";

export const nativeSelect = "h-9 w-full rounded-md border bg-background px-3 text-sm";

export function FormRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

/** What stopped a form being saved, read out as it appears. */
export function FormProblem({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {children}
    </p>
  );
}
