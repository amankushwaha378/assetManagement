import type { ColumnDef } from "@tanstack/react-table";
import { DetailLink } from "@/shared/detail-navigation";
import { DashStatus } from "@/shared/stitch-status";
import type { SummaryRow } from "../lib/report-summary";

export function getReportColumns(headers: string[]): ColumnDef<SummaryRow>[] {
  const hasAssets = headers[0] === "Asset Tag";
  return headers.flatMap((header, index): ColumnDef<SummaryRow>[] => {
    if (hasAssets && index === 1) return [];
    return [{
      id: header,
      header: hasAssets && index === 0 ? "Asset" : header,
      cell: ({ row: { original } }) => {
        const value = original.cells[index];
        if (hasAssets && index === 0) {
          return (
            <div className="grid min-w-0 justify-items-start gap-0.5 wrap-anywhere">
              <span className="font-medium">{original.cells[1]}</span>
              {original.assetId ? (
                <DetailLink
                  to={`/inventory/${original.assetId}`}
                  className="dash-mono text-primary hover:underline"
                >
                  {value}
                </DetailLink>
              ) : (
                <span className="dash-mono">{value}</span>
              )}
            </div>
          );
        }
        if (header === "Status" && original.tone) {
          return <DashStatus tone={original.tone} label={value} />;
        }
        return <span className="text-xs tabular-nums">{value}</span>;
      },
    }];
  });
}
