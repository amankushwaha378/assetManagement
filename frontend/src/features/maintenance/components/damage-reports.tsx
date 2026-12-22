import { sortRecords, useRecordSort } from "@/components/data-table/record-sort";
import type { MouseEvent, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { TableCell } from "@/components/ui/table";
import type { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { AssetIdentity, DetailSection } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { choices, RecordAction } from "@/shared/record-action";
import { RowDetailButton } from "@/shared/row-action";
import { UserProfileLink } from "@/shared/user-profile-link";
import {
  modelOf,
  ResetFiltersButton,
  WorkflowChips,
  WorkflowFilterBar,
  WorkflowFilter,
  WorkflowSearch,
  WorkflowStatus,
  WorkflowTable,
  type useRecords,
} from "@/shared/workflow-ui";
import {
  isOpenReport,
  isOpenTask,
  type Report,
  type Staff,
  type Task,
} from "../maintenance-records";
import { choice, note, TechnicianAssignment } from "./maintenance-task-actions";
import { formatStatus, nameOf, stamp } from "@/lib/record-format";
import { assetConditions } from "@/services/assets";

const columnPriorities = {
  "Asset": "medium",
  "Report Type": "medium",
  "Incident Date": "medium",
  "Reported Date": "wide",
  Description: "wide",
  Resolution: "wide",
} as const;

export function ReportDetails({
  report,
  task,
  staff,
  close,
  onCreate,
  restoreFocus,
}: {
  report?: Report;
  task?: Task;
  staff: Staff[];
  close: () => void;
  onCreate: (report: Report) => void;
  restoreFocus: () => void;
}) {
  const active = report && isOpenReport(report);
  const activeAssetTask = report?.asset.maintenanceTasks?.[0];
  const canAssign = task && task.asset.status !== "LOST";
  return (
    <Sheet
      open={Boolean(report)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog"
        closeLabel="Close incident report details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          <SheetTitle>{report ? `${formatStatus(report.reportType)} Report` : "Incident Report"}</SheetTitle>
          <SheetDescription className="dash-mono">
            {report ? `DHR-${report.id}` : "Incident record"}
          </SheetDescription>
        </SheetHeader>
        {report && (
          <SheetBody className="@container/report-details">
            <DetailSection
              title="Reported Incident"
              fieldsClassName="@sm/report-details:grid-cols-2"
              fields={[
                { label: "Asset", value: <DetailLink className="text-primary hover:underline" to={`/inventory/${report.assetId}`}>
                  <AssetIdentity label={modelOf(report.asset)} tag={report.asset.assetTag} />
                </DetailLink> },
                {
                  label: "Type & Date",
                  value: `${report.reportType} · ${report.incidentDate}`,
                },
                ...(report.reportType === "DAMAGE"
                  ? [
                      {
                        label: "Maintenance Type",
                        value: formatStatus(
                          report.maintenanceType ?? "CORRECTIVE",
                        ),
                      },
                    ]
                  : []),
                ...(task
                  ? [
                      {
                        label: "Assigned Technician",
                        value: <UserProfileLink person={task.technician} />,
                      },
                    ]
                  : []),
                {
                  label: "Reporter",
                  value: <UserProfileLink person={report.reportedBy} />,
                },
                { label: "Description", value: report.description, fullWidth: true },
                {
                  label: "Report Status",
                  value: <WorkflowStatus status={report.status} />,
                },
                { label: "Resolution", value: report.resolution, fullWidth: true },
              ]}
            />
            {active && report.reportType === "DAMAGE" && activeAssetTask && (
              <p className="text-sm text-muted-foreground">Open maintenance task MNT-{activeAssetTask.id}</p>
            )}
          </SheetBody>
        )}
        {report && (active || canAssign) && (
          <SheetFooter>
            {canAssign && (
              <TechnicianAssignment task={task} staff={staff} />
            )}
            {active &&
              !["LOST", "RETIRED"].includes(report.asset.status) &&
              report.reportType === "DAMAGE" &&
              !activeAssetTask &&
              !report.maintenanceTasks?.some(isOpenTask) && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onCreate(report)}
                >
                  Create Maintenance Task
                </Button>
              )}
            {active && (
              <RecordAction
                compact
                responsive
                label="Save Review"
                cancelButton
                endpoint={`/damage-reports/${report.id}/review`}
                description={
                  report.reportType === "LOSS"
                    ? "Resolving a loss closes the employee’s assignment and cancels any open returns or maintenance tasks for the asset."
                    : "When closing the report, select the verified condition if you inspected the asset. Open maintenance still keeps it out of available inventory."
                }
                onSaved={close}
                successMessage={`Incident report DHR-${report.id} reviewed`}
                initial={{
                  resolution: report.resolution ?? "",
                  status: "UNDER_REVIEW",
                }}
                fields={[
                  choice("status", "Report Status", [
                    "UNDER_REVIEW",
                    "RESOLVED",
                    "REJECTED",
                  ]),
                  note("resolution", "Resolution", 3),
                  ...(report.reportType === "DAMAGE" ? [{
                    ...choice("verifiedCondition", "Verified Asset Condition", [...assetConditions]),
                    required: false,
                  }] : []),
                ]}
              />
            )}
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}

export function DamageReportQueue({
  reportsQuery,
  visibleReports,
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
  reportsQuery: ReturnType<typeof useRecords<Report>>;
  visibleReports: Report[];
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
          <WorkflowChips segmented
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
        search={<WorkflowSearch
          label="Search damage and loss reports…"
          placeholder="Search reports…"
          {...reportSearchInput}
        />}
      >
        <WorkflowFilter label="Report status" fieldLabel="Status" value={status} onChange={setStatus}
          options={[{ value: "", label: "All" }, ...choices(...statusOptions)]} />
        <ResetFiltersButton disabled={!reportSearchInput.value.trim() && !reportType && !status && sort.value === "newest"} onReset={() => {
          resetReportSearch(); setReportType(""); setStatus(""); sort.onChange("newest");
        }} />
      </WorkflowFilterBar>
      <WorkflowTable
        title="Damage & Loss Reports"
        unit="reports"
        rows={sortRecords(visibleReports, sort.value, (report) => report.createdAt, { name: (report) => report.asset.assetTag, due: (report) => report.incidentDate })}
        page={reportPage}
        setPage={setReportPage}
        loading={reportsQuery.isPending}
        error={reportsQuery.error}
        retry={() => void reportsQuery.refetch()}
        empty="No matching damage or loss reports"
        columnPriorities={columnPriorities}
        sortHeaders={{ Asset: sort.name, "Incident Date": sort.due, "Reported Date": sort.date }}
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
        ]}
        render={(report) => {
          const assetIdentity = <AssetIdentity label={modelOf(report.asset)} tag={report.asset.assetTag} />;
          return <>
            <TableCell>
              <RowDetailButton
                className="font-mono text-xs whitespace-nowrap"
                aria-label={`Details for DHR-${report.id}`}
                onClick={(event) => openReport(event, report.id)}
              >
                DHR-{report.id}
              </RowDetailButton>
              <div className="@min-[36rem]/responsive-table:hidden">{assetIdentity}</div>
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
            <TableCell data-column-priority={columnPriorities["Incident Date"]} className="dash-mono">
              <time dateTime={report.incidentDate}>{report.incidentDate}</time>
            </TableCell>
            <TableCell data-column-priority={columnPriorities["Reported Date"]} className="dash-mono">
              <time dateTime={report.createdAt}>{stamp(report.createdAt)}</time>
            </TableCell>
            <TableCell>
              <div className="mb-1 @min-[36rem]/responsive-table:hidden"><WorkflowStatus status={report.reportType} /></div>
              <WorkflowStatus status={report.status} />
            </TableCell>
            <TableCell
              data-column-priority={columnPriorities.Description}
              className="max-w-48 text-xs"
              title={report.description}
            >
              <span className="line-clamp-2 min-w-20 wrap-anywhere">{report.description}</span>
            </TableCell>
            <TableCell
              data-column-priority={columnPriorities.Resolution}
              className="max-w-44 text-xs"
              title={report.resolution ?? undefined}
            >
              <span className="line-clamp-2 min-w-16 wrap-anywhere">{report.resolution ?? "—"}</span>
            </TableCell>
          </>;
        }}
      />
    </>
  );
}
