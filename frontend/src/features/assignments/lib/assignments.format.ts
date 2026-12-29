import type { AssignmentRow } from "./assignments.types";

export function assignmentCode(id: number) {
  return `ASN-${id}`;
}

export function isAssignmentOverdue(row: AssignmentRow, today: string) {
  return !row.returnedAt && Boolean(row.expectedReturnDate && row.expectedReturnDate < today);
}
