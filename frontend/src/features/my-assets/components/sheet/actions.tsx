import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { formatStatus } from "@/lib/record-format";
import type { AssignedAssetDetail } from "../../lib/my-assets.types";
import { ConfirmAssetReceipt, ReportAssetIncident, RequestAssetReturn } from "../form-dialog";

export function MyAssetSheetActions({
  assignment,
  assetTag,
  close,
}: {
  assignment: AssignedAssetDetail;
  assetTag: string;
  close: () => void;
}) {
  const asset = assignment.asset;
  const pendingReturn = assignment.returns.find(
    ({ status }) => status !== "CANCELLED" && status !== "COMPLETED",
  );
  return (
    <section
      aria-label="Asset actions"
      className="grid w-full gap-2"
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
