import { Laptop } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { AssetDetail } from "@/lib/asset-records";
import { cn } from "@/lib/utils";
import { DashStatus } from "@/shared/stitch-status";
import { currentTone } from "../../lib/inventory-format";
import type { ReturnRecord } from "../../lib/operational-records";
import { AssetActions } from "./actions";

function AssetHeadingValue({
  children,
  label,
  className,
}: {
  children: string;
  label: string;
  className?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className={cn(
            "cursor-help rounded-sm decoration-dotted underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            className,
          )}
        >
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function AssetHeader({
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
  return (
    <section
      aria-label="Asset Identity Summary"
      className="dash-panel flex flex-col gap-3 p-3 lg:p-5 @min-[56rem]/asset-record:flex-row @min-[56rem]/asset-record:items-center @min-[56rem]/asset-record:justify-between"
    >
      <div className="flex min-w-0 items-start gap-3.5">
        <div className="mt-0.5 grid size-11 shrink-0 place-items-center rounded-md border bg-[var(--dash-raised)] text-primary">
          <Laptop className="size-[22px]" aria-hidden="true" />
        </div>
        <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-1 wrap-anywhere">
          <TooltipProvider delayDuration={250}>
            <div className="flex flex-wrap items-center gap-2">
              <AssetHeadingValue
                label="Asset tag"
                className="font-mono text-[13px] text-primary"
              >
                {asset.assetTag}
              </AssetHeadingValue>
              <span className="text-muted-foreground" aria-hidden="true">
                ·
              </span>
              <AssetHeadingValue
                label="Category"
                className="dash-label"
              >
                {asset.model.category.name}
              </AssetHeadingValue>
              <DashStatus
                label={`Status: ${asset.status}`}
                tone={currentTone(asset.status)}
              />
              <DashStatus
                label={`Condition: ${asset.condition}`}
                tone={currentTone(asset.condition)}
              />
              {transferPending && (
                <DashStatus label="Transfer pending receipt" tone="warning" />
              )}
            </div>
            <h1 className="font-heading text-xl leading-tight font-semibold wrap-anywhere sm:text-2xl">
              <AssetHeadingValue label="Model name">
                {`${asset.model.manufacturer} ${asset.model.modelName}`}
              </AssetHeadingValue>
            </h1>
            <p className="dash-mono wrap-anywhere">
              Serial: {asset.serialNumber}
              {asset.department && (
                <>
                  <span aria-hidden="true"> · </span>
                  <AssetHeadingValue label="Department">
                    {asset.department.name}
                  </AssetHeadingValue>
                </>
              )}
            </p>
          </TooltipProvider>
        </div>
      </div>
      <AssetActions
        asset={asset}
        pendingReturn={pendingReturn}
        returnsLoaded={returnsLoaded}
        transferPending={transferPending}
        transfersLoaded={transfersLoaded}
      />
    </section>
  );
}
