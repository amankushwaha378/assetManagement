import { formatStatus } from "@/lib/record-format";

const legacyStatuses = new Set([
  "AVAILABLE",
  "ASSIGNED",
  "RESERVED",
  "UNDER_REPAIR",
  "LOST",
  "RETIRED",
]);
const missingValue = "No value recorded";

function readValues(value: unknown): Record<string, unknown> {
  if (value == null) return {};
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed || trimmed === "[object Object]") return {};
    if (legacyStatuses.has(trimmed)) return { status: trimmed };
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (parsed && typeof parsed === "object") return readValues(parsed);
      } catch {
        // Preserve legacy text that happens to start with a brace or bracket.
      }
    }
    return { value };
  }
  if (typeof value === "object" && !Array.isArray(value))
    return Object.fromEntries(Object.entries(value));
  return { value };
}

function formatValue(value: unknown, key: string): string {
  if (value == null || value === "") return "Not set";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (
    typeof value === "string" &&
    /(?:status|condition|outcome)$/i.test(key) &&
    /^[A-Z][A-Z_]*$/.test(value)
  ) {
    return formatStatus(value);
  }
  if (Array.isArray(value))
    return (
      value.map((item: unknown) => formatValue(item, key)).join(", ") || "None"
    );
  if (typeof value === "object") {
    return (
      Object.entries(value)
        .map(
          ([field, entry]) =>
            `${fieldLabel(field)}: ${formatValue(entry, field)}`,
        )
        .join(" · ") || "None"
    );
  }
  return String(value);
}

function fieldLabel(key: string) {
  return key
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (char) => char.toUpperCase())
    .replace(/\bid\b/gi, "ID");
}

export function auditChanges(event: {
  oldValue?: unknown;
  newValue?: unknown;
}) {
  const before = readValues(event.oldValue);
  const after = readValues(event.newValue);
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].map(
    (key) => ({
      key,
      label: fieldLabel(key),
      before: Object.hasOwn(before, key)
        ? formatValue(before[key], key)
        : undefined,
      after: Object.hasOwn(after, key)
        ? formatValue(after[key], key)
        : undefined,
    }),
  );
}

export function formatAuditChange(
  change: ReturnType<typeof auditChanges>[number],
) {
  const { key, label, before, after } = change;
  const values =
    before === undefined && after !== undefined
      ? after
      : `${before ?? missingValue} → ${after ?? missingValue}`;
  return key === "value" ? values : `${label}: ${values}`;
}
