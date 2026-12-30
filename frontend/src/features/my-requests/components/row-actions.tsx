import { CircleX } from "lucide-react";
import { CancelAssetRequest } from "@/features/requests/components/cancel-asset-request";
import { requestCode } from "@/features/requests/lib/requests.format";
import type { AssetRequest } from "@/features/requests/lib/requests.types";
import { RecordRowMenu } from "@/shared/record-row-menu";

export function MyRequestRowActions({ row, userId }: {
  row: AssetRequest;
  userId: number;
}) {
  if (row.status !== "PENDING" || row.requestedBy !== userId) return null;

  return (
    <RecordRowMenu
      recordCode={requestCode(row.id)}
      detailButtonId={`my-request-detail-${row.id}`}
      actions={[
        {
          label: "Cancel Request",
          icon: CircleX,
          variant: "destructive",
          render: (dialog) => <CancelAssetRequest id={row.id} dialog={dialog} />,
        },
      ]}
    />
  );
}
