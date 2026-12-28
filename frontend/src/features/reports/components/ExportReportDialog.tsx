import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { downloadCsv, formatCsvRows } from "@/lib/csv";
import { integer } from "../lib/report-format";
import type { AnalyticsView } from "../lib/reports.types";

export type ReportExport = {
  view: Exclude<AnalyticsView, "overview">;
  rows: string[][];
  scope: string;
};

export function ExportReportDialog({
  pending,
  viewLabel,
  onClose,
  restoreFocus,
}: {
  pending: ReportExport | null;
  viewLabel?: string;
  onClose: () => void;
  restoreFocus: () => void;
}) {
  return (
    <Dialog
      open={Boolean(pending)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="responsive-workflow-dialog"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Export Report CSV</DialogTitle>
          <DialogDescription>
            {viewLabel} · {pending?.scope}
          </DialogDescription>
        </DialogHeader>
        {pending && (
          <div className="grid min-w-0 gap-2">
            <p className="text-sm text-muted-foreground">
              {integer.format(pending.rows.length - 1)} records to export
            </p>
            <pre
              aria-label="CSV preview"
              className="max-w-full overflow-x-auto rounded-md border bg-muted p-3 font-mono text-xs"
            >
              {formatCsvRows(pending.rows.slice(0, 4))}
            </pre>
          </div>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            onClick={() => {
              if (!pending) return;
              downloadCsv(`assetflow-${pending.view}.csv`, pending.rows);
              toast.success("CSV exported");
              onClose();
            }}
          >
            Download CSV
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
