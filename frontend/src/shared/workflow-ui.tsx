import { ScrollableTabs } from "@/components/ui/scrollable-tabs";
import type { ComponentType, ReactNode } from "react";
import { Tabs } from "radix-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DashStatus } from "@/shared/stitch-status";
import { formatStatus } from "@/lib/record-format";
import { cn } from "@/lib/utils";

export interface Named {
  id: number;
  name: string;
}
export interface AssetRef {
  id: number;
  assetTag: string;
  serialNumber: string;
  status: string;
  condition: string;
  model: { manufacturer: string; modelName: string };
}

export const modelOf = ({ model }: AssetRef) =>
  `${model.manufacturer} ${model.modelName}`;

export function WorkflowStatus({ status }: { status: string }) {
  const tones = {
    PENDING: "warning",
    IN_PROGRESS: "info",
    COMPLETED: "positive",
    CANCELLED: "neutral",
    UNDER_REVIEW: "info",
    RESOLVED: "positive",
    REJECTED: "danger",
    DAMAGE: "warning",
    LOSS: "danger",
  } as const;
  return (
    <DashStatus
      label={formatStatus(status)}
      tone={tones[status as keyof typeof tones] ?? "neutral"}
    />
  );
}

export function WorkflowHeader({
  title,
  description,
  children,
  compact = false,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
  compact?: boolean;
}) {
  return (
    <>
      <h1 className="sr-only">{title}</h1>
      {description && <p className="sr-only">{description}</p>}
      {children && (
        <div
          data-compact-workflow-actions={compact || undefined}
          className="flex min-w-0 flex-wrap items-center justify-end gap-2"
        >
          {children}
        </div>
      )}
    </>
  );
}

export function WorkflowFilter({
  label,
  value,
  onChange,
  options,
  resetValue = "",
  fieldLabel = label,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<{ value: string; label: string }>;
  resetValue?: string | null;
  fieldLabel?: string;
}) {
  const selected = options.find((option) => option.value === value);
  return (
    <Select
      value={selected ? `filter:${value}` : ""}
      onValueChange={(next) => onChange(next.slice("filter:".length))}
    >
      <SelectTrigger
        aria-label={label}
        title={selected ? `${fieldLabel}: ${selected.label}` : fieldLabel}
        wrapperSlot="workflow-filter"
        wrapperClassName="w-fit min-h-8 text-sm"
        className="min-h-[inherit] text-start text-[length:inherit]! *:data-[slot=select-value]:flex! *:data-[slot=select-value]:min-w-0"
        reset={
          resetValue !== null && value !== resetValue
            ? {
                label: `Reset ${label.toLowerCase()}`,
                onReset: () => onChange(resetValue),
              }
            : undefined
        }
      >
        <SelectValue placeholder={fieldLabel}>
          {selected && (
            <>
              <span className="shrink-0 text-foreground/75">{fieldLabel}:</span>
              <span className="min-w-0 truncate">{selected.label}</span>
            </>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent
        position="popper"
        align="start"
        className="max-w-(--radix-select-content-available-width)"
      >
        <SelectGroup>
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={`filter:${option.value}`}
              className="wrap-anywhere"
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export function WorkflowTabsList({
  label,
  items,
  compact = false,
}: {
  label: string;
  compact?: boolean;
  items: ReadonlyArray<{
    value: string;
    label: string;
    count?: number;
    icon?: ComponentType<{ className?: string }>;
  }>;
}) {
  return (
    <ScrollableTabs>
      <Tabs.List
        aria-label={label}
        data-compact-workflow-tabs={compact || undefined}
        className="workflow-tab-bar"
      >
        {items.map(({ value, label, count, icon: Icon }) => (
          <Tabs.Trigger key={value} value={value} className="workflow-tab">
            {Icon && <Icon className="size-4" aria-hidden />}
            {label}
            {count !== undefined && (
              <Badge
                variant="neutral"
                className={cn(
                  "tabular-nums",
                  compact && "hidden lg:inline-flex",
                )}
              >
                {count}
              </Badge>
            )}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
    </ScrollableTabs>
  );
}

export function WorkflowChips<T extends string>({
  label,
  value,
  change,
  items,
  segmented = false,
}: {
  label: string;
  value: T;
  change: (value: T) => void;
  items: { value: T; label: string; count?: number | string; color?: string }[];
  segmented?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "flex min-w-0 flex-wrap gap-2",
        segmented && "gap-0.5 rounded-md border bg-muted/60 p-0.5",
      )}
    >
      {items.map((item) => (
        <Button
          key={item.value}
          type="button"
          variant={segmented ? "ghost" : "filter"}
          className={
            segmented
              ? "text-xs text-muted-foreground aria-pressed:border-border aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs pointer-coarse:min-h-11"
              : undefined
          }
          aria-pressed={value === item.value}
          onClick={() => change(item.value)}
        >
          {item.color && (
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full"
              style={{ backgroundColor: item.color }}
            />
          )}
          {item.label}
          {item.count !== undefined && (
            <span className="font-mono text-[11px] font-normal tabular-nums">
              {item.count.toLocaleString()}
            </span>
          )}
        </Button>
      ))}
    </div>
  );
}
