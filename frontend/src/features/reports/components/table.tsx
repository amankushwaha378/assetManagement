import { useMemo } from "react";
import { DataTable } from "@/components/data-table/data-table";
import type { ExportSelection } from "@/hooks/use-export-selection";
import { useTablePageSize } from "@/hooks/use-table-page-size";
import type { Summary, SummaryRow } from "../lib/report-summary";
import { getReportColumns } from "./columns";

export function AnalyticsSummaryTable({
  summary,
  selection,
  page,
  onPage,
}: {
  summary: Summary;
  selection: ExportSelection<SummaryRow>;
  page: number;
  onPage: (page: number) => void;
}) {
  const { pageSize, changePageSize } = useTablePageSize(onPage);
  const pages = Math.ceil(summary.rows.length / pageSize);
  const current = Math.min(page, Math.max(1, pages));
  const columns = useMemo(
    () => getReportColumns(summary.headers),
    [summary.headers],
  );

  return (
    <section aria-label={summary.title} className="dash-panel overflow-hidden">
      {summary.detail && (
        <p className="dash-mono border-b px-3 py-2">{summary.detail}</p>
      )}
      <DataTable
        caption={summary.title}
        embedded
        responsive
        columns={columns}
        rows={summary.rows.slice((current - 1) * pageSize, current * pageSize)}
        rowId={(row) => row.id}
        selection={selection}
        page={current}
        pages={pages}
        total={summary.rows.length}
        pageSize={pageSize}
        onPageSize={changePageSize}
        onPage={onPage}
        empty="No records match these filters."
      />
    </section>
  );
}
