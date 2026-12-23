import { DialogForm } from "@/components/forms/dialog-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addYears, format, isValid, parseISO } from "date-fns";
import {
  Archive,
  CheckCircle2,
  LoaderCircle,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { ToggleGroup } from "radix-ui";
import { useId, useState, type ReactNode } from "react";
import { useForm, useWatch, type UseFormRegisterReturn } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { dateWithTodayLimit } from "@/lib/calendar-date";
import { errorMessage } from "@/lib/api";
import { assetConditions } from "@/services/assets";
import { ErrorState } from "@/components/common/feedback";
import { FormField } from "@/components/forms/form-field";
import { RequiredMark } from "@/components/forms/required-mark";
import { useRecordMutation } from "@/shared/record-action";
import { useRecords, type Named } from "@/shared/workflow-ui";
import { formatStatus } from "@/lib/record-format";

const initialStatuses = ["AVAILABLE", "UNDER_REPAIR"] as const;
const statusLabels = { AVAILABLE: "Available", UNDER_REPAIR: "Under Repair" };
const conditionChoices = assetConditions.map((condition) => ({
  value: condition,
  label: formatStatus(condition),
}));
const statusColors = {
  AVAILABLE: "text-[var(--dash-available)]",
  UNDER_REPAIR: "text-[var(--dash-warning)]",
};
const identity = z
  .string()
  .trim()
  .min(3, "Enter at least 3 characters.")
  .max(100, "Enter at most 100 characters.");
const dateField = z.union([z.literal(""), z.iso.date()]);
const registration = z.object({
  assetTag: identity,
  serialNumber: identity,
  categoryId: z.string().min(1, "Choose an asset category."),
  modelId: z.string().min(1, "Choose an asset model."),
  departmentId: z.string(),
  condition: z.enum(assetConditions),
  status: z.enum(initialStatuses),
  purchaseDate: z.union([
    z.literal(""),
    dateWithTodayLimit("Purchase date", "max"),
  ]),
  warrantyExpiry: dateField,
  purchaseCost: z
    .string()
    .refine(
      (cost) =>
        cost === "" || (Number.isFinite(Number(cost)) && Number(cost) >= 0),
      "Enter a nonnegative amount.",
    ),
});
const inventoryRegistration = registration.extend({
  departmentId: z.string().min(1, "Choose a department."),
});
type Registration = z.infer<typeof registration>;
type Model = { id: number; manufacturer: string; modelName: string };
const defaults: Registration = {
  assetTag: "",
  serialNumber: "",
  categoryId: "",
  modelId: "",
  departmentId: "",
  condition: "NEW",
  status: "AVAILABLE",
  purchaseDate: "",
  warrantyExpiry: "",
  purchaseCost: "",
};

function RegisterInput({
  label,
  registration,
  error,
  placeholder,
  required,
  disabled,
  money,
  action,
}: {
  label: string;
  registration: UseFormRegisterReturn;
  error?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  money?: boolean;
  action?: ReactNode;
}) {
  const id = useId();
  return (
    <div
      className="grid min-w-0 gap-1.5"
      data-invalid={Boolean(error) || undefined}
    >
      <Label htmlFor={id}>
        {label}
        {required && <RequiredMark />}
      </Label>
      <div
        className={cn(
          "relative min-w-0",
          action &&
            "flex h-10 items-center gap-1.5 rounded-md border border-input bg-background pe-1.5 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30 pointer-coarse:h-12",
          action && error && "border-destructive",
        )}
      >
        {money && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-muted-foreground"
          >
            $
          </span>
        )}
        <Input
          {...registration}
          id={id}
          aria-required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          maxLength={money ? undefined : 100}
          type={money ? "number" : "text"}
          min={money ? 0 : undefined}
          step={money ? "0.01" : undefined}
          className={cn(
            "h-10 rounded-md bg-background font-mono text-sm dark:bg-background",
            money &&
              "ps-7 pe-12 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
            action &&
              "h-full min-w-0 flex-1 border-0 bg-transparent focus-visible:ring-0 aria-invalid:ring-0 dark:bg-transparent dark:aria-invalid:bg-transparent dark:aria-invalid:ring-0",
          )}
        />
        {money && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] text-muted-foreground"
          >
            USD
          </span>
        )}
        {action}
      </div>
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

const sectionHeading = "text-sm font-semibold tracking-tight";
const pairedFields = "grid items-start gap-3 @min-[30rem]/register:grid-cols-2";

