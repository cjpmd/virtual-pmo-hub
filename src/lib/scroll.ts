/**
 * Whether a navigation goes to a different page, so the window should start at the top. Only the
 * pathname counts: search params (tabs, filters, view toggles, period selectors) and the hash
 * stay on the same page. A trailing slash makes no difference.
 */
export function isNewPage(fromPathname: string, toPathname: string) {
  const clean = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);
  return clean(fromPathname) !== clean(toPathname);
}
