import { DialogForm } from "@/components/forms/dialog-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { ErrorState } from "@/components/common/feedback";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { User } from "@/features/auth/session";
import { errorMessage } from "@/lib/api";
import { assetConditions } from "@/services/assets";
import { DetailSection } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { ConfirmRecordAction, useRecordMutation } from "@/shared/record-action";
import { UserProfileLink } from "@/shared/user-profile-link";
import { modelOf } from "@/shared/workflow-ui";
import { returnDetailQuery, type ReturnDetail } from "../api/returns";
import { queueStages, returnCode, ReturnStatus } from "../return-status";
import { formatStatus, stamp } from "@/lib/record-format";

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
const inspection = z
  .object({
    inspectedCondition: z.enum(assetConditions),
    outcome: z.enum(["AVAILABLE", "UNDER_REPAIR", "DAMAGE"]),
    inspectionNotes: z.string().trim().max(1000),
  })
  .refine(
    ({ inspectedCondition, outcome }) =>
      outcome !== "AVAILABLE" ||
      (inspectedCondition !== "DAMAGED" &&
        inspectedCondition !== "NON_FUNCTIONAL"),
    {
      path: ["outcome"],
      message:
        "Choose Under Repair or Damage for a damaged or non-functional asset.",
    },
  );

const confirmations = {
  receive: {
    label: "Confirm Physical Receipt",
    variant: "success",
    description:
      "Confirm that the hardware has arrived and is ready for inspection.",
    successMessage: (id: number) =>
      `Physical receipt confirmed for ${returnCode(id)}`,
  },
  cancel: {
    label: "Cancel Return",
    variant: "destructive",
    description:
      "Cancel this return intake? The employee will retain custody of the asset.",
    successMessage: (id: number) => `Return ${returnCode(id)} cancelled`,
  },
  complete: {
    label: "Complete Return",
    variant: "success",
    description:
      "Close the current assignment and route the asset using the saved inspection?",
    successMessage: (id: number) => `Return ${returnCode(id)} completed`,
  },
} as const;

export type ReturnConfirmationAction = keyof typeof confirmations;

export function ReturnConfirmation({
  id,
  action,
  onSaved,
  control,
  restoreFocus,
}: {
  id: number;
  action: ReturnConfirmationAction;
  onSaved?: () => void;
  control?: { open: boolean; onOpenChange: (open: boolean) => void };
  restoreFocus?: () => void;
}) {
  const { label, variant, description, successMessage } = confirmations[action];
  return (
    <ConfirmRecordAction
      label={label}
      variant={variant}
      description={description}
      endpoint={`/returns/${id}/${action}`}
      successMessage={successMessage(id)}
      onSaved={onSaved}
      control={control}
      restoreFocus={restoreFocus}
    />
  );
}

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
  const query = useQuery(returnDetailQuery(id));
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

