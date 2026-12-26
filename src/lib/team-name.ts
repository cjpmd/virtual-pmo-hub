// GL-32: the new-team name rule on the join screen, matching private.assert_new_workspace_name.
/** Checks a new team name the way the database does (2–80 characters, not an existing name). */
export function newTeamNameProblem(
  name: string,
  existing: string[],
  teamWord = "team",
): string | null {
  const tidy = name.trim().replace(/\s+/g, " ");
  if (tidy.length < 2) return "Enter a team name of at least 2 characters.";
  if (tidy.length > 80) return "Keep the team name to 80 characters or fewer.";
  const match = existing.find((item) => item.toLowerCase() === tidy.toLowerCase());
  if (match)
    return `There's already a team called ${match}. Choose "Join an existing ${teamWord}" instead.`;
  return null;
}
