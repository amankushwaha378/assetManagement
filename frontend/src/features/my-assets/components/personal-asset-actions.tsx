import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ReportIncident } from "@/features/maintenance/components/report-incident";
import { ConfirmRecordAction, RecordAction } from "@/shared/record-action";
import type { AssignedAssetDetail } from "../assigned-asset-records";
import { formatStatus } from "@/lib/record-format";

export function PersonalAssetActions({ assignment, assetTag, close }: {
  assignment: AssignedAssetDetail; assetTag: string; close: () => void;
}) {
  const asset = assignment.asset;
  if (assignment.returnedAt || asset.status === "LOST") return null;
  const pendingReturn = assignment.returns.find(({ status }) => status !== "CANCELLED" && status !== "COMPLETED");
  return <section aria-label="Asset actions" className="grid gap-3 rounded-xl border bg-card p-4">
    <div className="flex flex-wrap gap-2">
      {!assignment.receiptConfirmed && (assignment.signature
        ? <Button size="sm" asChild><Link to={`/sign?assignment=${assignment.id}`}>Review &amp; Sign Receipt</Link></Button>
        : <ConfirmRecordAction variant="success" label="Confirm Receipt" endpoint={`/assignments/${assignment.id}/confirm-receipt`}
        onSaved={close} successMessage={`Receipt confirmed for ${assetTag}`}
        description={`Confirm you have physically received ${assetTag}. This records the receipt on your assignment.`} />)}
      {!pendingReturn && <RecordAction compact label="Request Return" submitLabel="Submit Return Request" cancelButton
        onSaved={close} successMessage={`Return requested for ${assetTag}`}
        description={`Request the return of ${assetTag} for inspection.`} endpoint="/returns" body={{ assignmentId: assignment.id }} fields={[
          { name: "reason", label: "Reason for Return", type: "textarea", required: true, minLength: 3, maxLength: 500 },
          { name: "expectedReturnDate", label: "Expected Return Date (Optional)", type: "date", todayLimit: "min" },
        ]} />}
      {assignment.receiptConfirmed && !assignment.hasOpenDamageReport && asset.status !== "RETIRED" && <ReportIncident compact label="Report Damage or Loss"
        onSaved={close} successMessage={`Incident reported for ${assetTag}`}
        description={`Record an incident for ${assetTag}.`} assetId={assignment.assetId} />}
    </div>
    {!assignment.receiptConfirmed
      ? <p className="text-xs text-muted-foreground">Confirm receipt before reporting damage or loss.</p>
      : assignment.hasOpenDamageReport && !assignment.custodyIncident && <p className="text-xs text-muted-foreground">This asset already has an open damage or loss report.</p>}
    {pendingReturn && <p className="text-xs text-muted-foreground">Return RET-{pendingReturn.id} · {formatStatus(pendingReturn.status)}</p>}
  </section>;
}
