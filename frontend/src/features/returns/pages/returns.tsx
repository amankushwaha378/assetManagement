import {
  sortRecords,
  useRecordSort,
} from "@/components/data-table/record-sort";
import { DialogForm } from "@/components/forms/dialog-form";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { AssetIdentity } from "@/shared/asset-ui";
import { useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CircleX,
  ClipboardCheck,
  Download,
  Info,
  MoreVertical,
  PackageCheck,
  RotateCcw,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router-dom";
import { useUrlFilter } from "@/lib/use-url-filter";
import { toast } from "sonner";
import { z } from "zod";
import { dateWithTodayLimit, todayDate } from "@/lib/calendar-date";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TableCell } from "@/components/ui/table";
import { errorMessage } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import type { User } from "@/features/auth/session";
import { ErrorState } from "@/components/common/feedback";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { useRecordMutation } from "@/shared/record-action";
import { UnavailableRowAction } from "@/shared/record-row-menu";
import { RowDetailButton } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import {
  ResetFiltersButton,
  WorkflowChips,
  WorkflowFilterBar,
  WorkflowFilter,
  WorkflowHeader,
  WorkflowSearch,
  WorkflowTable,
  matches,
  useRecords,
  type Named,
} from "@/shared/workflow-ui";
import type { ReturnRow } from "../api/returns";
import {
  ReturnConfirmation,
  ReturnDialog,
  ReturnInspectionDialog,
  type ReturnConfirmationAction,
} from "../components/return-dialog";
import {
  isOpen,
  queueStages,
  returnCode,
  ReturnStatus,
  stages,
  type Stage,
} from "../return-status";
import { nameOf, stamp, type Person } from "@/lib/record-format";

const headers = [
  "Return ID",
  "Asset",
  "Assigned To",
  "Reason",
  "Expected Return Date",
  "Initiated Date",
  "Status",
];
const columnPriorities = {
  Asset: "medium",
  Reason: "wide",
  "Expected Return Date": "medium",
  "Initiated Date": "wide",
} as const;

interface ActiveAssignment {
  id: number;
  assetTag: string;
  modelName: string;
  assignedTo: Person;
}

