import type { Transfer } from "../../lib/transfers.types";
import { TransferConfirmation } from "../form-dialog";

export function TransferSheetActions({ transfer, close }: { transfer: Transfer; close: () => void }) {
  return (
    <>
      <TransferConfirmation
        transfer={transfer}
        action="cancel"
        onSaved={close}
      />
      <TransferConfirmation
        transfer={transfer}
        action="complete"
        onSaved={close}
      />
    </>
  );
}
