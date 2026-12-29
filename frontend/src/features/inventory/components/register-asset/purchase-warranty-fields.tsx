import { addYears, format, isValid, parseISO } from "date-fns";
import type { UseFormReturn } from "react-hook-form";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import type { Registration } from "../../lib/inventory.schema";
import { RegisterInput } from "./input";

export function PurchaseWarrantyFields({
  form,
  sectionId,
}: {
  form: UseFormReturn<Registration>;
  sectionId: string;
}) {
  const { errors, isSubmitting } = form.formState;

  function setWarranty(years: number) {
    const purchaseDate = parseISO(form.getValues("purchaseDate"));
    const start = isValid(purchaseDate) ? purchaseDate : new Date();
    form.setValue(
      "warrantyExpiry",
      format(addYears(start, years), "yyyy-MM-dd"),
      { shouldDirty: true, shouldValidate: true },
    );
  }

  return (
    <fieldset
      aria-labelledby={`${sectionId}-acquisition`}
      disabled={isSubmitting}
      className="grid min-w-0 gap-3 border-t py-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id={`${sectionId}-acquisition`}
          className="text-sm font-semibold tracking-tight"
        >
          Purchase &amp; warranty
        </h3>
        <span className="text-xs text-muted-foreground">
          Optional
        </span>
      </div>
      <div className="grid items-start gap-3 @min-[30rem]/register:grid-cols-2">
        <FormField
          control={form.control}
          name="purchaseDate"
          label="Purchase date"
          type="date"
          todayLimit="max"
          disabled={isSubmitting}
        />
        <RegisterInput
          label="Purchase cost"
          registration={form.register("purchaseCost")}
          error={errors.purchaseCost?.message}
          placeholder="2,499.00"
          money
          disabled={isSubmitting}
        />
      </div>
      <div className="grid min-w-0 items-end gap-2 @min-[25rem]/register:grid-cols-2 @min-[30rem]/register:gap-3">
        <FormField
          control={form.control}
          name="warrantyExpiry"
          label="Warranty expiry"
          type="date"
          clearable
          disabled={isSubmitting}
        />
        <div
          role="group"
          aria-label="Warranty presets"
          className="flex min-w-0 flex-wrap items-center gap-1.5 @min-[25rem]/register:min-h-10 pointer-coarse:min-h-11"
        >
          {[1, 3].map((years) => (
            <Button
              key={years}
              type="button"
              size="sm"
              variant="outline"
              className="pointer-coarse:min-h-11"
              title="Uses the purchase date, or today when it's blank"
              aria-label={`Set ${years}-year warranty`}
              onClick={() => setWarranty(years)}
            >
              +{years} {years === 1 ? "year" : "years"}
            </Button>
          ))}
        </div>
      </div>
    </fieldset>
  );
}
