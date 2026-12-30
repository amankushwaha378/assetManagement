import {
  Archive,
  ArrowLeftRight,
  ClipboardCheck,
  MoreHorizontal,
  PackageCheck,
  RotateCcw,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AssetDetail } from "@/lib/asset-records";
import { ReportIncident } from "@/features/maintenance/damage-loss/components/form-dialog";
import { AssignmentReturnAction } from "@/features/returns/components/form-dialog";
import type { ReturnRecord } from "../../lib/operational-records";
import { AssetActionDialog } from "../../components/form-dialog";

type AssetAction =
  "return" | "assign" | "transfer" | "maintenance" | "incident" | "retire";

export function AssetActions({
  asset,
  pendingReturn,
  returnsLoaded,
  transferPending,
  transfersLoaded,
}: {
  asset: AssetDetail;
  pendingReturn?: ReturnRecord;
  returnsLoaded: boolean;
  transferPending: boolean;
  transfersLoaded: boolean;
}) {
  const [action, setAction] = useState<AssetAction | null>(null);
  const primaryButton = useRef<HTMLButtonElement>(null);
  const optionsButton = useRef<HTMLButtonElement>(null);
  const custody = asset.activeCustody;
  const available = !custody && asset.status === "AVAILABLE";
  const repairable = !["LOST", "RETIRED"].includes(asset.status);
  const canReturn =
    Boolean(custody) && asset.status !== "LOST" && returnsLoaded;
  const canAssign = available && transfersLoaded && !transferPending;
  const canTransfer = canAssign && asset.departmentId !== null;
  const canMaintain = repairable && !transferPending;
  const canReport = repairable && !asset.incidentReportBlock;
  const canRetire =
    !custody &&
    asset.status !== "RETIRED" &&
    transfersLoaded &&
    !transferPending;
  const hasSecondaryOperations = canTransfer || canMaintain || canReport;
  const dialog = {
    trigger: null,
    control: {
      open: true,
      onOpenChange: (open: boolean) => {
        if (!open) setAction(null);
      },
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      const trigger =
        action === "assign" || action === "return"
          ? primaryButton
          : optionsButton;
      (
        trigger.current ??
        optionsButton.current ??
        primaryButton.current
      )?.focus();
    },
  };
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5 @min-[56rem]/asset-record:max-w-[50%] @min-[56rem]/asset-record:justify-end">
      {canReturn &&
        (pendingReturn ? (
          <Button asChild className="pointer-coarse:h-11">
            <Link to={`/returns?return=${pendingReturn.id}`}>
              <ClipboardCheck data-icon="inline-start" />
              Open Return
            </Link>
          </Button>
        ) : (
          <Button
            ref={primaryButton}
            className="pointer-coarse:h-11"
            onClick={() => setAction("return")}
          >
            <RotateCcw data-icon="inline-start" />
            Initiate Return
          </Button>
        ))}
      {canAssign && (
        <Button
          ref={primaryButton}
          className="pointer-coarse:h-11"
          onClick={() => setAction("assign")}
        >
          <PackageCheck data-icon="inline-start" />
          Assign Asset
        </Button>
      )}
      {(hasSecondaryOperations || canRetire) && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              ref={optionsButton}
              variant="outline"
              size="icon"
              className="pointer-coarse:size-11"
              aria-label="More asset actions"
              title="More asset actions"
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="min-w-52"
            onCloseAutoFocus={(event) => {
              if (action) event.preventDefault();
            }}
          >
            {canTransfer && (
              <DropdownMenuItem onSelect={() => setAction("transfer")}>
                <ArrowLeftRight />
                Transfer Pool Asset
              </DropdownMenuItem>
            )}
            {canMaintain && (
              <DropdownMenuItem onSelect={() => setAction("maintenance")}>
                <Wrench />
                Create Maintenance Task
              </DropdownMenuItem>
            )}
            {canReport && (
              <DropdownMenuItem onSelect={() => setAction("incident")}>
                <TriangleAlert />
                Report Damage / Loss
              </DropdownMenuItem>
            )}
            {canRetire && (
              <>
                {hasSecondaryOperations && <DropdownMenuSeparator />}
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => setAction("retire")}
                >
                  <Archive />
                  Retire Asset
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {action === "return" && custody && (
        <AssignmentReturnAction {...dialog} assignmentId={custody.id} />
      )}
      {(action === "assign" || action === "transfer" || action === "maintenance" || action === "retire") && (
        <AssetActionDialog
          action={{ asset, kind: action }}
          close={() => setAction(null)}
          fromDetails
          onCloseAutoFocus={dialog.onCloseAutoFocus}
        />
      )}
      {action === "incident" && (
        <ReportIncident
          {...dialog}
          label="Report Damage / Loss"
          assetId={asset.id}
        />
      )}
      {asset.incidentReportBlock && (
        <p className="w-full text-xs text-muted-foreground lg:text-right">
          {asset.incidentReportBlock}
        </p>
      )}
    </div>
  );
}
