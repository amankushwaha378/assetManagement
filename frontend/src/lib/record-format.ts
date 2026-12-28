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

const roleLabels: Record<string, string> = {
  ADMIN: "Admin",
  ASSET_MANAGER: "Asset Manager",
  MANAGER: "Manager",
  TECHNICIAN: "Technician",
  EMPLOYEE: "Employee",
};

export const roleLabel = (role: string) => roleLabels[role] ?? formatStatus(role);

export const shortDate = (date: string) =>
  new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date.length === 10 ? `${date}T00:00:00` : date));
