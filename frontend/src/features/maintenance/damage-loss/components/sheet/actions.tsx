import { Button } from "@/components/ui/button";
import { canCreateTask } from "../../../lib/incident-actions";
import type { Report, Staff, Task } from "../../../lib/maintenance.types";
import { TechnicianAssignment } from "../../../tasks/components/form-dialog";
import { ReviewReport } from "../form-dialog";

export function ReportSheetActions({ report, assignableTask, canReview, staff, close, onCreate }: {
  report: Report;
  assignableTask?: Task;
  canReview: boolean;
  staff: Staff[];
  close: () => void;
  onCreate: (report: Report) => void;
}) {
  return (
    <>
      {assignableTask && (
        <TechnicianAssignment
          task={assignableTask}
          staff={staff}
          secondary={canReview}
        />
      )}
      {canCreateTask(report) && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => onCreate(report)}
        >
          Create Maintenance Task
        </Button>
      )}
      {canReview && <ReviewReport report={report} onSaved={close} />}
    </>
  );
}
