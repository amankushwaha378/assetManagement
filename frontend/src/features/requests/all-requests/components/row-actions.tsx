import { PackageCheck } from "lucide-react";
import { isOperator } from "@/shared/auth/lib/permissions";
import type { User } from "@/shared/auth/lib/auth.types";
import { RecordRowMenu, type RecordRowAction } from "@/shared/record-row-menu";
import { requestReviewActions } from "../../components/sheet/actions";
import { requestCode } from "../../lib/requests.format";
import type { AssetRequest } from "../../lib/requests.types";
import { FulfillRequestDialog } from "./form-dialog";

export function RequestRowActions({ row, user, refresh }: {
  row: AssetRequest;
  user: User;
  refresh: () => void;
}) {
  const operator = isOperator(user);
  const actions: RecordRowAction[] = requestReviewActions(row, user, "all", refresh);
  if (operator && row.status === "PENDING") {
    actions.push({ label: "Fulfill Request", icon: PackageCheck, unavailableReason: "The request must be approved first." });
  }
  if (operator && row.status === "APPROVED") {
    actions.push({
      label: "Fulfill Request",
      icon: PackageCheck,
      render: (dialog) => <FulfillRequestDialog row={row} dialog={dialog} />,
    });
  }
  return <RecordRowMenu recordCode={requestCode(row.id)} detailButtonId={`all-request-detail-${row.id}`} actions={actions} />;
}
