import { cn } from "@/lib/utils";

export function DashStatus({ label, tone, uppercase }: {
  label: string;
  tone: "warning" | "info" | "positive" | "neutral" | "danger";
  uppercase?: boolean;
}) {
  return <span className={cn("dash-chip", `dash-chip-${tone}`, uppercase && "uppercase")}>{label}</span>;
}
