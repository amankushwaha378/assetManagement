import { useParams } from "react-router-dom";
import { ErrorState } from "@/components/common/feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api";
import { DetailBack } from "@/shared/detail-navigation";
import { useAssetDetail, useAssetLifecycleRecords } from "@/hooks/use-inventory";
import { AssetCustody } from "./components/custody";
import { AssetHeader } from "./components/header";
import { AssetInformation } from "./components/information";
import { AssetLifecycle } from "./components/lifecycle";

const openReturn = (status: string) =>
  ["INITIATED", "RECEIVED", "INSPECTED"].includes(status);

function AssetRecord({ id }: { id: string }) {
  const assetQuery = useAssetDetail(id);
  const { returns, reports, tasks, transfers } = useAssetLifecycleRecords(id, assetQuery.isSuccess);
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
      <AssetHeader
        asset={asset}
        pendingReturn={pendingReturn}
        returnsLoaded={returns.isSuccess}
        transferPending={transferPending}
        transfersLoaded={transfers.isSuccess}
      />
      <div className="grid min-w-0 gap-4 lg:gap-6 @min-[48rem]/asset-record:grid-cols-2">
        <AssetCustody asset={asset} />
        <AssetInformation asset={asset} />
      </div>
      <AssetLifecycle
        assetId={id}
        assetTag={asset.assetTag}
        returns={returns}
        reports={reports}
        tasks={tasks}
        transfers={transfers}
      />
    </div>
  );
}

export default function AssetDetailsPage() {
  const { id = "" } = useParams();
  return (
    <div data-slot="asset-details" className="grid min-w-0 gap-y-3!">
      <DetailBack fallback="/inventory" fallbackLabel="Back to Inventory" />
      {/^\d+$/.test(id) ? (
        <AssetRecord key={id} id={id} />
      ) : (
        <ErrorState message="This asset ID is invalid." />
      )}
    </div>
  );
}
