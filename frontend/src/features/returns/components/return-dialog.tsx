import { DialogForm } from "@/components/forms/dialog-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, Package, Pencil } from "lucide-react";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { ConfirmAction, ErrorState } from "@/components/common/feedback";
import { FormField } from "@/components/forms/form-field";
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { User } from "@/features/auth/session";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { assetConditions } from "@/services/assets";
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

type InspectionInput = z.infer<typeof inspection>;

const confirmations = {
  receive: {
    label: "Confirm Physical Receipt",
    variant: "default",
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
    variant: "default",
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
  onAdvance,
  editOnOpen = false,
}: {
  record: ReturnDetail;
  user: User;
  close: () => void;
  onAdvance?: () => void;
  editOnOpen?: boolean;
}) {
  const mutation = useRecordMutation();
  const [editing, setEditing] = useState(editOnOpen);
  const [pendingInspection, setPendingInspection] =
    useState<InspectionInput | null>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const form = useForm<InspectionInput>({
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
          await mutation.mutateAsync({
            endpoint: `/returns/${record.id}/inspection`,
            method: "POST",
            body: pendingInspection,
          });
          toast.success(`Inspection saved for ${returnCode(record.id)}`);
          setEditing(false);
          if (!onAdvance) close();
        }}
      />
    </>
  );
}

function InspectionSummary({ record }: { record: ReturnDetail }) {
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

const returnSteps = {
  INITIATED: {
    label: "Initiated",
    done: "Return initiated.",
    instruction: "Initiate the return to continue.",
  },
  RECEIVED: {
    label: "Received",
    done: "Physical receipt confirmed.",
    instruction: "Confirm physical receipt to continue.",
  },
  INSPECTED: {
    label: "Inspected",
    done: "Inspection saved.",
    instruction: "Save the inspection to continue.",
  },
  COMPLETED: {
    label: "Completed",
    done: "Return completed.",
    instruction: "Complete the return to close the assignment.",
  },
} satisfies Record<
  (typeof queueStages)[number],
  { label: string; done: string; instruction: string }
>;

function ReturnProgress({ status }: { status: keyof typeof returnSteps }) {
  const current = queueStages.indexOf(status);

  return (
    <TooltipProvider delayDuration={250}>
      <ol
        aria-label="Return progress"
        className="grid px-2 py-1 @min-[17rem]/return-details:grid-cols-4"
      >
        {queueStages.map((stage, index) => {
          const step = returnSteps[stage];
          const done = index <= current;
          const next = index === current + 1;

          return (
            <li
              key={stage}
              aria-current={index === current ? "step" : undefined}
              className="relative min-w-0 not-last:pb-3 @min-[17rem]/return-details:not-last:pb-0"
            >
              {index < queueStages.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute top-4 left-4 h-full w-0.5 -translate-x-1/2 @min-[17rem]/return-details:left-1/2 @min-[17rem]/return-details:h-0.5 @min-[17rem]/return-details:w-full @min-[17rem]/return-details:translate-x-0 @min-[17rem]/return-details:-translate-y-1/2",
                    index < current ? "bg-primary" : "bg-border",
                  )}
                />
              )}
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    tabIndex={0}
                    className={cn(
                      "flex min-h-8 cursor-help items-center gap-2 rounded-md text-xs font-medium wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring @min-[17rem]/return-details:flex-col @min-[17rem]/return-details:gap-1.5 @min-[17rem]/return-details:text-center",
                      next && "text-primary",
                      !done && !next && "text-muted-foreground",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "relative grid size-8 shrink-0 place-items-center rounded-full border text-xs tabular-nums",
                        done && "border-primary bg-primary text-primary-foreground",
                        next && "border-primary bg-card ring-2 ring-primary/20",
                        !done && !next && "bg-card",
                      )}
                    >
                      {done ? <Check className="size-4" /> : index + 1}
                    </span>
                    {step.label}
                  </span>
                </TooltipTrigger>
                <TooltipContent className="z-60">
                  {done ? step.done : step.instruction}
                </TooltipContent>
              </Tooltip>
            </li>
          );
        })}
      </ol>
    </TooltipProvider>
  );
}

