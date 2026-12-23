type AuditSnapshot = Record<string, string | number | boolean | null>;

export function auditReference(
  record: { id: number; name: string } | null | undefined,
) {
  return record ? `${record.name} (#${record.id})` : null;
}

export function auditValues(before: AuditSnapshot, after: AuditSnapshot) {
  const changed = Object.keys(after).filter(
    (key) => before[key] !== after[key],
  );
  if (!changed.length) return undefined;

  const previous = changed.filter((key) => Object.hasOwn(before, key));
  return {
    oldValue: previous.length
      ? JSON.stringify(
          Object.fromEntries(previous.map((key) => [key, before[key]])),
        )
      : null,
    newValue: JSON.stringify(
      Object.fromEntries(changed.map((key) => [key, after[key]])),
    ),
  };
}
