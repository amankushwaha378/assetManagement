export type Row = { id: number } & Record<string, unknown>;

export function textValue(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : "—";
}
