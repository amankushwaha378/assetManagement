import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatStatus } from "@/lib/record-format";
import { isOpenReport, type Report, type Staff, type Task } from "../../../lib/maintenance.types";
import { ReportSheetActions } from "./actions";
import { ReportDetails } from "./details";

export function ReportSheet({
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
  const canReview = Boolean(report && isOpenReport(report));
  const assignableTask = task?.asset.status === "LOST" ? undefined : task;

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
          <SheetTitle>
            {report
              ? `${formatStatus(report.reportType)} Report`
              : "Incident Report"}
          </SheetTitle>
          <SheetDescription className="dash-mono">
            {report ? `DHR-${report.id}` : "Incident record"}
          </SheetDescription>
        </SheetHeader>
        {report && (
          <SheetBody className="@container/report-details">
            <ReportDetails report={report} task={task} />
          </SheetBody>
        )}
        {report && (canReview || assignableTask) && (
          <SheetFooter>
            <ReportSheetActions
              report={report}
              assignableTask={assignableTask}
              canReview={canReview}
              staff={staff}
              close={close}
              onCreate={onCreate}
            />
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
