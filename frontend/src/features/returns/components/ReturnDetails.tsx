import { Check, ChevronDown, Package } from "lucide-react";
import { useRef } from "react";
import { ErrorState } from "@/components/common/feedback";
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
import type { User } from "@/features/auth";
import { errorMessage } from "@/lib/api";
import { formatStatus, stamp } from "@/lib/record-format";
import { cn } from "@/lib/utils";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { modelOf } from "@/shared/workflow-ui";
import { useReturnDetail } from "../hooks/useReturns";
import { queueStages, returnCode, ReturnStatus } from "../lib/return-status";
import type { ReturnDetail } from "../lib/returns.types";
import { ReturnConfirmation } from "./ReturnConfirmation";
import { InspectionFields, InspectionSummary } from "./ReturnInspection";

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

export function ReturnDetails({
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
  const query = useReturnDetail(id);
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
