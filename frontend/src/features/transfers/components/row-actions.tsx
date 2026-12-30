import { CircleX, PackageCheck } from "lucide-react";
import { RecordRowMenu } from "@/shared/record-row-menu";
import type { Transfer } from "../lib/transfers.types";
import { TransferConfirmation } from "./form-dialog";

export function TransferRowActions({ transfer }: { transfer: Transfer }) {
  return (
    <RecordRowMenu
      recordCode={"TRF-" + transfer.id}
      detailButtonId={"transfer-detail-" + transfer.id}
      actions={
        transfer.status === "PENDING"
          ? [
              {
                label: "Confirm Receipt",
                icon: PackageCheck,
                render: (dialog) => <TransferConfirmation transfer={transfer} action="complete" dialog={dialog} />,
              },
              {
                label: "Cancel Transfer",
                icon: CircleX,
                variant: "destructive",
                render: (dialog) => <TransferConfirmation transfer={transfer} action="cancel" dialog={dialog} />,
              },
            ]
          : []
      }
    />
  );
}
