/**
 * The person a typed name means: their id, null when it's blank, undefined when nobody has that name
 * (so a form can ask for one from the list instead of saving no owner).
 */
export function typedPersonId(
  people: { id: string; name: string }[],
  name: string,
): string | null | undefined {
  const typed = name.trim();
  return typed ? people.find((person) => person.name === typed)?.id : null;
}

export const PICK_OWNER = "Choose an owner from the people list, or leave it blank.";
