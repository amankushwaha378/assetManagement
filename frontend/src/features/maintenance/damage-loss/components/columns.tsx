import type { ColumnDef } from "@tanstack/react-table";
import type { MouseEvent } from "react";
import { nameOf, stamp } from "@/lib/record-format";
import { AssetIdentity } from "@/shared/asset-ui";
import { RowDetailButton } from "@/shared/row-action";
import { modelOf, WorkflowStatus } from "@/shared/workflow-ui";
import type { Report, Staff, Task } from "../../lib/maintenance.types";
import { ReportRowActions } from "./row-actions";

export function getReportColumns(
  staff: Staff[],
  reports: Report[],
  openTasksByReport: ReadonlyMap<number, Task>,
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void,
): ColumnDef<Report>[] {
  return [
    {
      id: "Report ID",
      header: "Report ID",
      cell: ({ row: { original: report } }) => {
        const code = "DHR-" + report.id;
        return (
          <>
            <RowDetailButton
              id={"maintenance-detail-" + code}
              data-row-action={undefined}
              className="cursor-pointer rounded-sm font-mono text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
              aria-label={"Details for " + code}
              onClick={(event) => openDetails(event, report.id)}
            >
              {code}
            </RowDetailButton>
            <div className="@min-[36rem]/responsive-table:hidden">
              <AssetIdentity label={modelOf(report.asset)} tag={report.asset.assetTag} />
            </div>
          </>
        );
      },
    },
    {
      id: "Asset",
      header: "Asset",
      cell: ({ row: { original: { asset } } }) => (
        <AssetIdentity label={modelOf(asset)} tag={asset.assetTag} />
      ),
    },
    {
      id: "Report Type",
      header: "Report Type",
      cell: ({ row }) => <WorkflowStatus status={row.original.reportType} />,
    },
    {
      id: "Reported By",
      header: "Reported By",
      cell: ({ row }) => nameOf(row.original.reportedBy),
    },
    {
      id: "Incident Date",
      header: "Incident Date",
      cell: ({ row: { original: { incidentDate } } }) => (
        <time dateTime={incidentDate}>{incidentDate}</time>
      ),
    },
    {
      id: "Reported Date",
      header: "Reported Date",
      cell: ({ row: { original: { createdAt } } }) => (
        <time dateTime={createdAt}>{stamp(createdAt)}</time>
      ),
    },
    {
      id: "Status",
      header: "Status",
      cell: ({ row: { original: report } }) => (
        <>
          <div className="mb-1 @min-[36rem]/responsive-table:hidden">
            <WorkflowStatus status={report.reportType} />
          </div>
          <WorkflowStatus status={report.status} />
        </>
      ),
    },
    {
      id: "Description",
      header: "Description",
      cell: ({ row: { original: { description } } }) => (
        <span title={description} className="line-clamp-2 min-w-20 wrap-anywhere">
          {description}
        </span>
      ),
    },
    {
      id: "Resolution",
      header: "Resolution",
      cell: ({ row: { original: { resolution } } }) => (
        <span title={resolution ?? undefined} className="line-clamp-2 min-w-16 wrap-anywhere">
          {resolution ?? "-"}
        </span>
      ),
    },
    {
      id: "Actions",
      header: "Actions",
      cell: ({ row: { original: report } }) => (
        <ReportRowActions
          report={report}
          task={openTasksByReport.get(report.id)}
          staff={staff}
          reports={reports}
        />
      ),
    },
  ];
}
