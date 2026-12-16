import { useQuery } from "@tanstack/react-query";
import { Laptop } from "lucide-react";
import { useParams } from "react-router-dom";
import { ErrorState } from "@/components/common/feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api";
import { DetailBack } from "@/shared/detail-navigation";
import { DashStatus } from "@/shared/stitch-status";
import { useRecords } from "@/shared/workflow-ui";
import { assetDetailQuery } from "../api/asset-detail";
import { ActivityHistory } from "../components/activity-history";
import { AssetActions } from "../components/asset-actions";
import { AssetInformation, currentTone, Custody } from "../components/asset-detail-panels";
import { AssignmentHistory } from "../components/assignment-history";
import { OperationalRecords } from "../components/operational-records";
import type { DamageRecord, RepairRecord, ReturnRecord, TransferRecord } from "../types/operational-records";

const openReturn = (status: string) =>
  ["INITIATED", "RECEIVED", "INSPECTED"].includes(status);

function AssetRecord({ id }: { id: string }) {
  const assetQuery = useQuery(assetDetailQuery(id));
  const params = { assetId: id };
  const returns = useRecords<ReturnRecord>(
    "/returns",
    assetQuery.isSuccess,
    params,
  );
  const reports = useRecords<DamageRecord>(
    "/damage-reports",
    assetQuery.isSuccess,
    params,
  );
  const tasks = useRecords<RepairRecord>(
    "/maintenance-tasks",
    assetQuery.isSuccess,
    params,
  );
  const transfers = useRecords<TransferRecord>(
    "/transfers",
    assetQuery.isSuccess,
    params,
  );
  if (assetQuery.isPending)
    return <Skeleton className="h-40 w-full" aria-label="Loading asset" />;
  if (assetQuery.isError)
    return (
      <ErrorState
        message={errorMessage(assetQuery.error)}
        retry={() => void assetQuery.refetch()}
      />
    );
  const asset = assetQuery.data.data;
  const pendingReturn = returns.data?.find(
    (row) =>
      row.assignmentId === asset.activeCustody?.id && openReturn(row.status),
  );
  const transferPending =
    transfers.data?.some((row) => row.status === "PENDING") ?? false;
  return (
    <div className="@container/asset-record grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:gap-6">
      <section
        aria-label="Asset Identity Summary"
        className="dash-panel flex flex-col gap-3 p-3 lg:p-5 @min-[56rem]/asset-record:flex-row @min-[56rem]/asset-record:items-center @min-[56rem]/asset-record:justify-between"
      >
        <div className="flex min-w-0 items-start gap-3.5">
          <div className="mt-0.5 grid size-11 shrink-0 place-items-center rounded-md border bg-[var(--dash-raised)] text-primary">
            <Laptop className="size-[22px]" aria-hidden="true" />
          </div>
          <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-1 wrap-anywhere">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[13px] text-primary">{asset.assetTag}</span>
              <span className="text-muted-foreground" aria-hidden="true">
                ·
              </span>
              <span className="dash-label">{asset.model.category.name}</span>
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
              {asset.model.manufacturer} {asset.model.modelName}
            </h1>
            <p className="dash-mono wrap-anywhere">
              Serial: {asset.serialNumber} · {asset.location.name}
              {asset.department && ` · ${asset.department.name}`}
            </p>
          </div>
        </div>
        <AssetActions
          asset={asset}
          pendingReturn={pendingReturn}
          returnsLoaded={returns.isSuccess}
          transferPending={transferPending}
          transfersLoaded={transfers.isSuccess}
        />
      </section>
      <div className="grid min-w-0 gap-4 lg:gap-6 @min-[48rem]/asset-record:grid-cols-2">
        <Custody asset={asset} />
        <AssetInformation asset={asset} />
      </div>
      <div className="grid min-w-0 gap-4 lg:gap-6 @min-[56rem]/asset-record:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-4 lg:gap-6 @min-[56rem]/asset-record:col-span-7">
          <AssignmentHistory assetId={id} />
          <OperationalRecords
            returns={returns}
            reports={reports}
            tasks={tasks}
            transfers={transfers}
          />
        </div>
        <div className="flex min-h-0 min-w-0 flex-col @min-[56rem]/asset-record:col-span-5 @min-[56rem]/asset-record:max-h-[calc(100dvh-5rem)] @min-[56rem]/asset-record:[contain:size]">
          <ActivityHistory assetId={id} />
        </div>
      </div>
    </div>
  );
}

export function AssetDetails() {
  const { id = "" } = useParams();
  return <div data-slot="asset-details" className="grid min-w-0 gap-y-3!">
    <DetailBack fallback="/inventory" fallbackLabel="Back to Inventory" />
    {/^\d+$/.test(id) ? <AssetRecord key={id} id={id} /> : <ErrorState message="This asset ID is invalid." />}
  </div>;
}
