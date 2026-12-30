import { useState } from "react";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { isOperator } from "@/shared/auth/lib/permissions";
import type { User } from "@/shared/auth/lib/auth.types";
import { useLicenseDetail } from "@/hooks/useLicenses";
import { DashStatus } from "@/shared/stitch-status";
import { statusOf, statuses } from "../../lib/license-status";
import type { License } from "../../lib/licenses.types";
import { LicenseSheetActions } from "./actions";
import { LicenseSheetDetails } from "./details";

export function LicenseSheet({
  row,
  user,
  today,
  close,
  restoreFocus,
}: {
  row?: License;
  user: User;
  today: number;
  close: () => void;
  restoreFocus: () => void;
}) {
  const [showRevoked, setShowRevoked] = useState(false);
  const [seatPage, setSeatPage] = useState(1);
  const [keyVersion, setKeyVersion] = useState(0);
  const [editing, setEditing] = useState(false);
  const canManage = isOperator(user);
  const includeRevoked = canManage && showRevoked;
  const detail = useLicenseDetail(row?.id, includeRevoked);
  const license = detail.data ?? row;
  const state = license ? statusOf(license.expiryDate, today) : "active";
  const expired = state === "expired";
  function closeDrawer() {
    setEditing(false);
    setShowRevoked(false);
    setSeatPage(1);
    close();
  }

  return (
    <Sheet
      open={Boolean(row)}
      onOpenChange={(open) => {
        if (!open) closeDrawer();
      }}
    >
      <SheetContent
        className="max-w-[42rem]"
        closeLabel="Close license details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        {license && row && (
          <>
            <SheetHeader className="flex-row flex-wrap items-start justify-between">
              <div className="min-w-0">
                <SheetTitle>{license.name}</SheetTitle>
                <SheetDescription className="mt-1 flex flex-wrap items-center gap-2">
                  {license.vendor}
                  <DashStatus {...statuses[state]} />
                </SheetDescription>
              </div>
              {canManage && (
                <LicenseSheetActions
                  license={license}
                  assignmentLicense={detail.data}
                  expired={expired}
                  editing={editing}
                  onEdit={() => {
                    setKeyVersion((version) => version + 1);
                    setEditing(true);
                  }}
                  setEditing={setEditing}
                  closeDrawer={closeDrawer}
                />
              )}
            </SheetHeader>
            <SheetBody
              data-fit-table="fill"
              className="@container/license-details"
            >
              <LicenseSheetDetails
                license={license}
                detail={detail}
                expired={expired}
                canManage={canManage}
                keyVersion={keyVersion}
                showRevoked={showRevoked}
                setShowRevoked={setShowRevoked}
                seatPage={seatPage}
                setSeatPage={setSeatPage}
                closeDrawer={closeDrawer}
              />
            </SheetBody>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