const reasons = [
  "Hardware Upgrade",
  "Offboarding / Departure",
  "Malfunction / Repair",
  "Project Completion",
  "Lease Expiration",
];
const initiation = z.object({
  assignmentId: z.string().min(1, "Select an active assignment."),
  reason: z.enum(reasons),
  expectedReturnDate: dateWithTodayLimit("Expected return date", "min"),
});
function InitiateReturn({
  rows,
  ready,
}: {
  rows: ReturnRow[];
  ready: boolean;
}) {
  const [open, setOpen] = useState(false);
  const assignments = useRecords<ActiveAssignment>("/assignments", open, {
    activeOnly: true,
  });
  const mutation = useRecordMutation();
  const form = useForm<z.infer<typeof initiation>>({
    resolver: zodResolver(initiation),
    defaultValues: { assignmentId: "", expectedReturnDate: "" },
  });
  const openAssignments = new Set(
    rows
      .filter(({ status }) => isOpen(status))
      .map(({ assignmentId }) => assignmentId),
  );
  const eligible = (assignments.data ?? []).filter(
    ({ id }) => !openAssignments.has(id),
  );

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) {
      form.reset();
      mutation.reset();
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button disabled={!ready}>
          <RotateCcw data-icon="inline-start" />
          Initiate Return
        </Button>
      </DialogTrigger>
      <DialogContent className="responsive-workflow-dialog max-w-[30rem]">
        <DialogHeader>
          <DialogTitle>Initiate Asset Return</DialogTitle>
          <DialogDescription>
            Create an intake return record for an active assignment.
          </DialogDescription>
        </DialogHeader>
        <DialogForm
          className="grid gap-4"
          onSubmit={form.handleSubmit((values) =>
            mutation.mutate(
              {
                endpoint: "/returns",
                method: "POST",
                body: values,
              },
              {
                onSuccess: () => {
                  toast.success("Return initiated");
                  changeOpen(false);
                },
              },
            ),
          )}
        >
          <FormField
            control={form.control}
            name="assignmentId"
            label="Active Assignment"
            type="select"
            required
            wrapSelectLabel
            disabled={!eligible.length || mutation.isPending}
            options={eligible.map((row) => ({
              value: String(row.id),
              label: `ASG-${row.id} · ${row.assetTag} · ${row.modelName} · ${nameOf(row.assignedTo)}`,
            }))}
          />
          <p className="text-xs text-muted-foreground">
            {assignments.isPending
              ? "Loading active assignments…"
              : assignments.isSuccess && !eligible.length
                ? "No active assignments are eligible for return."
                : "Only active assignments without an open return are eligible."}
          </p>
          {assignments.isError && (
            <ErrorState
              message={errorMessage(assignments.error)}
              retry={() => void assignments.refetch()}
            />
          )}
          <FormField
            control={form.control}
            name="reason"
            label="Return Reason"
            type="select"
            required
            wrapSelectLabel
            options={reasons.map((reason) => ({
              value: reason,
              label: reason,
            }))}
            disabled={mutation.isPending}
          />
          <FormField
            control={form.control}
            name="expectedReturnDate"
            label="Expected Return Date"
            type="date"
            todayLimit="min"
            required
            disabled={mutation.isPending}
          />
          <p className="flex gap-2 rounded-sm border bg-[var(--info-surface)] p-2.5 text-xs text-[var(--info-text)]">
            <Info className="size-4 shrink-0" aria-hidden="true" />
            The asset stays in its current assignment until an Asset Manager
            confirms receipt, inspects it, and completes the return.
          </p>
          {mutation.isError && (
            <ErrorState message={errorMessage(mutation.error)} />
          )}
          <DialogFooter>
            <Button
              variant="outline"
              type="button"
              onClick={() => changeOpen(false)}
            >
              Cancel
            </Button>
            {eligible.length ? (
              <SubmitButton pending={mutation.isPending}>
                Create Return
              </SubmitButton>
            ) : (
              <Button type="submit" disabled>
                Create Return
              </Button>
            )}
          </DialogFooter>
        </DialogForm>
      </DialogContent>
    </Dialog>
  );
}

function exportReturns(rows: ReturnRow[]) {
  const csvRows = [
    headers,
    ...rows.map((row) => [
      returnCode(row.id),
      `${row.assetTag} · ${row.modelName}`,
      [nameOf(row.custodian), row.custodian.department?.name]
        .filter(Boolean)
        .join(" · "),
      row.reason ?? "",
      row.expectedReturnDate ?? "",
      row.createdAt,
      stages[row.status].label,
    ]),
  ];
  downloadCsv("assetflow-returns.csv", csvRows);
}

