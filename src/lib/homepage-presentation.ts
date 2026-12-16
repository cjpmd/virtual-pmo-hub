/** A saved-session hint controls presentation only; Supabase still owns authentication. */
export function homepageNeedsSplash(
  readSavedSession: () => string | null,
  framed: boolean,
): boolean {
  // A frame may restore a session from the editor broker rather than local storage.
  if (framed) return true;
  try {
    return readSavedSession() !== null;
  } catch {
    return true;
  }
}

/** Uses the same default key convention as the configured Supabase client. */
export function homepageSessionKey(supabaseUrl: string): string {
  return `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token`;
}

/** Runs in the head before any homepage content paints, not during React rendering. */
export function homepagePresentationScript(storageKey: string): string {
  return `document.documentElement.setAttribute("data-home-session", (${homepageNeedsSplash.toString()})(function () { return window.localStorage.getItem(${JSON.stringify(storageKey)}); }, window.parent !== window) ? "check" : "none");`;
}

export const homepageScreenshot = "/brand/site/shot-project-dark.png";
