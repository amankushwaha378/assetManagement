import { sortRecords } from "@/components/data-table/record-sort";
import { useRecordSort } from "@/hooks/use-record-sort";
import type { useSearchFilter } from "@/hooks/use-debounced-search";
import { TableCell } from "@/components/ui/table";
import { ClipboardCheck, UserRoundCog, Wrench } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { formatStatus, nameOf, stamp } from "@/lib/record-format";
import { AssetIdentity } from "@/shared/asset-ui";
import { choices } from "@/shared/record-action";
import { RecordRowMenu, type RecordRowAction } from "@/shared/record-row-menu";
import { RowDetailButton } from "@/shared/row-action";
import {
  modelOf, ResetFiltersButton, WorkflowChips, WorkflowFilterBar, WorkflowFilter,
  WorkflowSearch, WorkflowStatus, WorkflowTable,
} from "@/shared/workflow-ui";
import type { useIncidentReports } from "@/hooks/useMaintenance";
import { canCreateTask } from "../lib/incident-actions";
import { isOpenReport, type Report, type Staff, type Task } from "../lib/maintenance.types";
import { ReviewReport } from "./ReviewReport";
import { CreateTask, TechnicianAssignment } from "./TaskForms";

const columnPriorities = {
  Asset: "medium",
  "Report Type": "medium",
  "Incident Date": "medium",
  "Reported Date": "wide",
  Description: "wide",
  Resolution: "wide",
} as const;

function reportActions(
  report: Report,
  task: Task | undefined,
  staff: Staff[],
  reports: Report[],
): RecordRowAction[] {
  const actions: RecordRowAction[] = [];
  if (isOpenReport(report))
    actions.push({
      label: "Review Report",
      icon: ClipboardCheck,
      render: (dialog) => <ReviewReport report={report} dialog={dialog} />,
    });
  if (canCreateTask(report))
    actions.push({
      label: "Create Maintenance Task",
      icon: Wrench,
      render: (dialog) => (
        <CreateTask
          staff={staff}
          reports={reports}
          fromReport={report}
          close={() => dialog.control.onOpenChange(false)}
          onCloseAutoFocus={dialog.onCloseAutoFocus}
        />
      ),
    });
  else if (isOpenReport(report) && report.reportType === "DAMAGE")
    actions.push({
      label: "Create Maintenance Task",
      icon: Wrench,
      unavailableReason: ["LOST", "RETIRED"].includes(report.asset.status)
        ? `The asset is ${formatStatus(report.asset.status).toLowerCase()}.`
        : "A maintenance task is already open for this asset.",
    });
  if (task && task.asset.status !== "LOST")
    actions.push({
      label: task.technician ? "Reassign Technician" : "Assign Technician",
      icon: UserRoundCog,
      render: (dialog) => (
        <TechnicianAssignment task={task} staff={staff} dialog={dialog} />
      ),
    });
  return actions;
}

