import { ClipboardCheck, FileSignature, RotateCcw, TriangleAlert } from "lucide-react";
import { RecordRowMenu, type RecordRowAction } from "@/shared/record-row-menu";
import type { AssignedAssetRow } from "../lib/my-assets.types";
import { ConfirmAssetReceipt, ReportAssetIncident, RequestAssetReturn } from "./form-dialog";

export function MyAssetRowActions({ row }: { row: AssignedAssetRow }) {
  return (
    <RecordRowMenu
      recordCode={row.assetTag}
      detailButtonId={"my-asset-detail-" + row.id}
      actions={assignedAssetRowActions(row)}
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
