import { UserProfileLink } from "@/shared/user-profile-link";
import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Building2,
  CircleCheck,
  CircleX,
  ClipboardClock,
  Info,
  LoaderCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { TableCell } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { downloadCsv } from "@/lib/csv";
import { ApiError, errorMessage } from "@/services/api";
import {
  requestCode,
  requestedModelName,
  type AssetRequest,
  type RequestStatus,
  type ReviewDecision,
} from "@/services/requests";
import type { User } from "@/services/session";
import { DetailSection, formatStatus } from "@/shared/asset-ui";
import { useRecordMutation } from "@/shared/record-action";
import { RowDetailButton, useLinkedRowDetails } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import {
  ExportCsvButton,
  matches,
  nameOf,
  stamp,
  useRecords,
  WorkflowChips,
  WorkflowFilterBar,
  WorkflowFilter,
  WorkflowMetrics,
  WorkflowSearch,
  WorkflowTable,
  type Named,
} from "@/shared/workflow-ui";

const tones = {
  PENDING: "warning",
  APPROVED: "info",
  FULFILLED: "positive",
  REJECTED: "danger",
  CANCELLED: "neutral",
} as const;
const queueStatuses = ["PENDING", "APPROVED", "REJECTED"] as const;
type QueueFilter = (typeof queueStatuses)[number] | "";
interface Department extends Named {
  managerId: number | null;
}

const queueHeaders = [
  "Request ID",
  "Requester",
  "Department",
  "Category",
  "Requested Model",
  "Reason",
  "Submitted Date",
  "Status",
];
const modelLabel = (row: AssetRequest) =>
  row.model ? requestedModelName(row.model) : "Any in category";
const departmentLabel = (row: AssetRequest) =>
  row.requester.department?.name ?? "No department";
const filterOption = ({ id, name }: Named) => ({
  value: String(id),
  label: name,
});

function exportQueue(rows: AssetRequest[]) {
  downloadCsv("assetflow-approvals.csv", [
    queueHeaders,
    ...rows.map((row) => [
      requestCode(row.id),
      nameOf(row.requester),
      departmentLabel(row),
      row.category.name,
      modelLabel(row),
      row.reason,
      stamp(row.createdAt),
      formatStatus(row.status),
    ]),
  ]);
}

function QueueStatus({ status }: { status: RequestStatus }) {
  return <DashStatus label={formatStatus(status)} tone={tones[status]} />;
}