function InspectionFields({
  record,
  user,
  close,
  editOnOpen = false,
}: {
  record: ReturnDetail;
  user: User;
  close: () => void;
  editOnOpen?: boolean;
}) {
  const mutation = useRecordMutation();
  const [editing, setEditing] = useState(editOnOpen);
  const form = useForm<z.infer<typeof inspection>>({
    resolver: zodResolver(inspection),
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
    <DialogForm
      className="grid gap-4"
      onSubmit={form.handleSubmit((body) => {
        if (editable)
          mutation.mutate(
            {
              endpoint: `/returns/${record.id}/inspection`,
              method: "POST",
              body,
            },
            {
              onSuccess: () => {
                toast.success(`Inspection saved for ${returnCode(record.id)}`);
                close();
              },
            },
          );
      })}
    >
      <section className="dash-panel @container/inspection grid gap-3 p-3 sm:p-4">
        <header className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="dash-title">Hardware Inspection</h3>
          <p className="text-xs text-muted-foreground">
            {record.inspectedAt ? (
              <>
                Inspected by <UserProfileLink person={record.inspectedBy} /> ·{" "}
                {dateTime(record.inspectedAt)}
              </>
            ) : editable ? (
              <>
                Inspector: <UserProfileLink person={user} />
              </>
            ) : (
              "Available after physical receipt"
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
          <dl className="grid gap-3 text-sm @xl/inspection:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">
                Inspected Condition
              </dt>
              <dd>
                {record.inspectedCondition
                  ? formatStatus(record.inspectedCondition)
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">
                Post-Inspection Asset Routing
              </dt>
              <dd>
                {record.inspectionOutcome
                  ? formatStatus(record.inspectionOutcome)
                  : "—"}
              </dd>
            </div>
            <div className="col-span-full min-w-0">
              <dt className="text-xs text-muted-foreground">
                Inspection Notes
              </dt>
              <dd className="whitespace-pre-wrap wrap-anywhere">
                {record.inspectionNotes || "—"}
              </dd>
            </div>
          </dl>
        )}
      </section>

      {mutation.isError && (
        <ErrorState message={errorMessage(mutation.error)} />
      )}
      <footer className="flex flex-wrap items-center gap-2 border-t pt-3">
        {record.status === "INITIATED" && (
          <ReturnConfirmation id={record.id} action="cancel" onSaved={close} />
        )}
        <div className="ms-auto flex flex-wrap items-center justify-end gap-2">
          <Button size="sm" type="button" variant="outline" onClick={close}>
            Close
          </Button>
          {editable && (
            <SubmitButton pending={mutation.isPending}>
              Save Inspection
            </SubmitButton>
          )}
          {record.status === "INSPECTED" && !editable && (
            <Button
              size="sm"
              type="button"
              variant="outline"
              onClick={() => setEditing(true)}
            >
              Edit Inspection
            </Button>
          )}
          {record.status === "INSPECTED" && !editable && (
            <ReturnConfirmation
              id={record.id}
              action="complete"
              onSaved={close}
            />
          )}
        </div>
      </footer>
    </DialogForm>
  );
}

const dateTime = (value: string) => new Date(value).toLocaleString();

export function ReturnDialog({
  id,
  user,
  close,
  restoreFocus,
}: {
  id: number | null;
  user: User;
  close: () => void;
  restoreFocus: () => void;
}) {
  const query = useQuery(returnDetailQuery(id));
  const record = query.data;
  const asset = record?.assignment.asset;
  return (
    <Sheet
      open={id !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog max-w-[36rem]"
        closeLabel="Close return details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          <SheetTitle>Return Details &amp; Inspection</SheetTitle>
          <SheetDescription className="flex flex-wrap items-center gap-2">
            <span className="dash-mono">
              {id === null ? "Return record" : returnCode(id)}
            </span>
            {record && <ReturnStatus status={record.status} />}
          </SheetDescription>
        </SheetHeader>
        <SheetBody className="@container/return-details">
          {query.isPending && <Skeleton className="h-48" />}
          {query.isError && (
            <ErrorState
              message={errorMessage(query.error)}
              retry={() => void query.refetch()}
            />
          )}
          {record && asset && !query.isError && (
            <>
              {record.status !== "CANCELLED" && (
                <ol
                  aria-label="Return progress"
                  className="grid grid-cols-2 gap-2 @md/return-details:grid-cols-4"
                >
                  {["Initiated", "Received", "Inspected", "Completed"].map(
                    (label, index) => {
                      const current = queueStages.indexOf(
                        record.status as (typeof queueStages)[number],
                      );
                      const active = current === index;
                      return (
                        <li
                          key={label}
                          aria-current={active ? "step" : undefined}
                          className={`rounded-sm border px-2 py-2 text-center text-xs ${current >= index ? "border-primary/35 bg-primary/10 text-primary" : "bg-[var(--dash-inset)] text-muted-foreground"}`}
                        >
                          {index + 1}. {label}
                        </li>
                      );
                    },
                  )}
                </ol>
              )}
              <div className="grid gap-3">
                <DetailSection
                  title="Asset Information"
                  fieldsClassName="@min-[27rem]/return-details:grid-cols-2"
                  fields={[
                    {
                      label: "Asset Tag",
                      value: (
                        <DetailLink
                          className="text-primary hover:underline"
                          to={`/inventory/${asset.id}`}
                        >
                          {asset.assetTag}
                        </DetailLink>
                      ),
                    },
                    { label: "Manufacturer & Model", value: modelOf(asset) },
                    { label: "Serial Number", value: asset.serialNumber },
                    {
                      label: "Current Condition",
                      value: formatStatus(asset.condition),
                    },
                    {
                      label: "Assigned Employee",
                      value: (
                        <UserProfileLink
                          person={record.assignment.assignedTo}
                        />
                      ),
                    },
                  ]}
                />
                <DetailSection
                  title="Return Information"
                  fieldsClassName="@min-[27rem]/return-details:grid-cols-2"
                  fields={[
                    {
                      label: "Assignment",
                      value: `ASG-${record.assignmentId}`,
                    },
                    {
                      label: "Initiated By",
                      value: <UserProfileLink person={record.initiatedBy} />,
                    },
                    {
                      label: "Expected Return",
                      value: stamp(record.expectedReturnDate),
                    },
                    { label: "Return Reason", value: record.reason },
                    {
                      label: "Initiated At",
                      value: dateTime(record.createdAt),
                    },
                    ...(record.assignment.returnedAt
                      ? [
                          {
                            label: "Custody Closed",
                            value: dateTime(record.assignment.returnedAt),
                          },
                        ]
                      : []),
                  ]}
                />
              </div>
              <section className="dash-panel flex flex-wrap items-center justify-between gap-2 p-4">
                <div className="grid gap-1">
                  <h3 className="dash-title">Physical Receipt Confirmation</h3>
                  <p className="text-xs text-muted-foreground">
                    {record.receivedAt ? (
                      <>
                        Received by{" "}
                        <UserProfileLink person={record.receivedBy} /> ·{" "}
                        {dateTime(record.receivedAt)}
                      </>
                    ) : record.status === "CANCELLED" ? (
                      "Cancelled before physical receipt."
                    ) : (
                      "Awaiting physical arrival at IT receiving dock."
                    )}
                  </p>
                </div>
                {record.status === "INITIATED" && (
                  <ReturnConfirmation
                    id={record.id}
                    action="receive"
                    onSaved={close}
                  />
                )}
              </section>
              <InspectionFields
                key={record.id}
                record={record}
                user={user}
                close={close}
              />
            </>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
