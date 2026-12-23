import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SlidersHorizontal } from "lucide-react";
import { ErrorState } from "@/components/common/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { inventoryFacetsQuery } from "@/features/inventory/api/inventory";
import { errorMessage } from "@/lib/api";
import { formatStatus } from "@/lib/record-format";
import { assetConditions } from "@/services/assets";

export type InventoryFacets = {
  categoryId: string;
  condition: string;
  departmentId: string;
  warranty: string;
};

const emptyFacets: InventoryFacets = {
  categoryId: "",
  condition: "",
  departmentId: "",
  warranty: "",
};
const conditions = assetConditions.map((value) => ({
  value,
  label: formatStatus(value),
}));
const warranties = [
  { value: "COVERED", label: "Under warranty" },
  { value: "EXPIRING_30_DAYS", label: "Expiring within 30 days" },
  { value: "ACTIVE", label: "Active (>90 days)" },
  { value: "EXPIRING_SOON", label: "Expiring within 90 days" },
  { value: "EXPIRED", label: "Expired" },
  { value: "NONE", label: "No warranty" },
];

export function InventoryFilterPopover({
  filters,
  onApply,
}: {
  filters: InventoryFacets;
  onApply: (draft: InventoryFacets) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(filters);
  const catalogs = useQuery({ ...inventoryFacetsQuery, enabled: open });
  const fields: {
    key: keyof InventoryFacets;
    label: string;
    any: string;
    options: { value: string; label: string }[] | undefined;
    catalog?: boolean;
  }[] = [
    {
      key: "categoryId",
      label: "Category",
      any: "All categories",
      options: catalogs.data?.categories,
      catalog: true,
    },
    {
      key: "condition",
      label: "Condition",
      any: "Any condition",
      options: conditions,
    },
    {
      key: "departmentId",
      label: "Department",
      any: "All departments",
      options: catalogs.data?.departments,
      catalog: true,
    },
    {
      key: "warranty",
      label: "Warranty",
      any: "Any warranty status",
      options: warranties,
    },
  ];
  const activeCount = fields.filter(({ key }) => filters[key]).length;
  const changed = fields.some(({ key }) => draft[key] !== filters[key]);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(filters);
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={activeCount ? "secondary" : "outline"}
          className="shrink-0 pointer-coarse:min-h-11"
        >
          <SlidersHorizontal data-icon="inline-start" aria-hidden />
          Filters
          {activeCount > 0 && (
            <Badge variant="info" className="min-w-5 px-1 tabular-nums">
              {activeCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={12}
        aria-label="Inventory filters"
        className="responsive-workflow-dialog max-h-(--radix-popover-content-available-height) w-96 max-w-[calc(100vw-1.5rem)] gap-0 overflow-hidden p-0"
      >
        <PopoverHeader className="shrink-0 border-b px-3 py-2.5">
          <PopoverTitle>Inventory filters</PopoverTitle>
        </PopoverHeader>
        <div className="grid min-h-0 min-w-0 flex-1 gap-3 overflow-y-auto p-3 min-[22rem]:grid-cols-2">
          {fields.map(({ key, label, any, options, catalog }) => {
            const loading = catalog && catalogs.isPending;
            return (
              <div className="grid min-w-0 gap-1.5" key={key}>
                <Label htmlFor={`inventory-filter-${key}`}>{label}</Label>
                <Select
                  value={draft[key] || "all"}
                  onValueChange={(value) =>
                    setDraft((previous) => ({
                      ...previous,
                      [key]: value === "all" ? "" : value,
                    }))
                  }
                >
                  <SelectTrigger
                    id={`inventory-filter-${key}`}
                    className="h-9 bg-card text-start"
                    disabled={loading}
                  >
                    <SelectValue placeholder={any} />
                  </SelectTrigger>
                  <SelectContent
                    position="popper"
                    align="start"
                    className="max-w-(--radix-select-content-available-width)"
                  >
                    <SelectItem value="all">{any}</SelectItem>
                    {draft[key] &&
                      !options?.some(({ value }) => value === draft[key]) && (
                        <SelectItem value={draft[key]} disabled>
                          {loading ? "Loading…" : "Unavailable selection"}
                        </SelectItem>
                      )}
                    {options?.map(({ value, label: optionLabel }) => (
                      <SelectItem key={value} value={value}>
                        {optionLabel}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            );
          })}
          {catalogs.isError && (
            <div className="col-span-full">
              <ErrorState
                message={errorMessage(catalogs.error)}
                retry={() => void catalogs.refetch()}
              />
            </div>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t bg-muted/25 px-3 py-2">
          <Button
            type="button"
            variant="ghost"
            disabled={!fields.some(({ key }) => draft[key])}
            onClick={() => setDraft(emptyFacets)}
          >
            Clear filters
          </Button>
          <Button
            type="button"
            disabled={!changed}
            onClick={() => {
              onApply(draft);
              setOpen(false);
            }}
          >
            Apply filters
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
