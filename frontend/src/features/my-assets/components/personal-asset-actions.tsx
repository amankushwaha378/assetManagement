import {
  ClipboardCheck,
  FileSignature,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ReportIncident } from "@/features/maintenance";
import { AssignmentReturnAction } from "@/features/returns";
import { ConfirmAction } from "@/components/common/feedback";
import { useConfirmAssignmentReceipt } from "@/features/assignments";
import { toast } from "sonner";
import type {
  RecordRowAction,
  RowActionDialog,
} from "@/shared/record-row-menu";
import type {
  AssignedAssetDetail,
  AssignedAssetRow,
} from "../lib/my-assets.types";
import { formatStatus } from "@/lib/record-format";

function ConfirmAssetReceipt({
  id,
  assetTag,
  onSaved,
  dialog,
}: {
  id: number;
  assetTag: string;
  onSaved?: () => void;
  dialog?: RowActionDialog;
}) {
  const mutation = useConfirmAssignmentReceipt();
  return (
    <ConfirmAction
      title="Confirm Receipt"
      confirmLabel="Confirm Receipt"
      trigger={dialog ? undefined : (
        <Button size="sm" disabled={mutation.isPending}>Confirm Receipt</Button>
      )}
      control={dialog?.control}
      restoreFocus={dialog?.restoreFocus}
      description={`Confirm you have physically received ${assetTag}. This records the receipt on your assignment.`}
      onConfirm={async () => {
        await mutation.mutateAsync(id);
        toast.success(`Receipt confirmed for ${assetTag}`);
        onSaved?.();
      }}
    />
  );
}

function RequestAssetReturn({
  id,
  assetTag,
  onSaved,
  dialog,
}: {
  id: number;
  assetTag: string;
  onSaved?: () => void;
  dialog?: RowActionDialog;
}) {
  return (
    <AssignmentReturnAction
      assignmentId={id}
      assetTag={assetTag}
      trigger={dialog ? null : undefined}
      control={dialog?.control}
      onCloseAutoFocus={dialog?.onCloseAutoFocus}
      onSaved={onSaved}
    />
  );
}

function ReportAssetIncident({
  assetId,
  assetTag,
  onSaved,
  dialog,
}: {
  assetId: number;
  assetTag: string;
  onSaved?: () => void;
  dialog?: RowActionDialog;
}) {
  return (
    <ReportIncident
      compact
      label="Report Damage or Loss"
      trigger={dialog ? null : undefined}
      control={dialog?.control}
      onCloseAutoFocus={dialog?.onCloseAutoFocus}
      onSaved={onSaved}
      successMessage={`Incident reported for ${assetTag}`}
      description={`Record an incident for ${assetTag}.`}
      assetId={assetId}
    />
  );
}

export function assignedAssetRowActions(
  row: AssignedAssetRow,
): RecordRowAction[] {
  if (row.returnedAt || row.lossReportId || row.assetStatus === "LOST")
    return [];

  const actions: RecordRowAction[] = [];
  if (!row.receiptConfirmed && row.hasReceiptToSign === true)
    actions.push({
      label: "Review & Sign Receipt",
      icon: FileSignature,
      href: `/sign?assignment=${row.id}`,
    });
  if (!row.receiptConfirmed && row.hasReceiptToSign === false)
    actions.push({
      label: "Confirm Receipt",
      icon: ClipboardCheck,
      render: (dialog) => (
        <ConfirmAssetReceipt
          id={row.id}
          assetTag={row.assetTag}
          dialog={dialog}
        />
      ),
    });
  if (!row.hasPendingReturn)
    actions.push({
      label: "Request Return",
      icon: RotateCcw,
      render: (dialog) => (
        <RequestAssetReturn
          id={row.id}
          assetTag={row.assetTag}
          dialog={dialog}
        />
      ),
    });
  else
    actions.push({
      label: "Request Return",
      icon: RotateCcw,
      unavailableReason: "A return is already in progress.",
    });
  if (
    row.receiptConfirmed &&
    row.hasOpenDamageReport === false &&
    row.assetStatus !== "RETIRED"
  )
    actions.push({
      label: "Report Damage or Loss",
      icon: TriangleAlert,
      render: (dialog) => (
        <ReportAssetIncident
          assetId={row.assetId}
          assetTag={row.assetTag}
          dialog={dialog}
        />
      ),
    });
  else if (!row.receiptConfirmed || row.hasOpenDamageReport || row.assetStatus === "RETIRED")
    actions.push({
      label: "Report Damage or Loss",
      icon: TriangleAlert,
      unavailableReason: row.assetStatus === "RETIRED"
        ? "This asset is retired."
        : !row.receiptConfirmed
          ? "Confirm physical receipt first."
          : "An incident report is already open for this asset.",
    });
  return actions;
}

export function PersonalAssetActions({
  assignment,
  assetTag,
  close,
}: {
  assignment: AssignedAssetDetail;
  assetTag: string;
  close: () => void;
}) {
  const asset = assignment.asset;
  if (assignment.returnedAt || asset.status === "LOST") return null;
  const pendingReturn = assignment.returns.find(
    ({ status }) => status !== "CANCELLED" && status !== "COMPLETED",
  );
  return (
    <section
      aria-label="Asset actions"
      className="grid gap-3 rounded-xl border bg-card p-4"
    >
      <div className="flex flex-wrap gap-2">
        {!assignment.receiptConfirmed &&
          (assignment.signature ? (
            <Button size="sm" asChild>
              <Link to={`/sign?assignment=${assignment.id}`}>
                Review &amp; Sign Receipt
              </Link>
            </Button>
          ) : (
            <ConfirmAssetReceipt
              id={assignment.id}
              assetTag={assetTag}
              onSaved={close}
            />
          ))}
        {!pendingReturn && (
          <RequestAssetReturn
            id={assignment.id}
            assetTag={assetTag}
            onSaved={close}
          />
        )}
        {assignment.receiptConfirmed &&
          !assignment.hasOpenDamageReport &&
          asset.status !== "RETIRED" && (
            <ReportAssetIncident
              assetId={assignment.assetId}
              assetTag={assetTag}
              onSaved={close}
            />
          )}
      </div>
      {!assignment.receiptConfirmed ? (
        <p className="text-xs text-muted-foreground">
          Confirm receipt before reporting damage or loss.
        </p>
      ) : (
        assignment.hasOpenDamageReport &&
        !assignment.custodyIncident && (
          <p className="text-xs text-muted-foreground">
            This asset already has an open damage or loss report.
          </p>
        )
      )}
      {pendingReturn && (
        <p className="text-xs text-muted-foreground">
          Return RET-{pendingReturn.id} · {formatStatus(pendingReturn.status)}
        </p>
      )}
    </section>
  );
}
