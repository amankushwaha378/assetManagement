import { zodResolver } from "@hookform/resolvers/zod";
import { addYears, format, isValid, parseISO } from "date-fns";
import { Archive, CheckCircle2, ChevronDown, CirclePlus, LoaderCircle, Plus, Sparkles, X } from "lucide-react";
import { ToggleGroup } from "radix-ui";
import { useId, useState, type ReactNode } from "react";
import { useForm, useWatch, type UseFormRegisterReturn } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { dateWithTodayLimit } from "@/lib/calendar-date";
import { errorMessage } from "@/lib/api";
import { assetConditions } from "@/services/assets";
import { ErrorState } from "@/components/common/feedback";
import { FormField } from "@/components/forms/form-field";
import { useRecordMutation } from "@/shared/record-action";
import { useRecords, type Named } from "@/shared/workflow-ui";
import { formatStatus } from "@/lib/record-format";

const initialStatuses = ["AVAILABLE", "UNDER_REPAIR"] as const;
const statusLabels = { AVAILABLE: "Available", UNDER_REPAIR: "Repair" };
const statusColors = {
  AVAILABLE: "text-[var(--dash-available)]", UNDER_REPAIR: "text-[var(--dash-warning)]",
};
const identity = z.string().trim().min(3, "Enter at least 3 characters.").max(100, "Enter at most 100 characters.");
const dateField = z.union([z.literal(""), z.iso.date()]);
const registration = z.object({
  assetTag: identity,
  serialNumber: identity,
  modelId: z.string().min(1, "Choose an asset model."),
  locationId: z.string().min(1, "Choose a location."),
  departmentId: z.string(),
  condition: z.enum(assetConditions),
  status: z.enum(initialStatuses),
  purchaseDate: z.union([z.literal(""), dateWithTodayLimit("Purchase date", "max")]),
  warrantyExpiry: dateField,
  purchaseCost: z.string().refine((cost) => cost === "" || (Number.isFinite(Number(cost)) && Number(cost) >= 0),
    "Enter a nonnegative amount."),
});
const inventoryRegistration = registration.extend({ departmentId: z.string().min(1, "Choose a department.") });
type Registration = z.infer<typeof registration>;
type Model = { id: number; manufacturer: string; modelName: string; category: Named | null };
const defaults: Registration = {
  assetTag: "", serialNumber: "", modelId: "", locationId: "", departmentId: "", condition: "NEW",
  status: "AVAILABLE", purchaseDate: "", warrantyExpiry: "", purchaseCost: "",
};

function RegisterInput({ label, registration, error, placeholder, required, disabled, money, action }: {
  label: string; registration: UseFormRegisterReturn; error?: string; placeholder?: string;
  required?: boolean; disabled?: boolean; money?: boolean; action?: ReactNode;
}) {
  const id = useId();
  return <div className="grid min-w-0 gap-1.5" data-invalid={Boolean(error) || undefined}>
    <Label htmlFor={id}>{label}{required && <span className="text-destructive" aria-hidden="true">*</span>}</Label>
    <div className={cn("relative min-w-0", action &&
      "flex h-9 items-center gap-1.5 rounded-md border border-input bg-background pe-1.5 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30 pointer-coarse:h-12",
      action && error && "border-destructive")}>
      {money && <span aria-hidden="true" className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-muted-foreground">$</span>}
      <Input {...registration} id={id} aria-required={required} aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined} disabled={disabled} placeholder={placeholder}
        autoComplete="off" spellCheck={false} maxLength={money ? undefined : 100}
        type={money ? "number" : "text"} min={money ? 0 : undefined} step={money ? "0.01" : undefined}
        className={cn("h-9 rounded-md bg-background font-mono text-xs dark:bg-background",
          money && "ps-7 pe-12 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
          action && "h-full min-w-0 flex-1 border-0 bg-transparent focus-visible:ring-0 aria-invalid:ring-0 dark:bg-transparent dark:aria-invalid:bg-transparent dark:aria-invalid:ring-0")} />
      {money && <span aria-hidden="true" className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] text-muted-foreground">USD</span>}
      {action}
    </div>
    {error && <p id={`${id}-error`} className="text-xs text-destructive">{error}</p>}
  </div>;
}

