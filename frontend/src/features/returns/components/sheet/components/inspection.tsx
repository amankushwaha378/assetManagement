import { zodResolver } from "@hookform/resolvers/zod";
import { ClipboardCheck, Pencil } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { DialogForm } from "@/components/forms/dialog-form";
import { FormField } from "@/components/forms/form-field";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useSaveReturnInspection } from "@/hooks/useReturns";
import { errorMessage } from "@/lib/api";
import { assetConditions } from "@/lib/asset-records";
import { formatStatus } from "@/lib/record-format";
import type { User } from "@/shared/auth/lib/auth.types";
import { UserProfileLink } from "@/shared/user-profile-link";
import { returnCode } from "../../../lib/return-status";
import {
  inspectionSchema,
  type InspectionInput,
} from "../../../lib/returns.schema";
import type { ReturnDetail } from "../../../lib/returns.types";
import { ReturnConfirmation } from "../../confirmation";

const conditionLabels = [
  "Like-new, sealed or unused",
  "Normal wear, fully functional",
  "Cosmetic wear, functional",
  "Physical damage, needs repair",
  "Hardware failure",
];
const routes = [
  { value: "AVAILABLE", label: "AVAILABLE — Return to inventory pool" },
  {
    value: "UNDER_REPAIR",
    label: "UNDER REPAIR - Queue corrective maintenance",
  },
  { value: "DAMAGE", label: "DAMAGE — Open a damage report for review" },
];

