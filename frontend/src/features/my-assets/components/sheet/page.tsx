import { ErrorState } from "@/components/common/feedback";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { isOperator } from "@/shared/auth/lib/permissions";
import type { User } from "@/shared/auth/lib/auth.types";
import { useMyAssetDetails } from "@/hooks/useMyAssets";
import { errorMessage } from "@/lib/api";
import { DetailLink } from "@/shared/detail-navigation";
import type { AssignedAssetRow } from "../../lib/my-assets.types";
import { AssetStatus } from "../asset-display";
import { MyAssetSheetActions } from "./actions";
import { MyAssetDetails } from "./details";

export function MyAssetSheet({
  row,
  user,
  close,
  restoreFocus,
}: {
  row?: AssignedAssetRow;
  user: User;
  close: () => void;
  restoreFocus: () => void;
}) {
  const query = useMyAssetDetails(row?.id);
  const assignment =
    query.data?.assignedTo.id === user.id ? query.data : undefined;
  const asset = assignment?.asset;
  const canAct = assignment && asset && !assignment.returnedAt && asset.status !== "LOST";

  return (
    <Sheet
      open={Boolean(row)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog"
        closeLabel="Close asset details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        {row && (
          <SheetHeader>
            <div className="flex flex-wrap items-center gap-2">
              {assignment && isOperator(user) ? (
                <DetailLink
                  className="min-w-0 font-mono text-xs wrap-anywhere text-primary hover:underline"
                  to={`/inventory/${assignment.assetId}`}
                >
                  {row.assetTag}
                </DetailLink>
              ) : (
                <span className="min-w-0 font-mono text-xs wrap-anywhere text-muted-foreground">
                  {row.assetTag}
                </span>
              )}
              <AssetStatus
                status={asset?.status ?? row.assetStatus}
                returnedAt={assignment ? assignment.returnedAt : row.returnedAt}
                lossReportId={(assignment ?? row).lossReportId}
              />
            </div>
            <SheetTitle>{row.model}</SheetTitle>
            <SheetDescription>
              {row.manufacturer} · {row.categoryName}
            </SheetDescription>
          </SheetHeader>
        )}
        <SheetBody>
          {query.isPending && (
            <Skeleton className="h-48" aria-label="Loading asset details" />
          )}
          {query.isError && (
            <ErrorState
              message={errorMessage(query.error)}
              retry={() => void query.refetch()}
            />
          )}
          {query.isSuccess && !assignment && (
            <ErrorState message="This assignment is unavailable." />
          )}
          {!query.isError && row && assignment && asset && (
            <MyAssetDetails assignment={assignment} assetTag={row.assetTag} />
          )}
        </SheetBody>
        {!query.isError && row && canAct && (
          <SheetFooter>
            <MyAssetSheetActions assignment={assignment} assetTag={row.assetTag} close={close} />
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