const segment = "h-auto min-h-7 min-w-0 flex-1 gap-1 rounded-sm px-1.5 py-1 text-xs whitespace-normal text-muted-foreground hover:text-foreground pointer-coarse:min-h-11";
const segmentGroup = "flex min-w-0 flex-wrap gap-1 rounded-lg border bg-muted/50 p-1";
const raisedSegment = "data-[state=on]:bg-primary data-[state=on]:text-primary-foreground";

export function RegisterAsset({ inventory = false }: { inventory?: boolean }) {
  const [open, setOpen] = useState(false);
  const sectionId = useId();
  const form = useForm<Registration>({
    defaultValues: defaults, mode: "onChange", resolver: zodResolver(inventory ? inventoryRegistration : registration),
  });
  const mutation = useRecordMutation();
  const values = useWatch({ control: form.control });
  const { errors, isValid: formValid, isSubmitting } = form.formState;
  const models = useRecords<Model>("/models", open);
  const locations = useRecords<Named>("/locations", open);
  const departments = useRecords<Named>("/departments", open);
  const tagPreview = values.assetTag?.trim().toUpperCase() || "AST-NEW";
  const serialReady = identity.safeParse(values.serialNumber).success;
  const modelChoices = (models.data ?? []).map(({ id, manufacturer, modelName, category }) => ({
    value: String(id), label: `${manufacturer} · ${modelName}${category ? ` (${category.name})` : ""}`,
  }));
  const locationChoices = (locations.data ?? []).map(({ id, name }) => ({ value: String(id), label: name }));
  const departmentChoices = (departments.data ?? []).map(({ id, name }) => ({ value: String(id), label: name }));
  const requiredChecks = [
    identity.safeParse(values.assetTag).success, serialReady,
    modelChoices.some(({ value }) => value === values.modelId),
    locationChoices.some(({ value }) => value === values.locationId),
    ...(inventory ? [departmentChoices.some(({ value }) => value === values.departmentId)] : []),
  ];
  const complete = requiredChecks.filter(Boolean).length;
  const requiredComplete = complete === requiredChecks.length;
  const ready = requiredComplete && formValid;
  const extraCondition = values.condition === "DAMAGED" || values.condition === "NON_FUNCTIONAL" ? values.condition : undefined;
  const catalogError = models.error ?? locations.error ?? departments.error;

  function close() {
    setOpen(false);
    form.reset();
    mutation.reset();
  }

  function generateTag() {
    const [number] = crypto.getRandomValues(new Uint32Array(1));
    form.setValue("assetTag", `AST-${number.toString(16).padStart(8, "0").toUpperCase()}`, { shouldValidate: true });
  }

  function setWarranty(years: number) {
    const purchaseDate = parseISO(form.getValues("purchaseDate"));
    const start = isValid(purchaseDate) ? purchaseDate : new Date();
    form.setValue("warrantyExpiry", format(addYears(start, years), "yyyy-MM-dd"), { shouldValidate: true });
  }

  return <Dialog open={open} onOpenChange={(next) => {
    if (isSubmitting) return;
    if (next) setOpen(true);
    else close();
  }}>
    <DialogTrigger asChild><Button className="pointer-coarse:h-11"><Plus data-icon="inline-start" />Register Asset</Button></DialogTrigger>
    <DialogContent showCloseButton={false} className="register-asset-dialog responsive-workflow-dialog max-w-none [&>[data-slot=dialog-scroll]]:gap-0 [&>[data-slot=dialog-scroll]]:scroll-pt-28">
      <DialogHeader className="sticky -top-[var(--overlay-gutter)] z-10 -mt-[var(--overlay-gutter)] bg-muted pt-3 pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-md border border-primary/25 bg-primary/10 text-primary">
              <Archive className="size-5" aria-hidden="true" />
            </span>
            <div className="grid min-w-0 gap-0.5">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                <DialogTitle className="text-[17px] font-semibold">Register Asset</DialogTitle>
                <span title={tagPreview} className="max-w-full truncate rounded border border-primary/25 bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] leading-none text-primary">{tagPreview}</span>
              </div>
              <DialogDescription className="text-xs">Record hardware identity, placement, and acquisition details.</DialogDescription>
            </div>
          </div>
          <DialogClose asChild><Button type="button" variant="outline" size="icon" className="pointer-coarse:size-11" aria-label="Close" disabled={isSubmitting}>
            <X aria-hidden="true" />
          </Button></DialogClose>
        </div>
      </DialogHeader>
      {open && <form noValidate className="@container/register grid min-w-0 [&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:min-h-9 [&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:rounded-md [&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:bg-background pointer-coarse:[&_input]:min-h-11 pointer-coarse:[&_:is([data-slot=select-trigger],[data-slot=popover-trigger])]:min-h-11"
        onSubmit={form.handleSubmit(async (fields) => {
        if (!requiredComplete || mutation.isPending) return;
        const { assetTag, serialNumber, modelId, locationId, departmentId, condition, status, purchaseDate, warrantyExpiry, purchaseCost } = fields;
        const result = await mutation.mutateAsync({ endpoint: "/assets", method: "POST", body: {
          assetTag: assetTag.toUpperCase(), serialNumber, modelId: Number(modelId), locationId: Number(locationId), condition, status,
          ...(departmentId && departmentId !== "pool" && { departmentId: Number(departmentId) }),
          ...(purchaseDate && { purchaseDate }), ...(warrantyExpiry && { warrantyExpiry }),
          ...(purchaseCost !== "" && { purchaseCost: Number(purchaseCost) }),
        } }).catch(() => undefined);
        if (!result) return;
        toast.success(result.message ?? "Asset registered");
        close();
      })}>
        <fieldset aria-labelledby={`${sectionId}-identity`} disabled={isSubmitting} className="grid min-w-0 gap-2.5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id={`${sectionId}-identity`} className="dash-label">Identity &amp; Hardware</h3>
            <span className="text-xs text-muted-foreground"><span className="text-destructive">*</span> Required</span>
          </div>
          <div className="grid gap-3 @xl/register:grid-cols-2">
            <RegisterInput label="Asset tag" registration={form.register("assetTag")} error={errors.assetTag?.message}
              required placeholder="e.g. AST-05418" disabled={isSubmitting}
              action={<Button type="button" variant="outline" size="xs" className="shrink-0 rounded bg-muted text-primary"
                disabled={isSubmitting} onClick={generateTag} aria-label="Generate asset tag">
                <Sparkles data-icon="inline-start" />Auto
              </Button>} />
            <RegisterInput label="Serial number" registration={form.register("serialNumber")} error={errors.serialNumber?.message}
              required placeholder="e.g. C02ZK19LMD6R" disabled={isSubmitting}
              action={serialReady ? <CheckCircle2 className="me-1 size-4 text-[var(--dash-available)]" aria-hidden="true" /> : undefined} />
          </div>
          <FormField control={form.control} name="modelId" label="Asset model" type="select" required wrapSelectLabel options={modelChoices}
            placeholder={models.isPending ? "Loading models…" : "Select manufacturer and model"}
            disabled={isSubmitting || !models.isSuccess} />
        </fieldset>

        <fieldset aria-labelledby={`${sectionId}-placement`} disabled={isSubmitting} className="grid min-w-0 gap-2.5 border-t py-3">
          <h3 id={`${sectionId}-placement`} className="dash-label">Placement &amp; Lifecycle</h3>
          <div className="grid gap-3 @xl/register:grid-cols-2">
            <FormField control={form.control} name="locationId" label="Location" type="select" required options={locationChoices}
              placeholder={locations.isPending ? "Loading locations…" : "Select a location"} disabled={isSubmitting || !locations.isSuccess} />
            <FormField control={form.control} name="departmentId" label="Department" type="select" required={inventory} wrapSelectLabel
              options={inventory ? departmentChoices : [{ value: "pool", label: "Unassigned / Pool" }, ...departmentChoices]}
              placeholder={departments.isPending ? "Loading departments…" : inventory ? "Select a department" : "Unassigned / Pool"}
              disabled={isSubmitting || !departments.isSuccess} />
            <div className="grid min-w-0 gap-1.5">
              <Label>Condition</Label>
              <div className={segmentGroup}>
                <ToggleGroup.Root type="single" aria-label="Condition" value={extraCondition ? "" : values.condition}
                  className="flex min-w-0 flex-1 gap-1" onValueChange={(value) => {
                    if (value) form.setValue("condition", value as Registration["condition"], { shouldValidate: true });
                  }}>
                  {assetConditions.slice(0, 3).map((condition) => <ToggleGroup.Item key={condition} value={condition} asChild>
                    <Button type="button" variant="ghost" className={cn(segment, raisedSegment)}>{formatStatus(condition)}</Button>
                  </ToggleGroup.Item>)}
                </ToggleGroup.Root>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="sm"
                    className={cn("h-7 max-w-[46%] gap-0.5 px-1.5 text-xs pointer-coarse:h-11", extraCondition && "bg-primary text-primary-foreground")}
                    aria-label={extraCondition ? `Condition: ${formatStatus(extraCondition)}. Show more conditions` : "More conditions"}>
                    <span className="truncate">{extraCondition ? formatStatus(extraCondition) : "More"}</span><ChevronDown data-icon="inline-end" />
                  </Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end"><DropdownMenuGroup>
                    {assetConditions.slice(3).map((condition) => <DropdownMenuItem key={condition}
                      onSelect={() => form.setValue("condition", condition, { shouldValidate: true })}>{formatStatus(condition)}</DropdownMenuItem>)}
                  </DropdownMenuGroup></DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
            <div className="grid min-w-0 gap-1.5">
              <Label>Initial status</Label>
              <ToggleGroup.Root type="single" aria-label="Initial status" value={values.status} className={segmentGroup}
                onValueChange={(value) => { if (value) form.setValue("status", value as Registration["status"], { shouldValidate: true }); }}>
                {initialStatuses.map((status) => <ToggleGroup.Item key={status} value={status} asChild>
                  <Button type="button" variant="ghost" className={cn(segment, "data-[state=on]:border-current/25 data-[state=on]:bg-background", statusColors[status])}>
                    <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />{statusLabels[status]}
                  </Button>
                </ToggleGroup.Item>)}
              </ToggleGroup.Root>
            </div>
          </div>
        </fieldset>

        <fieldset aria-labelledby={`${sectionId}-acquisition`} disabled={isSubmitting} className="grid min-w-0 gap-2.5 border-t py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id={`${sectionId}-acquisition`} className="dash-label">Acquisition &amp; Warranty</h3>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Warranty preset</span>
              {[1, 3].map((years) => <Button key={years} type="button" size="xs" variant="outline" className="font-mono"
                title="Uses the purchase date, or today when it’s blank"
                aria-label={`Set ${years}-year warranty`} onClick={() => setWarranty(years)}>+{years}Y</Button>)}
            </div>
          </div>
          <div className="grid gap-3 @min-[35rem]/register:grid-cols-3">
            <FormField control={form.control} name="purchaseDate" label="Purchase date" type="date" todayLimit="max" disabled={isSubmitting} />
            <FormField control={form.control} name="warrantyExpiry" label="Warranty expiry" type="date" disabled={isSubmitting} />
            <RegisterInput label="Purchase cost" registration={form.register("purchaseCost")} error={errors.purchaseCost?.message}
              placeholder="2,499.00" money disabled={isSubmitting} />
          </div>
        </fieldset>
        {catalogError && <div className="pb-3"><ErrorState message={errorMessage(catalogError)} retry={() => {
          if (models.isError) void models.refetch();
          if (locations.isError) void locations.refetch();
          if (departments.isError) void departments.refetch();
        }} /></div>}
        {mutation.isError && <div className="pb-3"><ErrorState message={errorMessage(mutation.error)} /></div>}
        <DialogFooter className="flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div role="status" className={cn("flex items-center gap-2 text-xs", ready ? "text-[var(--dash-available)]" : "text-muted-foreground")}>
            <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", ready ? "bg-current" : "bg-[var(--dash-warning)]")} />
            {ready ? "Ready to register" : requiredComplete ? "Check the highlighted fields" : `${complete} of ${requiredChecks.length} required fields complete`}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="outline" size="lg" disabled={isSubmitting} onClick={close}>Cancel</Button>
            <Button type="submit" size="lg" disabled={!ready || isSubmitting}
              className="disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100">
              {isSubmitting ? <LoaderCircle className="animate-spin" data-icon="inline-start" aria-hidden="true" /> : <CirclePlus data-icon="inline-start" />}
              {isSubmitting ? "Registering…" : "Register Asset"}
            </Button>
          </div>
        </DialogFooter>
      </form>}
    </DialogContent>
  </Dialog>;
}