function ReviewForm({
  row,
  pending,
  error,
  submit,
}: {
  row: AssetRequest;
  pending: boolean;
  error?: unknown;
  submit: (decision: ReviewDecision, remarks: string) => void;
}) {
  const [remarks, setRemarks] = useState("");
  const [decision, setDecision] = useState<ReviewDecision | null>(null);
  const [requireRemarks, setRequireRemarks] = useState(false);
  const remarksInput = useRef<HTMLTextAreaElement>(null);
  const focusConfirmation = useCallback(
    (heading: HTMLHeadingElement | null) => heading?.focus(),
    [],
  );
  const approve = decision === "APPROVED";
  const action = approve ? "approval" : "rejection";

  function choose(next: ReviewDecision) {
    if (next === "REJECTED" && !remarks.trim()) {
      setRequireRemarks(true);
      remarksInput.current?.focus();
      return;
    }
    setRequireRemarks(false);
    setDecision(next);
  }

  return (
    <section aria-label="Record decision" className="dash-panel grid gap-3 p-4">
      <div className="grid gap-1.5">
        <Label htmlFor="review-remarks">Decision Remarks</Label>
        <Textarea
          id="review-remarks"
          ref={remarksInput}
          value={remarks}
          maxLength={1000}
          readOnly={Boolean(decision)}
          aria-invalid={requireRemarks}
          aria-describedby="review-remarks-guidance"
          placeholder="Add review notes or rejection rationale…"
          onChange={(event) => {
            setRemarks(event.target.value);
            if (event.target.value.trim()) setRequireRemarks(false);
          }}
        />
        <p
          id="review-remarks-guidance"
          role={requireRemarks ? "alert" : undefined}
          className={
            requireRemarks
              ? "text-xs text-destructive"
              : "text-xs text-muted-foreground"
          }
        >
          {requireRemarks
            ? "Enter remarks to reject this request."
            : "Remarks are required for rejection and optional for approval."}
        </p>
      </div>
      {decision ? (
        <div className="grid gap-3 rounded-sm border bg-[var(--dash-inset)] p-3">
          <div>
            <h3 className="dash-title" tabIndex={-1} ref={focusConfirmation}>
              Confirm {action} for {requestCode(row.id)}
            </h3>
            <p className="text-xs text-muted-foreground">
              {approve
                ? "The request will move to the Asset Manager for fulfillment."
                : "The rejection and your remarks will be recorded with the request."}
            </p>
          </div>
          {Boolean(error) && (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage(error)}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => {
                setDecision(null);
                remarksInput.current?.focus();
              }}
            >
              Back
            </Button>
            <Button
              type="button"
              variant={approve ? "default" : "destructive"}
              disabled={pending}
              onClick={() => submit(decision, remarks.trim())}
            >
              {pending && (
                <LoaderCircle
                  className="animate-spin"
                  aria-hidden="true"
                  data-icon="inline-start"
                />
              )}
              {pending ? "Recording…" : "Confirm & Record"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="destructive"
            onClick={() => choose("REJECTED")}
          >
            Reject Request
          </Button>
          <Button type="button" onClick={() => choose("APPROVED")}>
            Approve Request
          </Button>
        </div>
      )}
    </section>
  );
}

function ReviewDialog({
  row,
  user,
  close,
  restoreFocus,
  refresh,
}: {
  row?: AssetRequest;
  user: User;
  close: () => void;
  restoreFocus: () => void;
  refresh: () => void;
}) {
  const review = useRecordMutation();
  const own = row?.requestedBy === user.id;
  const canReview = row?.status === "PENDING" && !own;
  const recordingDecision = canReview && review.isPending;
  const notice =
    row?.status === "APPROVED"
      ? "This request is approved and awaiting fulfillment."
      : row?.status === "PENDING"
        ? "Another authorized reviewer must decide your request."
        : "This request is closed for review.";
  return (
    <Dialog
      open={Boolean(row)}
      onOpenChange={(open) => {
        if (!open && !recordingDecision) {
          review.reset();
          close();
        }
      }}
    >
      <DialogContent
        className="sm:max-w-2xl"
        onEscapeKeyDown={(event) => {
          if (recordingDecision) event.preventDefault();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Asset Request Details</DialogTitle>
          <DialogDescription className="dash-mono">
            {row && requestCode(row.id)}
          </DialogDescription>
        </DialogHeader>
        {row && (
          <>
            <DetailSection
              title="Request Information"
              fields={[
                {
                  label: "Requester",
                  value: <><UserProfileLink person={row.requester} />{own && " (You)"}</>,
                },
                { label: "Department", value: departmentLabel(row) },
                { label: "Asset Category", value: row.category.name },
                { label: "Requested Model", value: modelLabel(row) },
                {
                  label: "Submission Date",
                  value: (
                    <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time>
                  ),
                },
                {
                  label: "Current Status",
                  value: <QueueStatus status={row.status} />,
                },
                {
                  label: "Reason",
                  value: (
                    <span className="whitespace-pre-wrap">{row.reason}</span>
                  ),
                },
                {
                  label: "Specifications",
                  value: row.specifications && (
                    <span className="whitespace-pre-wrap">
                      {row.specifications}
                    </span>
                  ),
                },
              ]}
            />
            <section className="dash-panel grid gap-2 p-4">
              <h3 className="dash-title">Approval Decision History</h3>
              {row.approvals.length ? (
                [...row.approvals]
                  .sort((a, b) => b.decidedAt.localeCompare(a.decidedAt))
                  .map((entry) => (
                    <div
                      key={entry.id}
                      className="grid gap-2 border-t pt-2 text-sm"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <QueueStatus status={entry.decision} />
                        <UserProfileLink person={entry.approver} />
                        <time
                          className="dash-mono sm:ml-auto"
                          dateTime={entry.decidedAt}
                        >
                          {stamp(entry.decidedAt)}
                        </time>
                      </div>
                      {entry.remarks && (
                        <p className="wrap-break-word whitespace-pre-wrap text-muted-foreground">
                          {entry.remarks}
                        </p>
                      )}
                    </div>
                  ))
              ) : (
                <p className="text-xs text-muted-foreground">
                  No decision recorded yet.
                </p>
              )}
            </section>
            {canReview ? (
              <ReviewForm
                key={row.id}
                row={row}
                pending={review.isPending}
                error={review.error}
                submit={(decision, remarks) => {
                  review.mutate(
                    {
                      endpoint: `/requests/${row.id}/review`,
                      method: "POST",
                      body: { decision, remarks: remarks || undefined },
                    },
                    {
                      onSuccess: () => {
                        toast.success(
                          `${requestCode(row.id)} ${decision.toLowerCase()}`,
                        );
                        close();
                      },
                      onError: (error) => {
                        if (
                          error instanceof ApiError &&
                          [400, 409].includes(error.status)
                        )
                          refresh();
                      },
                    },
                  );
                }}
              />
            ) : (
              <p className="flex items-start gap-2 rounded-sm border bg-[var(--info-surface)] p-3 text-sm text-[var(--info-text)]">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {notice}
              </p>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function ApprovalsQueue({ user, exportTarget }: { user: User; exportTarget: HTMLElement | null }) {
  const list = useRecords<AssetRequest>("/requests", true, {
    reviewQueue: true,
  });
  const departments = useRecords<Department>("/departments");
  const [status, setStatus] = useState<QueueFilter>("PENDING");
  const [department, setDepartment] = useState("");
  const [category, setCategory] = useState("");
  const [range, setRange] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const details = useLinkedRowDetails("request");
  const admin = user.roles.includes("ADMIN");
  const rows = list.data ?? [];
  const scope = departments.data?.filter(
    (item) => admin || item.managerId === user.id,
  );
  const displayedDepartments = scope ?? [
    ...new Map(
      rows.flatMap((row) =>
        row.requester.department
          ? [[row.requester.department.id, row.requester.department] as const]
          : [],
      ),
    ).values(),
  ];
  const categories = [
    ...new Map(rows.map((row) => [row.categoryId, row.category])).values(),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const scopeLabel = admin
    ? "All departments"
    : scope?.length
      ? scope.map(({ name }) => name).join(", ")
      : scope
        ? "No managed departments"
        : "Managed departments";
  const counts = { PENDING: 0, APPROVED: 0, REJECTED: 0 };
  for (const row of rows) {
    if (
      row.status === "PENDING" ||
      row.status === "APPROVED" ||
      row.status === "REJECTED"
    )
      counts[row.status]++;
  }
  const since = Date.now() - Number(range) * 86_400_000;
  const filtered = rows.filter(
    (row) =>
      (!status || row.status === status) &&
      (!department ||
        String(row.requester.department?.id ?? "none") === department) &&
      (!category || String(row.categoryId) === category) &&
      (!range || Date.parse(row.createdAt) >= since) &&
      matches(
        search,
        requestCode(row.id),
        String(row.id),
        nameOf(row.requester),
        departmentLabel(row),
        row.category.name,
        modelLabel(row),
        row.reason,
      ),
  );
  const hasFilters = Boolean(department || category || range || search.trim());
  function change<T extends string>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  }

  return (
    <div className="grid min-w-0 gap-5">
      {exportTarget && createPortal(
        <ExportCsvButton disabled={!list.isSuccess || !filtered.length} onClick={() => exportQueue(filtered)} />,
        exportTarget,
      )}
      <WorkflowMetrics
        cards={[
          {
            label: "Pending Decision",
            value: list.isSuccess ? counts.PENDING : "—",
            icon: ClipboardClock,
            color: "var(--dash-warning)",
            description: "Awaiting manager review",
          },
          {
            label: "Approved",
            value: list.isSuccess ? counts.APPROVED : "—",
            icon: CircleCheck,
            color: "var(--dash-assigned)",
            description: "Awaiting Asset Manager fulfillment",
          },
          {
            label: "Rejected",
            value: list.isSuccess ? counts.REJECTED : "—",
            icon: CircleX,
            color: "var(--dash-lost)",
            description: "Closed with remarks",
          },
          {
            label: "Department Scope",
            value: scope?.length ?? "—",
            icon: Building2,
            description: scopeLabel,
          },
        ]}
      />
      <WorkflowFilterBar
        label="Approval filters"
        chips={
          <WorkflowChips<QueueFilter>
            label="Request status"
            value={status}
            change={change<QueueFilter>(setStatus)}
            items={[
              ...queueStatuses.map((value) => ({
                value,
                label: formatStatus(value),
                count: list.isSuccess ? counts[value] : undefined,
              })),
              {
                value: "",
                label: "All Statuses",
                count: list.isSuccess ? rows.length : undefined,
              },
            ]}
          />
        }
      >
        <WorkflowSearch
          label="Search ID, requester, model…"
          value={search}
          change={change(setSearch)}
        />
        <WorkflowFilter
          label="Filter by department"
          value={department}
          onChange={change(setDepartment)}
          options={[
            { value: "", label: "Department: All" },
            ...displayedDepartments.map(filterOption),
            ...(rows.some((row) => !row.requester.department)
              ? [{ value: "none", label: "No department" }]
              : []),
          ]}
        />
        <WorkflowFilter
          label="Filter by category"
          value={category}
          onChange={change(setCategory)}
          options={[
            { value: "", label: "Category: All" },
            ...categories.map(filterOption),
          ]}
        />
        <WorkflowFilter
          label="Filter by submission date"
          value={range}
          onChange={change(setRange)}
          options={[
            { value: "", label: "Submitted: Any Date" },
            { value: "7", label: "Last 7 Days" },
            { value: "30", label: "Last 30 Days" },
          ]}
        />
      </WorkflowFilterBar>
      <WorkflowTable
        title="Approval Requests"
        unit="requests"
        rows={filtered}
        headers={queueHeaders}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        empty={
          status === "PENDING" && !hasFilters
            ? "No pending approvals"
            : "No matching requests"
        }
        emptyAction={
          hasFilters && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setDepartment("");
                setCategory("");
                setRange("");
                setSearch("");
                setPage(1);
              }}
            >
              Reset Filters
            </Button>
          )
        }
        render={(row) => (
          <>
            <TableCell className="px-3">
              <RowDetailButton
                className="font-mono text-xs font-medium"
                aria-label={`Details for ${requestCode(row.id)}`}
                onClick={(event) => details.open(event, row.id)}
              >
                {requestCode(row.id)}
              </RowDetailButton>
            </TableCell>
            <TableCell className="px-3 text-xs">
              <UserProfileLink person={row.requester} />
              {row.requestedBy === user.id && (
                <span className="text-muted-foreground"> (You)</span>
              )}
            </TableCell>
            <TableCell className="px-3 text-xs text-muted-foreground">
              {departmentLabel(row)}
            </TableCell>
            <TableCell className="px-3 text-xs">{row.category.name}</TableCell>
            <TableCell className="px-3 text-xs">{modelLabel(row)}</TableCell>
            <TableCell className="max-w-56 px-3 text-xs text-muted-foreground">
              <span className="line-clamp-2 min-w-24 wrap-break-word whitespace-normal">
                {row.reason}
              </span>
            </TableCell>
            <TableCell className="dash-mono px-3">
              <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time>
            </TableCell>
            <TableCell className="px-3">
              <QueueStatus status={row.status} />
            </TableCell>
          </>
        )}
      />
      <ReviewDialog
        row={rows.find((row) => row.id === details.id)}
        user={user}
        close={details.close}
        restoreFocus={details.restoreFocus}
        refresh={() => void list.refetch()}
      />
    </div>
  );
}
