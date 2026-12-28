import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ConfirmAction, ErrorState } from "@/components/common/feedback";
import { DialogForm } from "@/components/forms/dialog-form";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { User } from "@/features/auth";
import { errorMessage } from "@/lib/api";
import { formatStatus } from "@/lib/record-format";
import { assetConditions } from "@/lib/asset-records";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useReturnDetail, useSaveReturnInspection } from "../hooks/useReturns";
import { returnCode } from "../lib/return-status";
import { inspectionSchema, type InspectionInput } from "../lib/returns.schema";
import type { ReturnDetail } from "../lib/returns.types";
import { ReturnConfirmation } from "./ReturnConfirmation";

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
export function ReturnInspectionDialog({
  id,
  user,
  close,
  restoreFocus,
}: {
  id: number;
  user: User;
  close: () => void;
  restoreFocus: () => void;
}) {
  const query = useReturnDetail(id);
  const record = query.data;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        className="responsive-workflow-dialog max-w-[36rem]"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Return Inspection</DialogTitle>
          <DialogDescription>{returnCode(id)}</DialogDescription>
        </DialogHeader>
        {query.isPending && <Skeleton className="h-40" />}
        {query.isError && (
          <ErrorState
            message={errorMessage(query.error)}
            retry={() => void query.refetch()}
          />
        )}
        {query.isSuccess &&
          record &&
          (record.status === "RECEIVED" || record.status === "INSPECTED" ? (
            <InspectionFields
              record={record}
              user={user}
              close={close}
              editOnOpen
            />
          ) : (
            <p role="status" className="text-sm text-muted-foreground">
              This return is no longer open for inspection.
            </p>
          ))}
      </DialogContent>
    </Dialog>
  );
}

export function InspectionFields({
  record,
  user,
  close,
  onAdvance,
  editOnOpen = false,
}: {
  record: ReturnDetail;
  user: User;
  close: () => void;
  onAdvance?: () => void;
  editOnOpen?: boolean;
}) {
  const mutation = useSaveReturnInspection();
  const [editing, setEditing] = useState(editOnOpen);
  const [pendingInspection, setPendingInspection] =
    useState<InspectionInput | null>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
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
  const editable =
    record.status === "RECEIVED" ||
    (record.status === "INSPECTED" &&
      (editing || !record.inspectionOutcome || !record.inspectedCondition));
  return (
    <>
      <DialogForm
        className="grid gap-4"
        onSubmit={form.handleSubmit((body) => {
          if (editable) setPendingInspection(body);
        })}
      >
        <section className="dash-panel @container/inspection grid gap-3 p-3 sm:p-4">
          <header className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="dash-title">
              {editable ? "Hardware Inspection" : "Complete Return"}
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
          {editable ? (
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
          {editable && (
            <Button ref={saveButton} type="submit" disabled={mutation.isPending}>
              Save Inspection
            </Button>
          )}
          {record.status === "INSPECTED" && !editable && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditing(true)}
            >
              <Pencil data-icon="inline-start" aria-hidden="true" />
              Edit Inspection
            </Button>
          )}
          {record.status === "INSPECTED" && !editable && (
            <ReturnConfirmation
              id={record.id}
              action="complete"
              onSaved={onAdvance ?? close}
              restoreFocus={onAdvance}
            />
          )}
        </footer>
      </DialogForm>
      <ConfirmAction
        title="Save this inspection?"
        description="Confirm the condition and routing you entered. The asset will be routed when you complete the return."
        confirmLabel="Confirm & Save"
        cancelLabel="Keep Editing"
        control={{
          open: pendingInspection !== null,
          onOpenChange: (open) => {
            if (!open) setPendingInspection(null);
          },
        }}
        restoreFocus={() => {
          if (saveButton.current) saveButton.current.focus();
          else onAdvance?.();
        }}
        onConfirm={async () => {
          if (!pendingInspection || !editable) {
            throw new Error("This return is no longer open for inspection.");
          }
          await mutation.mutateAsync({ id: record.id, body: pendingInspection });
          toast.success(`Inspection saved for ${returnCode(record.id)}`);
          setEditing(false);
          if (!onAdvance) close();
        }}
      />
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
        <dd className="whitespace-pre-wrap wrap-anywhere">{record.inspectionNotes || "-"}</dd>
      </div>
    </dl>
  );
}

const dateTime = (value: string) => new Date(value).toLocaleString();
