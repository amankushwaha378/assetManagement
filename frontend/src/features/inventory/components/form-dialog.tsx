import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ErrorState } from "@/components/common/feedback";
import { DialogForm } from "@/components/forms/dialog-form";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDepartments } from "@/hooks/use-departments";
import { useActiveInventoryStaff, useInventoryAssetActions } from "@/hooks/use-inventory";
import { errorMessage } from "@/lib/api";
import { nameOf } from "@/lib/record-format";
import { inventoryActionSchema, type InventoryActionValues } from "../lib/action.schema";
import type { InventoryAction } from "./row-actions";

const titles = {
  assign: "Assign Asset",
  transfer: "Transfer Pool Asset",
  maintenance: "Create Maintenance Task",
  retire: "Retire Asset",
};

const submitLabels = {
  assign: "Confirm Assignment",
  transfer: "Transfer Pool Asset",
  maintenance: "Create Maintenance Task",
  retire: "Confirm Retire",
};

export function AssetActionDialog({ action: { asset, kind }, close, fromDetails = false, onCloseAutoFocus }: {
  action: {
    asset: Pick<InventoryAction["asset"], "id" | "assetTag"> & {
      model: Pick<InventoryAction["asset"]["model"], "manufacturer" | "modelName">;
    };
    kind: InventoryAction["kind"];
  };
  close: () => void;
  fromDetails?: boolean;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const operations = useInventoryAssetActions(asset.id);
  const staff = useActiveInventoryStaff(kind === "assign" || (fromDetails && kind === "maintenance"));
  const departments = useDepartments(kind === "transfer");
  const form = useForm<InventoryActionValues>({
    resolver: zodResolver(inventoryActionSchema),
    defaultValues: {
      kind,
      assignedTo: "",
      assignmentReason: "",
      expectedReturnDate: "",
      toDepartmentId: "",
      transferReason: "",
      maintenanceType: fromDetails && kind === "maintenance" ? "CORRECTIVE" : undefined,
      technicianId: "",
      description: "",
      cost: "",
      retirementNotes: "",
    },
  });
  const pending = form.formState.isSubmitting;
  const lookup = kind === "assign" ? staff : kind === "transfer" ? departments : undefined;
  const description = `${asset.assetTag} · ${asset.model.manufacturer} ${asset.model.modelName}`;
  const submitLabel = fromDetails && kind === "maintenance" ? "Create Task"
    : fromDetails && kind === "transfer" ? "Initiate Transfer" : submitLabels[kind];

  async function save(values: InventoryActionValues) {
    form.clearErrors("root");
    try {
      switch (values.kind) {
        case "assign": {
          const result = await operations.assign({
            assignedTo: Number(values.assignedTo),
            assignmentReason: values.assignmentReason,
            expectedReturnDate: values.expectedReturnDate || undefined,
          });
          toast.success(result.message ?? "Asset assigned");
          break;
        }
        case "transfer": {
          const result = await operations.transfer({
            toDepartmentId: Number(values.toDepartmentId),
            transferReason: values.transferReason,
          });
          toast.success(result.message ?? "Asset transferred");
          break;
        }
        case "maintenance": {
          const result = await operations.maintain({
            maintenanceType: values.maintenanceType,
            description: values.description,
            technicianId: values.technicianId ? Number(values.technicianId) : undefined,
            cost: values.cost === "" ? undefined : Number(values.cost),
          });
          toast.success(result.message ?? "Maintenance task created");
          break;
        }
        case "retire":
          await operations.retire({ retirementNotes: values.retirementNotes || undefined });
          toast.success(`${asset.assetTag} retired`);
          break;
      }
      close();
    } catch (error) {
      form.setError("root", { message: errorMessage(error) });
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) close(); }}>
      <DialogContent showCloseButton={!pending} onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>{titles[kind]}</DialogTitle>
          <DialogDescription>{kind === "retire" ? `Retire ${description} from active inventory.` : description}</DialogDescription>
        </DialogHeader>
        <DialogForm noValidate className="grid gap-4" onSubmit={form.handleSubmit(save)}>
          {kind === "assign" && (
            <>
              <FormField
                control={form.control}
                name="assignedTo"
                label="Employee"
                type="select"
                options={(staff.data ?? []).map((person) => ({ value: String(person.id), label: `${nameOf(person)} · ${person.email}` }))}
                required
                disabled={pending || !staff.isSuccess}
              />
              <FormField control={form.control} name="assignmentReason" label="Assignment reason" type="textarea" required disabled={pending} />
              <FormField control={form.control} name="expectedReturnDate" label="Expected return date" type="date" todayLimit="min" disabled={pending} />
            </>
          )}
          {kind === "transfer" && (
            <>
              <FormField
                control={form.control}
                name="toDepartmentId"
                label="Destination department"
                type="select"
                options={(departments.data ?? []).map(({ id, name }) => ({ value: String(id), label: name }))}
                required
                disabled={pending || !departments.isSuccess}
              />
              <FormField control={form.control} name="transferReason" label="Transfer reason" type="textarea" required disabled={pending} />
            </>
          )}
          {kind === "maintenance" && (
            <>
              <FormField
                control={form.control}
                name="maintenanceType"
                label="Maintenance type"
                type="select"
                options={[{ value: "CORRECTIVE", label: "Corrective" }, { value: "PREVENTIVE", label: "Preventive" }]}
                required
                disabled={pending}
              />
              {fromDetails && (
                <FormField
                  control={form.control}
                  name="technicianId"
                  label="Assigned Technician"
                  type="select"
                  options={(staff.data ?? [])
                    .filter(({ roles }) => roles.includes("TECHNICIAN"))
                    .map((person) => ({ value: String(person.id), label: nameOf(person) }))}
                  disabled={pending || !staff.isSuccess}
                />
              )}
              <FormField control={form.control} name="description" label={fromDetails ? "Task Notes" : "Description"} type="textarea" required disabled={pending} />
              <FormField control={form.control} name="cost" label={fromDetails ? "Estimated Cost (USD)" : "Cost"} type="number" disabled={pending} />
            </>
          )}
          {kind === "retire" && (
            <FormField control={form.control} name="retirementNotes" label={fromDetails ? "Retirement Reason" : "Retirement Notes"} type="textarea" disabled={pending} />
          )}
          {lookup?.isError && <ErrorState message={errorMessage(lookup.error)} retry={() => void lookup.refetch()} />}
          {form.formState.errors.root?.message && <ErrorState message={form.formState.errors.root.message} />}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={close}>Cancel</Button>
            <SubmitButton pending={pending} variant={kind === "retire" ? "destructive" : undefined}>{submitLabel}</SubmitButton>
          </DialogFooter>
        </DialogForm>
      </DialogContent>
    </Dialog>
  );
}
