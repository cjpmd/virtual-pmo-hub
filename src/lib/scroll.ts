/**
 * Layouts whose side menu links to sibling routes (/settings/<section>). Moving between those
 * siblings is in-page navigation: the menu stays put and the page keeps its scroll position
 * (hooks/use-side-menu.ts brings the new section's top into view only when it is off-screen).
 */
export const SIDE_MENU_LAYOUTS = ["/settings"] as const;

const clean = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);

/** The side-menu layout a path is a direct child of, if any. */
const sideMenuLayout = (path: string) =>
  SIDE_MENU_LAYOUTS.find((layout) => {
    const rest = path.startsWith(`${layout}/`) ? path.slice(layout.length + 1) : null;
    return rest !== null && rest.length > 0 && !rest.includes("/");
  });

/**
 * Whether a navigation goes to a different page, so the window should start at the top. Only the
 * pathname counts: search params (tabs, filters, view toggles, period selectors) and the hash
 * stay on the same page, and so does a move between sibling routes of a side-menu layout. A
 * trailing slash makes no difference.
 */
export function isNewPage(fromPathname: string, toPathname: string) {
  const from = clean(fromPathname);
  const to = clean(toPathname);
  if (from === to) return false;
  const layout = sideMenuLayout(from);
  return !(layout && layout === sideMenuLayout(to));
}
