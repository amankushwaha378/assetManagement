import { Link } from "react-router-dom";
import { ErrorState } from "@/components/common/feedback";
import { useRequestDetails } from "@/hooks/useRequests";
import { errorMessage } from "@/lib/api";
import { stamp } from "@/lib/record-format";
import type { User } from "@/shared/auth/lib/auth.types";
import { isOperator } from "@/shared/auth/lib/permissions";
import { DetailLink } from "@/shared/detail-navigation";
import type { AssetRequest } from "../../lib/requests.types";

export function FulfilledRequestDetails({
  row,
  user,
}: {
  row: AssetRequest;
  user: User;
}) {
  const fulfillment = useRequestDetails(row.id, true);
  return (
    <section className="dash-panel grid gap-2 p-4">
      <h3 className="dash-title">Fulfillment &amp; Assignment</h3>
      {fulfillment.isPending && (
        <p role="status" className="text-xs text-muted-foreground">
          Loading assignment details.
        </p>
      )}
      {fulfillment.isError && (
        <ErrorState
          message={errorMessage(fulfillment.error)}
          retry={() => void fulfillment.refetch()}
        />
      )}
      {fulfillment.data?.data.assignments.map(
        ({ id, asset, assignedAt, receiptConfirmed, returnedAt }) => (
          <div key={id} className="grid gap-1 border-t pt-2 text-sm">
            <div className="flex flex-wrap items-center gap-x-2">
              {isOperator(user) ? (
                <DetailLink
                  to={`/inventory/${asset.id}`}
                  className="font-mono text-primary hover:underline"
                >
                  {asset.assetTag}
                </DetailLink>
              ) : (
                <span className="font-mono">{asset.assetTag}</span>
              )}
              <span className="text-muted-foreground">
                Serial {asset.serialNumber}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
              <span>
                Assigned <time dateTime={assignedAt}>{stamp(assignedAt)}</time>
              </span>
              <span>
                {returnedAt
                  ? `Returned ${stamp(returnedAt)}`
                  : receiptConfirmed
                    ? "Receipt confirmed"
                    : "Awaiting receipt confirmation"}
              </span>
            </div>
          </div>
        ),
      )}
      {row.requestedBy === user.id && (
        <Link
          to="/my/assets"
          className="w-fit text-sm text-primary hover:underline"
        >
          View My Assets
        </Link>
      )}
    </section>
  );
}
