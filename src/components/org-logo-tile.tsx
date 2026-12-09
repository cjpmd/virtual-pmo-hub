import type { LogoBackground } from "@/data/settings-types";
import { cn } from "@/lib/utils";

/**
 * The organisation's mark in the menu rail and Settings preview. Without a logo it shows the
 * initials on the brand colour. With one, the background is the organisation's choice: a white
 * tile (default; most logos are made for white), none (the logo straight on the background), or
 * the brand colour, which hides a logo drawn in that colour.
 */
export function OrgLogoTile({
  logoUrl,
  initials,
  background,
  size = "sm",
  alt = "",
}: {
  logoUrl: string;
  initials: string;
  background: LogoBackground;
  size?: "sm" | "md";
  alt?: string;
}) {
  const box = size === "md" ? "size-11" : "size-8";
  const image = size === "md" ? "size-9" : "size-7";
  if (!logoUrl)
    return (
      <span
        className={cn(
          "grid shrink-0 place-items-center rounded-md bg-pmo-accent text-xs font-bold text-pmo-bg",
          box,
        )}
      >
        {initials}
      </span>
    );
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-md",
        box,
        background === "white" && "border border-black/10 bg-white",
        background === "brand" && "bg-pmo-accent",
      )}
    >
      <img src={logoUrl} alt={alt} className={cn("rounded object-contain", image)} />
    </span>
  );
}