export function RegisterAsset({
  inventory = false,
  secondary = false,
}: {
  inventory?: boolean;
  secondary?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const sectionId = useId();
  const form = useForm<Registration>({
    defaultValues: defaults,
    mode: "onChange",
    resolver: zodResolver(inventory ? inventoryRegistration : registration),
  });
  const mutation = useRecordMutation();
  const values = useWatch({ control: form.control });
  const { errors, isValid: formValid, isSubmitting } = form.formState;
  const categoryId = values.categoryId ?? "";
  const categories = useRecords<Named>("/categories", open);
  const models = useRecords<Model>("/models", open && Boolean(categoryId), {
    categoryId,
  });
  const departments = useRecords<Named>("/departments", open);
  const serialReady = identity.safeParse(values.serialNumber).success;
  const modelChoices = (models.data ?? []).map(
    ({ id, manufacturer, modelName }) => ({
      value: String(id),
      label: `${manufacturer} · ${modelName}`,
    }),
  );
  const categoryChoices = (categories.data ?? []).map(({ id, name }) => ({
    value: String(id),
    label: name,
  }));
  const departmentChoices = (departments.data ?? []).map(({ id, name }) => ({
    value: String(id),
    label: name,
  }));
  const requiredChecks = [
    identity.safeParse(values.assetTag).success,
    serialReady,
    categoryChoices.some(({ value }) => value === categoryId),
    modelChoices.some(({ value }) => value === values.modelId),
    ...(inventory
      ? [departmentChoices.some(({ value }) => value === values.departmentId)]
      : []),
  ];
  const complete = requiredChecks.filter(Boolean).length;
  const requiredComplete = complete === requiredChecks.length;
  const ready = requiredComplete && formValid;
  const catalogError = categories.error ?? models.error ?? departments.error;

  function close() {
    setOpen(false);
    form.reset();
    mutation.reset();
  }

  function generateTag() {
    const [number] = crypto.getRandomValues(new Uint32Array(1));
    form.setValue(
      "assetTag",
      `AST-${number.toString(16).padStart(8, "0").toUpperCase()}`,
      { shouldValidate: true },
    );
  }

  function setWarranty(years: number) {
    const purchaseDate = parseISO(form.getValues("purchaseDate"));
    const start = isValid(purchaseDate) ? purchaseDate : new Date();
    form.setValue(
      "warrantyExpiry",
      format(addYears(start, years), "yyyy-MM-dd"),
      { shouldValidate: true },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (isSubmitting) return;
        if (next) setOpen(true);
        else close();
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant={secondary ? "outline" : "default"}
          className="pointer-coarse:h-11"
        >
          <Plus data-icon="inline-start" />
          Register Asset
        </Button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="responsive-workflow-dialog max-w-[42rem] shadow-xl [--overlay-gutter:1rem] sm:[--overlay-gutter:1.5rem] [&>[data-slot=dialog-scroll]]:grid-rows-[auto_minmax(0,1fr)] [&>[data-slot=dialog-scroll]]:gap-0 [&>[data-slot=dialog-scroll]]:overflow-hidden [&>[data-slot=dialog-scroll]]:p-0"
      >
        <DialogHeader className="mx-0 flex-row items-center gap-3 bg-muted/40 px-[var(--overlay-gutter)] py-4 sm:py-5">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary sm:size-12">
            <Archive className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-xl font-semibold sm:text-2xl">
              Register asset
            </DialogTitle>
            <DialogDescription>
              Add a physical asset to inventory.
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="shrink-0 pointer-coarse:size-11"
              aria-label="Close"
              disabled={isSubmitting}
            >
              <X aria-hidden="true" />
            </Button>
          </DialogClose>
        </DialogHeader>
        {open && (
          <DialogForm
            noValidate
            className="grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_auto]"
            onSubmit={form.handleSubmit(async (fields) => {
              if (!requiredComplete || mutation.isPending) return;
              const {
                assetTag,
                serialNumber,
                modelId,
                departmentId,
                condition,
                status,
                purchaseDate,
                warrantyExpiry,
                purchaseCost,
              } = fields;
              const result = await mutation
                .mutateAsync({
                  endpoint: "/assets",
                  method: "POST",
                  body: {
                    assetTag: assetTag.toUpperCase(),
                    serialNumber,
                    modelId: Number(modelId),
                    condition,
                    status,
                    ...(departmentId &&
                      departmentId !== "pool" && {
                        departmentId: Number(departmentId),
                      }),
                    ...(purchaseDate && { purchaseDate }),
                    ...(warrantyExpiry && { warrantyExpiry }),
                    ...(purchaseCost !== "" && {
                      purchaseCost: Number(purchaseCost),
                    }),
                  },
                })
                .catch(() => undefined);
              if (!result) return;
              toast.success(result.message ?? "Asset registered");
              close();
            })}
          >
            <div className="@container/register min-h-0 overflow-y-auto overscroll-contain px-[var(--overlay-gutter)] scroll-py-4 [&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:min-h-10 [&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:rounded-md [&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:bg-background pointer-coarse:[&_input]:min-h-11 pointer-coarse:[&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:min-h-11">
              <fieldset
                aria-labelledby={`${sectionId}-identity`}
                disabled={isSubmitting}
                className="grid min-w-0 gap-3 py-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 id={`${sectionId}-identity`} className={sectionHeading}>
                    Asset details
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    <span className="text-destructive">*</span> Required
                  </span>
                </div>
                <div className={pairedFields}>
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

              <fieldset
                aria-labelledby={`${sectionId}-state`}
                disabled={isSubmitting}
                className="grid min-w-0 gap-3 border-t py-4"
              >
                <h3 id={`${sectionId}-state`} className={sectionHeading}>
                  Condition &amp; status
                </h3>
                <div className={pairedFields}>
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
                      value={values.status}
                      className="grid min-w-0 grid-cols-2 gap-1 rounded-md border border-input bg-muted/60 p-0.5"
                      aria-describedby={
                        values.status === "UNDER_REPAIR"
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
                    {values.status === "UNDER_REPAIR" && (
                      <p
                        id={`${sectionId}-repair-note`}
                        className="text-xs text-muted-foreground"
                      >
                        Registration creates a corrective maintenance task.
                      </p>
                    )}
                  </div>
                </div>
              </fieldset>

              <fieldset
                aria-labelledby={`${sectionId}-acquisition`}
                disabled={isSubmitting}
                className="grid min-w-0 gap-3 border-t py-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3
                    id={`${sectionId}-acquisition`}
                    className={sectionHeading}
                  >
                    Purchase &amp; warranty
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    Optional
                  </span>
                </div>
                <div className="grid items-start gap-3 @min-[30rem]/register:grid-cols-3">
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
                  <div className="grid min-w-0 gap-2">
                    <FormField
                      control={form.control}
                      name="warrantyExpiry"
                      label="Warranty expiry"
                      type="date"
                      disabled={isSubmitting}
                    />
                    <div
                      role="group"
                      aria-label="Warranty presets"
                      className="flex flex-wrap gap-1.5"
                    >
                      {[1, 3].map((years) => (
                        <Button
                          key={years}
                          type="button"
                          size="xs"
                          variant="outline"
                          title="Uses the purchase date, or today when it's blank"
                          aria-label={`Set ${years}-year warranty`}
                          onClick={() => setWarranty(years)}
                        >
                          +{years} yr
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              </fieldset>
              {catalogError && (
                <div className="pb-4">
                  <ErrorState
                    message={errorMessage(catalogError)}
                    retry={() => {
                      if (categories.isError) void categories.refetch();
                      if (models.isError) void models.refetch();
                      if (departments.isError) void departments.refetch();
                    }}
                  />
                </div>
              )}
            </div>
            <DialogFooter className="m-0 flex-col items-stretch gap-2 bg-muted/40 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between">
              {mutation.isError && (
                <p
                  role="alert"
                  className="max-h-20 basis-full overflow-auto wrap-anywhere text-sm text-destructive"
                >
                  {errorMessage(mutation.error)}
                </p>
              )}
              <div
                role="status"
                className={cn(
                  "flex items-center gap-2 text-xs",
                  ready
                    ? "text-[var(--dash-available)]"
                    : "text-muted-foreground",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    ready ? "bg-current" : "bg-[var(--dash-warning)]",
                  )}
                />
                {ready
                  ? "Ready to register"
                  : requiredComplete
                    ? "Check the highlighted fields"
                    : `${complete} of ${requiredChecks.length} required fields complete`}
              </div>
              <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 sm:flex sm:items-center">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={isSubmitting}
                  onClick={close}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="lg"
                  disabled={!ready || isSubmitting}
                  className="disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
                >
                  {isSubmitting && (
                    <LoaderCircle
                      className="motion-safe:animate-spin"
                      data-icon="inline-start"
                      aria-hidden="true"
                    />
                  )}
                  {isSubmitting ? "Registering…" : "Register asset"}
                </Button>
              </div>
            </DialogFooter>
          </DialogForm>
        )}
      </DialogContent>
    </Dialog>
  );
}
