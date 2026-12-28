import { useState, type ReactNode } from "react";
import { Building2, ClipboardList, History, KeyRound, Laptop, Wrench } from "lucide-react";
import { Tabs } from "radix-ui";
import { TableCell } from "@/components/ui/table";
import { stamp } from "@/lib/record-format";
import { AssetIdentity } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { WorkflowStatus, WorkflowTable, WorkflowTabsList } from "@/shared/workflow-ui";
import type { AssetIdentity as ProfileAsset, UserDetailsRecord } from "../lib/users.types";

function ProfileTable<T extends { id: number }>({
  title,
  rows,
  headers,
  cells,
  empty,
}: {
  title: string;
  rows: T[];
  headers: string[];
  cells: (row: T) => ReactNode[];
  empty: string;
}) {
  const [page, setPage] = useState(1);
  return (
    <WorkflowTable
      title={title}
      unit="records"
      rows={rows}
      headers={headers}
      empty={empty}
      render={(row) =>
        cells(row).map((cell, i) => (
          <TableCell key={headers[i]} className="text-sm">
            {cell}
          </TableCell>
        ))
      }
      page={page}
      setPage={setPage}
      loading={false}
      retry={() => {}}
      compact
      responsive
    />
  );
}

function ProfileAssetLabel({
  assetId,
  model,
  tag,
  linked,
}: {
  assetId: number;
  model: string;
  tag: string;
  linked: boolean;
}) {
  const identity = <AssetIdentity label={model} tag={tag} />;
  return linked ? (
    <DetailLink
      to={`/inventory/${assetId}`}
      className="block text-primary hover:underline"
    >
      {identity}
    </DetailLink>
  ) : (
    identity
  );
}

export function UserRecords({
  profile,
  operator,
}: {
  profile: UserDetailsRecord;
  operator: boolean;
}) {
  const history = profile.custodyHistory
    .flatMap(({ id, asset, assignedAt, returnedAt }) => [
      { id: id * 2, asset, event: "ASSIGNED", date: assignedAt },
      ...(returnedAt
        ? [{ id: id * 2 + 1, asset, event: "RETURNED", date: returnedAt }]
        : []),
    ])
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const assetLabel = ({ id, assetTag, model }: ProfileAsset) => (
    <ProfileAssetLabel
      assetId={id}
      model={model.modelName}
      tag={assetTag}
      linked={operator}
    />
  );

  return (
    <Tabs.Root defaultValue="assets" className="grid min-w-0 gap-3">
      <WorkflowTabsList
        compact
        label="User records"
        items={[
          {
            value: "assets",
            label: "Assigned Assets",
            icon: Laptop,
            count: profile.activeAssets.length,
          },
          {
            value: "requests",
            label: "Requests",
            icon: ClipboardList,
            count: profile.requests.length,
          },
          {
            value: "licenses",
            label: "Software Licenses",
            icon: KeyRound,
            count: profile.licenses.length,
          },
          {
            value: "history",
            label: "Asset History",
            icon: History,
            count: history.length,
          },
          {
            value: "maintenance",
            label: "Maintenance Tasks",
            icon: Wrench,
            count: profile.maintenance.length,
          },
          {
            value: "departments",
            label: "Managed Departments",
            icon: Building2,
            count: profile.managedDepartments.length,
          },
        ]}
      />
      <Tabs.Content value="assets" className="min-w-0">
        <ProfileTable
          title="Assigned Assets"
          empty="This user has no assets in active custody."
          headers={[
            "Asset",
            "Category",
            "Assigned",
            "Expected return",
            "Status",
          ]}
          rows={profile.activeAssets.map((asset) => ({
            ...asset,
            id: asset.assignmentId,
          }))}
          cells={(asset) => [
            <ProfileAssetLabel
              assetId={asset.assetId}
              model={asset.modelName}
              tag={asset.assetTag}
              linked={operator}
            />,
            asset.categoryName,
            stamp(asset.assignedAt),
            stamp(
              asset.pendingReturn?.expectedReturnDate ??
                asset.expectedReturnDate,
            ),
            <WorkflowStatus
              status={
                asset.pendingReturn?.status ??
                (asset.receiptConfirmed ? "ASSIGNED" : "AWAITING_RECEIPT")
              }
            />,
          ]}
        />
      </Tabs.Content>
      <Tabs.Content value="requests" className="min-w-0">
        <ProfileTable
          title="Requests"
          empty="This user has not submitted any asset requests."
          headers={["Request ID", "Category", "Requested", "Status"]}
          rows={profile.requests}
          cells={(row) => [
            `REQ-${row.id}`,
            row.category.name,
            stamp(row.createdAt),
            <WorkflowStatus status={row.status} />,
          ]}
        />
      </Tabs.Content>
      <Tabs.Content value="licenses" className="min-w-0">
        <ProfileTable
          title="Software Licenses"
          empty="This user has no allocated software seats."
          headers={["Software", "Vendor", "Assigned", "Expires", "Status"]}
          rows={profile.licenses}
          cells={({ license, assignedAt }) => [
            license.name,
            license.vendor,
            stamp(assignedAt),
            stamp(license.expiryDate),
            <WorkflowStatus
              status={
                license.expiryDate &&
                license.expiryDate < new Date().toISOString().slice(0, 10)
                  ? "EXPIRED"
                  : "ACTIVE"
              }
            />,
          ]}
        />
      </Tabs.Content>
      <Tabs.Content value="history" className="min-w-0">
        <ProfileTable
          title="Asset Custody History"
          empty="No custody events are recorded for this user."
          headers={["Asset", "Event", "Date"]}
          rows={history}
          cells={(row) => [
            assetLabel(row.asset),
            <WorkflowStatus status={row.event} />,
            stamp(row.date),
          ]}
        />
      </Tabs.Content>
      <Tabs.Content value="maintenance" className="min-w-0">
        <ProfileTable
          title="Maintenance Tasks"
          empty="No maintenance tasks are assigned to this user."
          headers={["Task ID", "Asset", "Type", "Status"]}
          rows={profile.maintenance}
          cells={(row) => [
            `MT-${row.id}`,
            assetLabel(row.asset),
            <WorkflowStatus status={row.maintenanceType} />,
            <WorkflowStatus status={row.status} />,
          ]}
        />
      </Tabs.Content>
      <Tabs.Content value="departments" className="min-w-0">
        <ProfileTable
          title="Managed Departments"
          empty="No managed departments are visible for this user."
          headers={["Department", "Members", "Assets in department"]}
          rows={profile.managedDepartments}
          cells={(row) => [row.name, row.memberCount, row.assetCount]}
        />
      </Tabs.Content>
    </Tabs.Root>
  );
}
