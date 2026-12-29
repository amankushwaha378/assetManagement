import { CheckCircle2, Sparkles } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import type { useRegistrationOptions } from "@/hooks/use-inventory";
import type { Registration } from "../../lib/inventory.schema";
import { RegisterInput } from "./input";

type Option = { value: string; label: string };

export function IdentityFields({
  form,
  sectionId,
  inventory,
  serialReady,
  categoryId,
  catalogs: { categories, models, departments },
  categoryChoices,
  modelChoices,
  departmentChoices,
}: {
  form: UseFormReturn<Registration>;
  sectionId: string;
  inventory: boolean;
  serialReady: boolean;
  categoryId: string;
  catalogs: ReturnType<typeof useRegistrationOptions>;
  categoryChoices: Option[];
  modelChoices: Option[];
  departmentChoices: Option[];
}) {
  const { errors, isSubmitting } = form.formState;

  function generateTag() {
    const [number] = crypto.getRandomValues(new Uint32Array(1));
    form.setValue(
      "assetTag",
      `AST-${number.toString(16).padStart(8, "0").toUpperCase()}`,
      { shouldValidate: true },
    );
  }

  return (
    <fieldset
      aria-labelledby={`${sectionId}-identity`}
      disabled={isSubmitting}
      className="grid min-w-0 gap-3 py-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={`${sectionId}-identity`} className="text-sm font-semibold tracking-tight">
          Asset details
        </h3>
        <span className="text-xs text-muted-foreground">
          <span className="text-destructive">*</span> Required
        </span>
      </div>
      <div className="grid items-start gap-3 @min-[30rem]/register:grid-cols-2">
        <RegisterInput
          label="Asset tag"
          registration={form.register("assetTag")}
          error={errors.assetTag?.message}
          required
          placeholder="e.g. AST-05418"
          disabled={isSubmitting}
          action={
            <Button
              type="button"
              variant="secondary"
              size="xs"
              className="shrink-0"
              disabled={isSubmitting}
              onClick={generateTag}
              aria-label="Generate asset tag"
            >
              <Sparkles data-icon="inline-start" />
              Generate
            </Button>
          }
        />
        <RegisterInput
          label="Serial number"
          registration={form.register("serialNumber")}
          error={errors.serialNumber?.message}
          required
          placeholder="e.g. C02ZK19LMD6R"
          disabled={isSubmitting}
          action={
            serialReady ? (
              <CheckCircle2
                className="me-1 size-4 text-[var(--dash-available)]"
                aria-hidden="true"
              />
            ) : undefined
          }
        />
        <FormField
          control={form.control}
          name="categoryId"
          label="Asset category"
          type="select"
          required
          options={categoryChoices}
          onSelect={() =>
            form.setValue("modelId", "", { shouldValidate: true })
          }
          placeholder={
            categories.isPending
              ? "Loading categories."
              : "Select a category"
          }
          disabled={isSubmitting || !categories.isSuccess}
        />
        <FormField
          control={form.control}
          name="modelId"
          label="Asset model"
          type="select"
          required
          wrapSelectLabel
          options={modelChoices}
          placeholder={
            !categoryId
              ? "Select a category first"
              : models.isPending
                ? "Loading models."
                : modelChoices.length
                  ? "Select a model"
                  : "No models in this category"
          }
          disabled={
            isSubmitting ||
            !categoryId ||
            !models.isSuccess ||
            !modelChoices.length
          }
        />
        <FormField
          control={form.control}
          name="departmentId"
          label="Department"
          type="select"
          required={inventory}
          wrapSelectLabel
          options={
            inventory
              ? departmentChoices
              : [
                  { value: "pool", label: "Unassigned / Pool" },
                  ...departmentChoices,
                ]
          }
          resetValue={inventory ? "" : "pool"}
          placeholder={
            departments.isPending
              ? "Loading departments…"
              : inventory
                ? "Select a department"
                : "Unassigned / Pool"
          }
          disabled={isSubmitting || !departments.isSuccess}
        />
      </div>
    </fieldset>
  );
}
