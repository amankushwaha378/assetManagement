export const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const statusTones = {
  AVAILABLE: "positive",
  ASSIGNED: "info",
  UNDER_REPAIR: "warning",
  RETIRED: "neutral",
  LOST: "danger",
  NEW: "positive",
  GOOD: "positive",
  FAIR: "warning",
  DAMAGED: "danger",
  NON_FUNCTIONAL: "danger",
} as const;
export const currentTone = (status: string) =>
  statusTones[status as keyof typeof statusTones] ?? "neutral";
