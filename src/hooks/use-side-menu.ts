import { useEffect, useRef } from "react";

/**
 * A page with a side menu whose items are sibling routes (Settings). The router keeps the scroll
 * position when moving between them (lib/scroll.ts SIDE_MENU_LAYOUTS); this hook then:
 * - keeps the selected item visible inside the menu's own scroll (only that box scrolls), and
 * - after a change of item, scrolls the page only when the top of the content is off-screen,
 *   bringing it to just below the sticky top bar (the element's scroll-margin-top). Mark the
 *   current menu item with data-current="true".
 */
export function useSideMenu(active: string) {
  const menuRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    const menu = menuRef.current;
    const item = menu?.querySelector<HTMLElement>('[data-current="true"]');
    if (menu && item && menu.scrollHeight > menu.clientHeight) {
      const box = menu.getBoundingClientRect();
      const row = item.getBoundingClientRect();
      if (row.top < box.top) menu.scrollTop -= box.top - row.top + 8;
      else if (row.bottom > box.bottom) menu.scrollTop += row.bottom - box.bottom + 8;
    }
    if (first.current) {
      first.current = false;
      return;
    }
    const content = contentRef.current;
    if (!content) return;
    const top = content.getBoundingClientRect().top;
    const margin = parseFloat(getComputedStyle(content).scrollMarginTop) || 0;
    // Off-screen above (under the top bar) or below the fold (the menu stacked above it on a
    // phone): bring the top of the new section into view. Otherwise leave the page alone.
    if (top < margin - 1 || top > window.innerHeight - 96)
      content.scrollIntoView({ block: "start" });
  }, [active]);
  return { menuRef, contentRef };
}