export function InspectionFields({
  record,
  user,
  closeInspectionDialog,
  editInspectionOnOpen = false,
}: {
  record: ReturnDetail;
  user: User;
  closeInspectionDialog?: () => void;
  editInspectionOnOpen?: boolean;
}) {
  const mutation = useSaveReturnInspection();
  const [isEditingInspection, setIsEditingInspection] =
    useState(editInspectionOnOpen);
  const [inspectionToConfirm, setInspectionToConfirm] =
    useState<InspectionInput | null>(null);
  const [inspectionSaveError, setInspectionSaveError] = useState<string>();
  const form = useForm<InspectionInput>({
    resolver: zodResolver(inspectionSchema),
    defaultValues: {
      inspectedCondition:
        assetConditions.find(
          (condition) => condition === record.inspectedCondition,
        ) ?? "GOOD",
      outcome:
        record.inspectionOutcome === "DAMAGE" ||
        record.inspectionOutcome === "UNDER_REPAIR"
          ? record.inspectionOutcome
          : "AVAILABLE",
      inspectionNotes: record.inspectionNotes ?? "",
    },
  });
  let showInspectionForm = false;

  if (record.status === "RECEIVED") {
    showInspectionForm = true;
  } else if (record.status === "INSPECTED") {
    if (
      isEditingInspection ||
      !record.inspectionOutcome ||
      !record.inspectedCondition
    ) {
      showInspectionForm = true;
    }
  }

  async function saveInspection() {
    if (!inspectionToConfirm || !showInspectionForm) {
      setInspectionSaveError("This return is no longer open for inspection.");
      return;
    }

    setInspectionSaveError(undefined);
    try {
      await mutation.mutateAsync({ id: record.id, body: inspectionToConfirm });
    } catch (error) {
      setInspectionSaveError(errorMessage(error));
      return;
    }

    toast.success(`Inspection saved for ${returnCode(record.id)}`);
    setIsEditingInspection(false);
    setInspectionToConfirm(null);
    closeInspectionDialog?.();
  }

  return (
    <>
      <DialogForm
        className="grid gap-4"
        onSubmit={form.handleSubmit((body) => {
          if (showInspectionForm) setInspectionToConfirm(body);
        })}
      >
        <section className="dash-panel @container/inspection grid gap-3 p-3 sm:p-4">
          <header className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="dash-title">
              {showInspectionForm ? "Hardware Inspection" : "Complete Return"}
            </h3>
            <p className="text-xs text-muted-foreground">
              {record.inspectedAt ? (
                <>
                  Inspected by <UserProfileLink person={record.inspectedBy} /> ·{" "}
                  {dateTime(record.inspectedAt)}
                </>
              ) : (
                <>
                  Inspector: <UserProfileLink person={user} />
                </>
              )}
            </p>
          </header>
          {showInspectionForm ? (
            <>
              <div className="grid gap-3 @xl/inspection:grid-cols-2">
                <FormField
                  control={form.control}
                  name="inspectedCondition"
                  label="Inspected Condition"
                  type="select"
                  required
                  wrapSelectLabel
                  options={assetConditions.map((value, index) => ({
                    value,
                    label: `${formatStatus(value)} — ${conditionLabels[index]}`,
                  }))}
                  disabled={mutation.isPending}
                />
                <FormField
                  control={form.control}
                  name="outcome"
                  label="Post-Inspection Asset Routing"
                  type="select"
                  required
                  wrapSelectLabel
                  options={routes}
                  disabled={mutation.isPending}
                />
              </div>
              <FormField
                control={form.control}
                name="inspectionNotes"
                label="Inspection Notes"
                type="textarea"
                disabled={mutation.isPending}
              />
            </>
          ) : (
            <InspectionSummary record={record} />
          )}
        </section>

        <footer className="flex flex-wrap items-center justify-end gap-2 border-t pt-3">
          {showInspectionForm && (
            <Button
              type="submit"
              disabled={mutation.isPending}
            >
              Save Inspection
            </Button>
          )}
          {record.status === "INSPECTED" && !showInspectionForm && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditingInspection(true)}
            >
              <Pencil data-icon="inline-start" aria-hidden="true" />
              Edit Inspection
            </Button>
          )}
          {record.status === "INSPECTED" && !showInspectionForm && (
            <ReturnConfirmation
              id={record.id}
              action="complete"
              onSaved={closeInspectionDialog}
            />
          )}
        </footer>
      </DialogForm>
      <AlertDialog
        open={inspectionToConfirm !== null}
        onOpenChange={(open) => {
          if (!open && !mutation.isPending) {
            setInspectionToConfirm(null);
            setInspectionSaveError(undefined);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <ClipboardCheck aria-hidden />
            </AlertDialogMedia>
            <AlertDialogTitle>Save this inspection?</AlertDialogTitle>
            <AlertDialogDescription>
              Confirm the condition and routing you entered. The asset will be
              routed when you complete the return.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {inspectionSaveError && (
            <p role="alert" className="text-sm text-destructive">
              {inspectionSaveError}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={mutation.isPending}>
              Keep Editing
            </AlertDialogCancel>
            <Button
              type="button"
              disabled={mutation.isPending}
              onClick={saveInspection}
            >
              {mutation.isPending ? "Working." : "Confirm & Save"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function InspectionSummary({ record }: { record: ReturnDetail }) {
  return (
    <dl className="grid gap-3 text-sm @xl/inspection:grid-cols-2">
      <div>
        <dt className="text-xs text-muted-foreground">Inspected Condition</dt>
        <dd>
          {record.inspectedCondition
            ? formatStatus(record.inspectedCondition)
            : "-"}
        </dd>
      </div>
      <div>
        <dt className="text-xs text-muted-foreground">
          Post-Inspection Asset Routing
        </dt>
        <dd>
          {record.inspectionOutcome
            ? formatStatus(record.inspectionOutcome)
            : "-"}
        </dd>
      </div>
      <div className="col-span-full min-w-0">
        <dt className="text-xs text-muted-foreground">Inspection Notes</dt>
        <dd className="whitespace-pre-wrap wrap-anywhere">
          {record.inspectionNotes || "-"}
        </dd>
      </div>
    </dl>
  );
}

const dateTime = (value: string) => new Date(value).toLocaleString();
