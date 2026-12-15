import type { MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TableCell } from "@/components/ui/table";
import type { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { DetailSection } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { choices, RecordAction } from "@/shared/record-action";
import { RowDetailButton } from "@/shared/row-action";
import { UserProfileLink } from "@/shared/user-profile-link";
import {
  WorkflowChips,
  WorkflowFilterBar,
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
import { formatStatus } from "@/lib/record-format";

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
  return (
    <Dialog
      open={Boolean(report)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        className="sm:max-w-xl"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Damage / Loss Report</DialogTitle>
          <DialogDescription>
            {report ? `DHR-${report.id}` : "Incident record"}
          </DialogDescription>
        </DialogHeader>
        {report && (
          <>
            <DetailSection
              title="Reported Incident"
              fields={[
                { label: "Asset Tag", value: report.asset.assetTag },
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
                { label: "Description", value: report.description },
                {
                  label: "Report Status",
                  value: <WorkflowStatus status={report.status} />,
                },
                { label: "Resolution", value: report.resolution },
              ]}
            />
            {(active || task) && (
              <div className="flex flex-wrap justify-end gap-2">
                {task && task.asset.status !== "LOST" && (
                  <TechnicianAssignment task={task} staff={staff} />
                )}
                {active &&
                  report.asset.status !== "LOST" &&
                  report.reportType === "DAMAGE" &&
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
                    label="Save Review"
                    cancelButton
                    endpoint={`/damage-reports/${report.id}/review`}
                    description={
                      report.reportType === "LOSS"
                        ? "Resolving a loss closes the employee’s assignment and cancels any open returns or maintenance tasks for the asset."
                        : undefined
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
                    ]}
                  />
                )}
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function DamageReportQueue({
  reportsQuery,
  visibleReports,
  reportType,
  setReportType,
  reportSearchInput,
  reportPage,
  setReportPage,
  openReport,
}: {
  reportsQuery: ReturnType<typeof useRecords<Report>>;
  visibleReports: Report[];
  reportType: string;
  setReportType: (value: string) => void;
  reportSearchInput: ReturnType<typeof useSearchFilter>["searchInput"];
  reportPage: number;
  setReportPage: (page: number) => void;
  openReport: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
}) {
  return (
    <>
      <WorkflowFilterBar
        label="Damage Report Filters"
        chips={
          <WorkflowChips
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
      >
        <WorkflowSearch
          label="Search damage and loss reports…"
          {...reportSearchInput}
        />
      </WorkflowFilterBar>
      <WorkflowTable
        title="Damage & Loss Reports"
        unit="reports"
        rows={visibleReports}
        page={reportPage}
        setPage={setReportPage}
        loading={reportsQuery.isPending}
        error={reportsQuery.error}
        retry={() => void reportsQuery.refetch()}
        empty="No matching damage or loss reports"
        headers={[
          "Report ID",
          "Asset Tag",
          "Report Type",
          "Reported By",
          "Incident Date",
          "Status",
          "Description",
          "Resolution",
        ]}
        render={(report) => (
          <>
            <TableCell>
              <RowDetailButton
                className="font-mono text-xs"
                aria-label={`Details for DHR-${report.id}`}
                onClick={(event) => openReport(event, report.id)}
              >
                DHR-{report.id}
              </RowDetailButton>
            </TableCell>
            <TableCell>
              <DetailLink
                className="font-mono text-xs text-primary hover:underline"
                to={`/inventory/${report.assetId}`}
              >
                {report.asset.assetTag}
              </DetailLink>
            </TableCell>
            <TableCell>
              <WorkflowStatus status={report.reportType} />
            </TableCell>
            <TableCell className="text-xs">
              <UserProfileLink person={report.reportedBy} />
            </TableCell>
            <TableCell className="dash-mono">{report.incidentDate}</TableCell>
            <TableCell>
              <WorkflowStatus status={report.status} />
            </TableCell>
            <TableCell
              className="max-w-48 truncate text-xs"
              title={report.description}
            >
              {report.description}
            </TableCell>
            <TableCell
              className="max-w-44 truncate text-xs"
              title={report.resolution ?? undefined}
            >
              {report.resolution ?? "—"}
            </TableCell>
          </>
        )}
      />
    </>
  );
}
