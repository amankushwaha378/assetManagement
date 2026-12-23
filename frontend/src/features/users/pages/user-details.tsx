import { UserProfileLink } from "@/shared/user-profile-link";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  ClipboardList,
  History,
  KeyRound,
  Laptop,
  LockKeyhole,
  Wrench,
} from "lucide-react";
import { Tabs } from "radix-ui";
import { useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell } from "@/components/ui/table";
import {
  AccountStatus,
  RoleBadges,
} from "@/features/accounts/components/account-display";
import { AccountActions } from "../components/account-actions";
import { AssignAsset } from "@/features/assignments/components/assignment-form";
import { ApiError, errorMessage } from "@/lib/api";
import { isOperator } from "@/features/auth/permissions";
import type { User } from "@/features/auth/session";
import { DetailBack, DetailLink } from "@/shared/detail-navigation";
import { AssetIdentity } from "@/shared/asset-ui";
import { AccessDenied, ErrorState } from "@/components/common/feedback";
import {
  WorkflowStatus,
  WorkflowTable,
  WorkflowTabsList,
} from "@/shared/workflow-ui";
import {
  userDetailsQuery,
  userProfileRolesQuery,
  type AssetIdentity as ProfileAsset,
  type UserDetailsRecord,
} from "../api/users";
import { stamp, nameOf } from "@/lib/record-format";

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

function ProfileRecords({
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

export default function UserDetails({ viewer }: { viewer: User }) {
  const { id } = useParams();
  const userId = Number(id);
  const validId = Boolean(
    id && /^\d+$/.test(id) && userId > 0 && userId <= 2_147_483_647,
  );
  const query = useQuery(userDetailsQuery(userId, validId));
  const profile = query.data;
  const operator = isOperator(viewer);
  const canManageAccount =
    viewer.roles.includes("ADMIN") && Boolean(profile && !profile.isSuperAdmin);
  const roles = useQuery(userProfileRolesQuery(canManageAccount));
  const profileName = profile && nameOf(profile);

  return (
    <div className="grid min-w-0 gap-y-3!">
      <DetailBack fallback="/admin/users" fallbackLabel="Back to Users" />
      {!validId ? (
        <ErrorState message="User not found." />
      ) : query.isError ? (
        query.error instanceof ApiError && query.error.status === 403 ? (
          <AccessDenied />
        ) : (
          <ErrorState
            message={errorMessage(query.error)}
            retry={() => void query.refetch()}
          />
        )
      ) : !profile ? (
        <Skeleton className="h-48" aria-label="Loading user details" />
      ) : (
        <div className="@container/user-record record-details grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:gap-5">
          <header className="dash-panel flex min-w-0 flex-col gap-3 p-3 lg:p-5 @min-[56rem]/user-record:flex-row @min-[56rem]/user-record:items-center @min-[56rem]/user-record:justify-between motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200">
            <div className="flex min-w-0 flex-1 items-start gap-3.5">
              <span
                aria-hidden="true"
                className="mt-0.5 grid size-11 shrink-0 place-items-center rounded-md border bg-[var(--dash-raised)] font-heading text-base font-semibold text-primary"
              >
                {profile.firstName.charAt(0)}
                {profile.lastName.charAt(0)}
              </span>
              <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="dash-mono">USR-{profile.id}</span>
                  <AccountStatus row={profile} />
                  {profile.isSuperAdmin && (
                    <Badge variant="neutral">
                      <LockKeyhole aria-hidden="true" /> Super Admin locked
                    </Badge>
                  )}
                </div>
                <h1 className="font-heading text-xl leading-tight font-semibold wrap-anywhere sm:text-2xl">
                  {profileName}
                </h1>
                <a
                  href={`mailto:${profile.email}`}
                  className="text-sm wrap-anywhere text-muted-foreground hover:text-primary hover:underline"
                >
                  {profile.email}
                </a>
              </div>
            </div>
            {((operator && profile.isActive) || canManageAccount) && (
              <div
                data-compact-workflow-actions
                className="flex min-w-0 flex-wrap items-center gap-2 @min-[56rem]/user-record:max-w-1/2 @min-[56rem]/user-record:justify-end"
              >
                {operator && profile.isActive && (
                  <AssignAsset
                    key={`assign-${profile.id}`}
                    user={viewer}
                    assignee={{
                      ...profile,
                      departmentName: profile.department?.name ?? null,
                    }}
                  />
                )}
                {canManageAccount && (
                  <AccountActions
                    key={`actions-${profile.id}`}
                    row={{
                      ...profile,
                      roles: profile.roles.map(({ name }) => name),
                      departmentName: profile.department?.name ?? null,
                    }}
                    roles={roles.data ?? []}
                    ownAccount={profile.id === viewer.id}
                    retryRoles={
                      roles.isError ? () => void roles.refetch() : undefined
                    }
                  />
                )}
              </div>
            )}
          </header>
          <section className="dash-panel" aria-labelledby="profile-information">
            <header className="dash-panel-header">
              <h2 id="profile-information" className="dash-title">
                User Information
              </h2>
            </header>
            <dl className="grid grid-cols-[minmax(0,1fr)] gap-x-5 gap-y-3 p-3 lg:p-5 @sm/user-record:grid-cols-2 @min-[64rem]/user-record:grid-cols-4">
              <div className="grid content-start gap-1">
                <dt className="dash-label">Department</dt>
                <dd className="text-sm wrap-anywhere">
                  {profile.department?.name ?? "Unallocated"}
                </dd>
              </div>
              <div className="grid content-start gap-1">
                <dt className="dash-label">Reporting manager</dt>
                <dd className="text-sm wrap-anywhere">
                  <UserProfileLink person={profile.department?.manager} />
                </dd>
              </div>
              <div className="grid content-start gap-1">
                <dt className="dash-label">Assigned roles</dt>
                <dd>
                  <RoleBadges roles={profile.roles.map(({ name }) => name)} />
                </dd>
              </div>
              <div className="grid content-start gap-1">
                <dt className="dash-label">Account created</dt>
                <dd className="text-sm">{stamp(profile.createdAt)}</dd>
              </div>
            </dl>
          </section>
          <ProfileRecords
            key={profile.id}
            profile={profile}
            operator={operator}
          />
        </div>
      )}
    </div>
  );
}
