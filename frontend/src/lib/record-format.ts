export interface Person {
  id: number;
  firstName: string;
  lastName: string;
}

export const nameOf = (
  person?: Pick<Person, "firstName" | "lastName"> | null,
) => (person ? `${person.firstName} ${person.lastName}` : "—");

export const stamp = (date?: string | null) => (date ? date.slice(0, 10) : "—");

export function formatStatus(status: string) {
  return status
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (char) => char.toUpperCase());
}