function ReturnContext({ record }: { record: ReturnDetail }) {
  const { asset, assignedTo, returnedAt } = record.assignment;
  const fields = [
    { label: "Assignment", value: `ASG-${record.assignmentId}` },
    { label: "Serial Number", value: asset.serialNumber },
    { label: "Current Condition", value: formatStatus(asset.condition) },
    {
      label: "Initiated By",
      value: <UserProfileLink person={record.initiatedBy} />,
    },
    { label: "Initiated At", value: dateTime(record.createdAt) },
    ...(record.receivedAt
      ? [
          { label: "Received At", value: dateTime(record.receivedAt) },
          {
            label: "Received By",
            value: <UserProfileLink person={record.receivedBy} />,
          },
        ]
      : []),
    ...(record.status === "COMPLETED" && record.inspectedAt
      ? [
          { label: "Inspected At", value: dateTime(record.inspectedAt) },
          {
            label: "Inspected By",
            value: <UserProfileLink person={record.inspectedBy} />,
          },
        ]
      : []),
    ...(returnedAt
      ? [{ label: "Custody Closed", value: dateTime(returnedAt) }]
      : []),
    { label: "Return Reason", value: record.reason, fullWidth: true },
  ];

  return (
    <div className="dash-panel min-w-0 overflow-hidden">
      <div className="flex items-start gap-3 p-3 sm:p-4">
        <div className="grid size-9 shrink-0 place-items-center rounded-lg border bg-[var(--dash-raised)] text-muted-foreground">
          <Package className="size-4" aria-hidden="true" />
        </div>
        <div className="grid min-w-0 gap-1">
          <h3 className="dash-title wrap-anywhere">{modelOf(asset)}</h3>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <DetailLink
              className="font-mono wrap-anywhere text-primary underline-offset-4 hover:underline focus-visible:underline"
              to={`/inventory/${asset.id}`}
            >
              {asset.assetTag}
            </DetailLink>
            <span className="wrap-anywhere">
              Assigned to <UserProfileLink person={assignedTo} />
            </span>
            {record.expectedReturnDate && (
              <span>
                Expected{" "}
                <time dateTime={stamp(record.expectedReturnDate)}>
                  {stamp(record.expectedReturnDate)}
                </time>
              </span>
            )}
          </div>
        </div>
      </div>
      <details className="group/return-context border-t">
        <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-2 px-3 text-xs font-medium text-muted-foreground hover:bg-[var(--dash-raised)] hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-4 pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
          Record details
          <ChevronDown
            className="size-4 shrink-0 transition-transform group-open/return-context:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </summary>
        <dl className="grid gap-x-4 gap-y-3 px-3 pb-3 pt-2 sm:px-4 @min-[24rem]/return-details:grid-cols-2">
          {fields.map(({ label, value, fullWidth }) => (
            <div
              key={label}
              className={cn("min-w-0", fullWidth && "col-span-full")}
            >
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-sm wrap-anywhere">{value ?? "-"}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}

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
  const heading = useRef<HTMLHeadingElement>(null);
  const stageSection = useRef<HTMLElement>(null);
  const focusStage = () => stageSection.current?.focus();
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
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          heading.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          <SheetTitle ref={heading} tabIndex={-1} className="outline-none">
            Return Details &amp; Inspection
          </SheetTitle>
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
          {record?.assignment.asset && !query.isError && (
            <>
              <ReturnContext key={record.id} record={record} />
              {record.status !== "CANCELLED" && (
                <ReturnProgress status={record.status} />
              )}
              <section
                ref={stageSection}
                tabIndex={-1}
                aria-label="Current return stage"
                className="min-w-0 rounded-lg outline-none"
              >
                {record.status === "INITIATED" && (
                  <div className="dash-panel grid gap-4 p-4">
                    <div className="grid gap-1">
                      <h3 className="dash-title">
                        Physical Receipt Confirmation
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Confirm receipt when the asset arrives for inspection.
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      <ReturnConfirmation
                        id={record.id}
                        action="cancel"
                        restoreFocus={focusStage}
                      />
                      <ReturnConfirmation
                        id={record.id}
                        action="receive"
                        restoreFocus={focusStage}
                      />
                    </div>
                  </div>
                )}
                {(record.status === "RECEIVED" ||
                  record.status === "INSPECTED") && (
                  <InspectionFields
                    key={record.id}
                    record={record}
                    user={user}
                    close={close}
                    onAdvance={focusStage}
                  />
                )}
                {record.status === "COMPLETED" && (
                  <div className="dash-panel @container/inspection grid gap-3 p-4">
                    <h3 className="dash-title">Return Completed</h3>
                    <InspectionSummary record={record} />
                  </div>
                )}
                {record.status === "CANCELLED" && (
                  <p className="dash-panel p-4 text-sm text-muted-foreground">
                    Cancelled before physical receipt.
                  </p>
                )}
              </section>
            </>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
