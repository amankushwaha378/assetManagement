import type { User } from "@/shared/auth/lib/auth.types";
import { RecordRowMenu } from "@/shared/record-row-menu";
import { requestReviewActions } from "../../components/sheet/actions";
import { requestCode } from "../../lib/requests.format";
import type { AssetRequest } from "../../lib/requests.types";

export function ApprovalRowActions({ row, user, refresh }: {
  row: AssetRequest;
  user: User;
  refresh: () => void;
}) {
  return (
    <RecordRowMenu
      recordCode={requestCode(row.id)}
      detailButtonId={`approval-request-detail-${row.id}`}
      actions={requestReviewActions(row, user, "approvals", refresh)}
    />
  );
}
