import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The overview's raised summary surface (portfolio and project overview): one white card holding
 * the summary strip, the progress chart and the signals rail, with a thin accent line along the
 * top edge. It is the only card on the page with a shadow; in dark mode it lifts by lightness.
 */
export function HeroPanel({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "relative overflow-hidden rounded-xl border border-pmo-line bg-pmo-hero font-geist [box-shadow:var(--pmo-hero-shadow)]",
        "before:absolute before:inset-x-0 before:top-0 before:z-10 before:h-[3px] before:bg-pmo-accent",
        className,
      )}
    >
      {children}
    </section>
  );
}
