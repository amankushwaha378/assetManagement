import {
  AlertTriangle, ArrowLeftRight, BadgeCheck, Bell, ClipboardList, Clock, PackageCheck, RotateCcw,
  Wrench, type LucideIcon,
} from "lucide-react";
import { formatStatus } from "@/lib/record-format";
import type { NotificationType, StatusTone, TypeFilter } from "./notifications.types";

export const typeMeta: Record<
  NotificationType,
  { icon: LucideIcon; tone: StatusTone; surface: string }
> = {
  REQUEST: {
    icon: ClipboardList,
    tone: "info",
    surface:
      "bg-[var(--info-surface)] text-[var(--info-text)] border-[var(--dash-info-border)]",
  },
  APPROVAL: {
    icon: BadgeCheck,
    tone: "positive",
    surface:
      "bg-[var(--positive-surface)] text-[var(--positive-text)] border-transparent",
  },
  ASSIGNMENT: {
    icon: PackageCheck,
    tone: "info",
    surface:
      "bg-[var(--info-surface)] text-[var(--info-text)] border-[var(--dash-info-border)]",
  },
  RETURN: {
    icon: RotateCcw,
    tone: "warning",
    surface:
      "bg-[var(--warning-surface)] text-[var(--warning-text)] border-[var(--dash-warning-border)]",
  },
  DAMAGE: {
    icon: AlertTriangle,
    tone: "danger",
    surface:
      "bg-[var(--danger-surface)] text-[var(--danger-text)] border-transparent",
  },
  MAINTENANCE: {
    icon: Wrench,
    tone: "warning",
    surface:
      "bg-[var(--warning-surface)] text-[var(--warning-text)] border-[var(--dash-warning-border)]",
  },
  TRANSFER: {
    icon: ArrowLeftRight,
    tone: "info",
    surface:
      "bg-[var(--info-surface)] text-[var(--info-text)] border-[var(--dash-info-border)]",
  },
  REMINDER: {
    icon: Clock,
    tone: "warning",
    surface:
      "bg-[var(--warning-surface)] text-[var(--warning-text)] border-[var(--dash-warning-border)]",
  },
  SYSTEM: {
    icon: Bell,
    tone: "neutral",
    surface: "bg-muted text-muted-foreground border-border",
  },
};

export const typeOptions: ReadonlyArray<{ value: TypeFilter; label: string }> = [
  { value: "ALL", label: "All" },
  ...(Object.keys(typeMeta) as NotificationType[]).map((type) => ({
    value: type,
    label: formatStatus(type),
  })),
];

export const shortDateTime = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatRelativeTime(iso: string): string {
  const timestamp = new Date(iso).getTime();
  if (Number.isNaN(timestamp)) return "";
  const diffSeconds = Math.round((timestamp - Date.now()) / 1000);
  const absSeconds = Math.abs(diffSeconds);

  if (absSeconds < 60) return "Just now";
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (absSeconds < 3600)
    return rtf.format(Math.round(diffSeconds / 60), "minute");
  if (absSeconds < 86_400)
    return rtf.format(Math.round(diffSeconds / 3600), "hour");
  if (absSeconds < 604_800)
    return rtf.format(Math.round(diffSeconds / 86_400), "day");
  return shortDateTime.format(new Date(timestamp));
}
