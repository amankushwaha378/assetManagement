import { ToggleGroup } from "radix-ui";
import type { UseFormReturn } from "react-hook-form";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { assetConditions } from "@/lib/asset-records";
import { formatStatus } from "@/lib/record-format";
import { cn } from "@/lib/utils";
import { initialStatuses, type Registration } from "../../lib/inventory.schema";

const statusLabels = { AVAILABLE: "Available", UNDER_REPAIR: "Under Repair" };
const conditionChoices = assetConditions.map((condition) => ({
  value: condition,
  label: formatStatus(condition),
}));
const statusColors = {
  AVAILABLE: "text-[var(--dash-available)]",
  UNDER_REPAIR: "text-[var(--dash-warning)]",
};

export function StatusFields({
  form,
  sectionId,
  status,
}: {
  form: UseFormReturn<Registration>;
  sectionId: string;
  status?: Registration["status"];
}) {
  const { isSubmitting } = form.formState;

  return (
    <fieldset
      aria-labelledby={`${sectionId}-state`}
      disabled={isSubmitting}
      className="grid min-w-0 gap-3 border-t py-4"
    >
      <h3 id={`${sectionId}-state`} className="text-sm font-semibold tracking-tight">
        Condition &amp; status
      </h3>
      <div className="grid items-start gap-3 @min-[30rem]/register:grid-cols-2">
        <FormField
          control={form.control}
          name="condition"
          label="Physical condition"
          type="select"
          options={conditionChoices}
          disabled={isSubmitting}
        />
        <div className="grid min-w-0 gap-1.5">
          <Label id={`${sectionId}-initial-status`}>
            Initial status
          </Label>
          <ToggleGroup.Root
            type="single"
            aria-labelledby={`${sectionId}-initial-status`}
            value={status}
            className="grid min-w-0 grid-cols-2 gap-1 rounded-md border border-input bg-muted/60 p-0.5"
            aria-describedby={
              status === "UNDER_REPAIR"
                ? `${sectionId}-repair-note`
                : undefined
            }
            onValueChange={(value) => {
              if (value)
                form.setValue(
                  "status",
                  value as Registration["status"],
                  { shouldValidate: true },
                );
            }}
          >
            {initialStatuses.map((status) => (
              <ToggleGroup.Item key={status} value={status} asChild>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-auto min-h-[2.125rem] min-w-0 gap-1.5 rounded-sm px-1.5 whitespace-normal text-muted-foreground data-[state=on]:border-border data-[state=on]:bg-background data-[state=on]:font-semibold data-[state=on]:text-foreground data-[state=on]:shadow-xs pointer-coarse:min-h-11"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 shrink-0 rounded-full bg-current",
                      statusColors[status],
                    )}
                  />
                  {statusLabels[status]}
                </Button>
              </ToggleGroup.Item>
            ))}
          </ToggleGroup.Root>
        </div>
      </div>
    </fieldset>
  );
}
