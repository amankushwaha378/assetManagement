import { Pencil, Users } from "lucide-react";
import { RecordRowMenu, type RecordRowAction } from "@/shared/record-row-menu";
import { canAssignSeat } from "../lib/license-status";
import type { License } from "../lib/licenses.types";
import { AssignSeat, EditLicense } from "./form-dialog";

export function LicenseRowActions({ license, canManage, todayKey }: {
  license: License;
  canManage: boolean;
  todayKey: string;
}) {
  if (!canManage) return null;

  const assignSeat: RecordRowAction = canAssignSeat(license, todayKey)
    ? {
        label: "Assign Seat",
        icon: Users,
        render: (dialog) => <AssignSeat license={license} dialog={dialog} />,
      }
    : {
        label: "Assign Seat",
        icon: Users,
        unavailableReason: license.expiryDate && license.expiryDate < todayKey
          ? "Renew the license before assigning a seat."
          : "All seats on this license are in use.",
      };

  return (
    <RecordRowMenu
      recordCode={license.name}
      detailButtonId={"license-detail-" + license.id}
      actions={[
        assignSeat,
        {
          label: "Edit License",
          icon: Pencil,
          render: ({ control, onCloseAutoFocus }) => (
            <EditLicense license={license} control={control} onCloseAutoFocus={onCloseAutoFocus} />
          ),
        },
      ]}
    />
  );
}