export function DamageReportQueue({
  reportsQuery,
  visibleReports,
  reports,
  staff,
  openTasksByReport,
  status,
  statusOptions,
  setStatus,
  reportType,
  setReportType,
  reportSearchInput,
  resetReportSearch,
  reportPage,
  setReportPage,
  openReport,
  actions,
}: {
  reportsQuery: ReturnType<typeof useIncidentReports>;
  visibleReports: Report[];
  reports: Report[];
  staff: Staff[];
  openTasksByReport: ReadonlyMap<number, Task>;
  status: string;
  statusOptions: string[];
  setStatus: (value: string) => void;
  reportType: string;
  setReportType: (value: string) => void;
  reportSearchInput: ReturnType<typeof useSearchFilter>["searchInput"];
  resetReportSearch: () => void;
  reportPage: number;
  setReportPage: (page: number) => void;
  openReport: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
  actions: ReactNode;
}) {
  const sort = useRecordSort(setReportPage);
  return (
    <>
      <WorkflowFilterBar
        responsive
        label="Damage Report Filters"
        chips={
          <WorkflowChips
            segmented
            label="Report type"
            value={reportType}
            change={(value) => {
              setReportType(value);
              setReportPage(1);
            }}
            items={[
              { value: "", label: "All Reports" },
              ...choices("DAMAGE", "LOSS"),
            ]}
          />
        }
        actions={actions}
        search={
          <WorkflowSearch
            label="Search damage and loss reports…"
            placeholder="Search reports…"
            {...reportSearchInput}
          />
        }
      >
        <WorkflowFilter
          label="Report status"
          fieldLabel="Status"
          value={status}
          onChange={setStatus}
          options={[{ value: "", label: "All" }, ...choices(...statusOptions)]}
        />
        <ResetFiltersButton
          disabled={
            !reportSearchInput.value.trim() &&
            !reportType &&
            !status &&
            sort.value === "newest"
          }
          onReset={() => {
            resetReportSearch();
            setReportType("");
            setStatus("");
            sort.onChange("newest");
          }}
        />
      </WorkflowFilterBar>
      <WorkflowTable
        title="Damage & Loss Reports"
        unit="reports"
        rows={sortRecords(
          visibleReports,
          sort.value,
          (report) => report.createdAt,
          {
            name: (report) => report.asset.assetTag,
            due: (report) => report.incidentDate,
          },
        )}
        page={reportPage}
        setPage={setReportPage}
        loading={reportsQuery.isPending}
        error={reportsQuery.error}
        retry={() => void reportsQuery.refetch()}
        empty="No matching damage or loss reports"
        columnPriorities={columnPriorities}
        sortHeaders={{
          Asset: sort.name,
          "Incident Date": sort.due,
          "Reported Date": sort.date,
        }}
        headers={[
          "Report ID",
          "Asset",
          "Report Type",
          "Reported By",
          "Incident Date",
          "Reported Date",
          "Status",
          "Description",
          "Resolution",
          "Actions",
        ]}
        render={(report) => {
          const assetIdentity = (
            <AssetIdentity
              label={modelOf(report.asset)}
              tag={report.asset.assetTag}
            />
          );
          return (
            <>
              <TableCell>
                <RowDetailButton
                  id={`maintenance-detail-DHR-${report.id}`}
                  data-row-action={undefined}
                  className="cursor-pointer rounded-sm font-mono text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
                  aria-label={`Details for DHR-${report.id}`}
                  onClick={(event) => openReport(event, report.id)}
                >
                  DHR-{report.id}
                </RowDetailButton>
                <div className="@min-[36rem]/responsive-table:hidden">
                  {assetIdentity}
                </div>
              </TableCell>
              <TableCell data-column-priority={columnPriorities.Asset}>
                {assetIdentity}
              </TableCell>
              <TableCell data-column-priority={columnPriorities["Report Type"]}>
                <WorkflowStatus status={report.reportType} />
              </TableCell>
              <TableCell className="text-xs">
                {nameOf(report.reportedBy)}
              </TableCell>
              <TableCell
                data-column-priority={columnPriorities["Incident Date"]}
                className="dash-mono"
              >
                <time dateTime={report.incidentDate}>
                  {report.incidentDate}
                </time>
              </TableCell>
              <TableCell
                data-column-priority={columnPriorities["Reported Date"]}
                className="dash-mono"
              >
                <time dateTime={report.createdAt}>
                  {stamp(report.createdAt)}
                </time>
              </TableCell>
              <TableCell>
                <div className="mb-1 @min-[36rem]/responsive-table:hidden">
                  <WorkflowStatus status={report.reportType} />
                </div>
                <WorkflowStatus status={report.status} />
              </TableCell>
              <TableCell
                data-column-priority={columnPriorities.Description}
                className="max-w-48 text-xs"
                title={report.description}
              >
                <span className="line-clamp-2 min-w-20 wrap-anywhere">
                  {report.description}
                </span>
              </TableCell>
              <TableCell
                data-column-priority={columnPriorities.Resolution}
                className="max-w-44 text-xs"
                title={report.resolution ?? undefined}
              >
                <span className="line-clamp-2 min-w-16 wrap-anywhere">
                  {report.resolution ?? "—"}
                </span>
              </TableCell>
              <TableCell className="w-px text-right">
                <RecordRowMenu
                  recordCode={`DHR-${report.id}`}
                  detailButtonId={`maintenance-detail-DHR-${report.id}`}
                  actions={reportActions(
                    report,
                    openTasksByReport.get(report.id),
                    staff,
                    reports,
                  )}
                />
              </TableCell>
            </>
          );
        }}
      />
    </>
  );
}