function ReturnRowActions({
  row,
  user,
  fallbackFocus,
}: {
  row: ReturnRow;
  user: User;
  fallbackFocus: () => void;
}) {
  const [action, setAction] = useState<
    ReturnConfirmationAction | "inspect" | null
  >(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  function restoreFocus() {
    if (menuButton.current?.isConnected && !menuButton.current.disabled) {
      menuButton.current.focus();
    } else {
      const detailsButton = document.getElementById(`return-detail-${row.id}`);
      if (detailsButton) detailsButton.focus();
      else fallbackFocus();
    }
  }

  return (
    <>
      {isOpen(row.status) && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              ref={menuButton}
              type="button"
              variant="outline"
              size="icon-sm"
              className="size-7 rounded-sm bg-[var(--dash-raised)] pointer-coarse:size-11"
              aria-label={`Actions for ${returnCode(row.id)}`}
            >
              <MoreVertical aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="min-w-56"
            onCloseAutoFocus={(event) => {
              if (action) event.preventDefault();
            }}
          >
            {row.status === "INITIATED" && (
              <>
                <DropdownMenuItem onSelect={() => setAction("receive")}>
                  <PackageCheck aria-hidden="true" />
                  Confirm Physical Receipt
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => setAction("cancel")}
                >
                  <CircleX aria-hidden="true" />
                  Cancel Return
                </DropdownMenuItem>
              </>
            )}
            {(row.status === "RECEIVED" || row.status === "INSPECTED") && (
              <DropdownMenuItem onSelect={() => setAction("inspect")}>
                <ClipboardCheck aria-hidden="true" />
                {row.status === "RECEIVED" ? "Inspect Asset" : "Edit Inspection"}
              </DropdownMenuItem>
            )}
            {row.status === "INITIATED" && (
              <UnavailableRowAction
                label="Inspect Asset"
                icon={ClipboardCheck}
                reason="Confirm physical receipt first."
              />
            )}
            {row.status === "RECEIVED" && (
              <UnavailableRowAction
                label="Complete Return"
                icon={PackageCheck}
                reason="Save the inspection first."
              />
            )}
            {row.status === "INSPECTED" && (
              <DropdownMenuItem onSelect={() => setAction("complete")}>
                <PackageCheck aria-hidden="true" />
                Complete Return
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {action === "inspect" ? (
        <ReturnInspectionDialog
          id={row.id}
          user={user}
          close={() => setAction(null)}
          restoreFocus={restoreFocus}
        />
      ) : (
        action && (
          <ReturnConfirmation
            id={row.id}
            action={action}
            restoreFocus={restoreFocus}
            control={{
              open: true,
              onOpenChange: (open) => {
                if (!open) setAction(null);
              },
            }}
          />
        )
      )}
    </>
  );
}

export default function Returns({ user }: { user: User }) {
  const list = useRecords<ReturnRow>("/returns");
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useUrlFilter<string>(
    "status",
    ["open", ...queueStages, "CANCELLED"],
    "open",
  );
  const [department, setDepartment] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const opener = useRef<HTMLButtonElement | null>(null);
  const exportButton = useRef<HTMLButtonElement>(null);
  const requestedId = Number(params.get("return"));
  const detailId =
    Number.isSafeInteger(requestedId) && requestedId > 0 ? requestedId : null;
  const rows = list.data ?? [];
  const today = todayDate();
  const overdue = (row: ReturnRow) =>
    row.status === "INITIATED" &&
    Boolean(row.expectedReturnDate && row.expectedReturnDate < today);
  const count = (stage: string) =>
    rows.filter((row) =>
      stage === "open" ? isOpen(row.status) : row.status === stage,
    ).length;
  const filtered = sortRecords(
    rows.filter(
      (row) =>
        (status === "open" ? isOpen(row.status) : row.status === status) &&
        (!department || String(row.custodian.department?.id) === department) &&
        matches(
          search,
          returnCode(row.id),
          row.assetTag,
          row.modelName,
          nameOf(row.custodian),
          row.reason,
        ),
    ),
    sort.value,
    (row) => row.createdAt,
    { name: (row) => row.assetTag, due: (row) => row.expectedReturnDate },
  );
  const departments = new Map<number, Named>();
  for (const row of rows) {
    if (row.custodian.department)
      departments.set(row.custodian.department.id, row.custodian.department);
  }
  const filter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };
  const reset = () => {
    setStatus("open");
    setDepartment("");
    resetSearch();
    sort.onChange("newest");
  };
  function showReturn(id: number | null) {
    const next = new URLSearchParams(params);
    if (id) next.set("return", String(id));
    else next.delete("return");
    setParams(next, { replace: true });
  }
  return (
    <div className="grid min-w-0 gap-5">
      <WorkflowHeader
        compact
        title="Returns & Inspections"
        description="Track hardware return intake, physical receipt confirmation, condition inspection, and inventory routing."
      />
      <WorkflowFilterBar
        responsive
        label="Filter returns"
        chips={
          <WorkflowChips
            segmented
            label="Return stage"
            value={status}
            change={filter(setStatus)}
            items={[
              { value: "open", label: "All Open", count: count("open") },
              ...[
                ...queueStages,
                ...(count("CANCELLED") ? ["CANCELLED" as const] : []),
              ].map((stage) => ({
                value: stage,
                label: stages[stage].label,
                count: count(stage),
              })),
            ]}
          />
        }
        actions={
          <>
            <Button
              ref={exportButton}
              type="button"
              variant="outline"
              disabled={!list.isSuccess || !filtered.length}
              onClick={() => exportReturns(filtered)}
            >
              <Download data-icon="inline-start" aria-hidden="true" />
              Export CSV
            </Button>
            <InitiateReturn rows={rows} ready={list.isSuccess} />
          </>
        }
        search={
          <WorkflowSearch
            label="Search ID, tag, employee…"
            placeholder="Search returns…"
            {...searchInput}
          />
        }
      >
        <WorkflowFilter
          label="Department"
          value={department}
          onChange={filter(setDepartment)}
          options={[
            { value: "", label: "All" },
            ...[...departments.values()]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map(({ id, name }) => ({ value: String(id), label: name })),
          ]}
        />
        <ResetFiltersButton
          disabled={
            status === "open" &&
            !department &&
            !search.trim() &&
            sort.value === "newest"
          }
          onReset={reset}
        />
      </WorkflowFilterBar>
      <WorkflowTable
        title={
          status === "open"
            ? "Open Returns Queue"
            : stages[status as Stage].title
        }
        unit="returns"
        rows={filtered}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        sortHeaders={{
          Asset: sort.name,
          "Initiated Date": sort.date,
          "Expected Return Date": sort.due,
        }}
        headers={[...headers, "Actions"]}
        columnPriorities={columnPriorities}
        empty="No returns match your current filters"
        emptyAction={
          <>
            <p className="text-xs text-muted-foreground">
              Adjust the stage, department, or search to view matching return
              records.
            </p>
          </>
        }
        render={(row) => {
          const isOverdue = overdue(row);
          const assetIdentity = (
            <AssetIdentity label={row.modelName} tag={row.assetTag} />
          );
          return (
            <>
              <TableCell>
                <RowDetailButton
                  id={`return-detail-${row.id}`}
                  data-row-action={undefined}
                  className="cursor-pointer rounded-sm font-mono text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
                  aria-label={`Details for ${returnCode(row.id)}`}
                  onClick={(event) => {
                    opener.current = event.currentTarget;
                    showReturn(row.id);
                  }}
                >
                  {returnCode(row.id)}
                </RowDetailButton>
                <div className="@min-[36rem]/responsive-table:hidden">
                  {assetIdentity}
                </div>
              </TableCell>
              <TableCell data-column-priority={columnPriorities.Asset}>
                {assetIdentity}
              </TableCell>
              <TableCell>
                <div className="grid gap-0.5">
                  <span className="text-xs @min-[36rem]/responsive-table:text-sm">
                    {nameOf(row.custodian)}
                  </span>
                  <span className="hidden text-xs text-muted-foreground @min-[36rem]/responsive-table:block">
                    {row.custodian.department?.name ?? "—"}
                  </span>
                </div>
              </TableCell>
              <TableCell
                data-column-priority={columnPriorities.Reason}
                className="max-w-56"
              >
                <span className="line-clamp-2 min-w-20 wrap-anywhere">
                  {row.reason ?? "—"}
                </span>
              </TableCell>
              <TableCell
                data-column-priority={columnPriorities["Expected Return Date"]}
                className="dash-mono"
              >
                {row.expectedReturnDate ? (
                  <time dateTime={row.expectedReturnDate}>
                    {stamp(row.expectedReturnDate)}
                  </time>
                ) : (
                  "—"
                )}
                {isOverdue && (
                  <span className="block text-[var(--dash-lost)]">Overdue</span>
                )}
              </TableCell>
              <TableCell
                data-column-priority={columnPriorities["Initiated Date"]}
                className="dash-mono"
              >
                <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time>
              </TableCell>
              <TableCell>
                <ReturnStatus status={row.status} />
                {isOverdue && (
                  <div className="mt-1 @min-[36rem]/responsive-table:hidden">
                    <DashStatus label="Overdue" tone="danger" />
                  </div>
                )}
              </TableCell>
              <TableCell className="w-px text-right">
                <ReturnRowActions
                  row={row}
                  user={user}
                  fallbackFocus={() => {
                    if (exportButton.current && !exportButton.current.disabled)
                      exportButton.current.focus();
                    else document.getElementById("stitch-main")?.focus();
                  }}
                />
              </TableCell>
            </>
          );
        }}
      />
      <ReturnDialog
        id={detailId}
        user={user}
        close={() => showReturn(null)}
        restoreFocus={() => {
          if (opener.current?.isConnected) opener.current.focus();
          else exportButton.current?.focus();
        }}
      />
    </div>
  );
}
