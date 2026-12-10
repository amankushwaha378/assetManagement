import { UserProfileLink } from "@/shared/user-profile-link";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, KeyRound, Laptop, RotateCcw } from "lucide-react";
import { Tabs } from "radix-ui";
import { useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell } from "@/components/ui/table";
import { AccountActions, AccountStatus, RoleBadges, type DirectoryUser } from "@/pages/admin-directory";
import { AssignAsset } from "@/pages/assignment-form";
import { api, ApiError, errorMessage } from "@/services/api";
import { ResetUserPassword } from "@/pages/reset-user-password";
import { isOperator, type User } from "@/services/session";
import { DetailBack, DetailLink } from "@/shared/detail-navigation";
import { AccessDenied, ErrorState } from "@/shared/feedback";
import { nameOf, stamp, WorkflowMetrics, WorkflowStatus, WorkflowTable, type Named, type Person } from "@/shared/workflow-ui";

type AssetIdentity = { id: number; assetTag: string; model: { manufacturer: string; modelName: string } };
type Custody = { id: number; asset: AssetIdentity; assignedAt: string; returnedAt: string | null };

interface UserDetailsRecord extends Omit<DirectoryUser, "roles" | "departmentName"> {
  department: (Named & { manager: Person | null }) | null;
  roles: Named[];
  activeAssets: {
    assignmentId: number; assetId: number; assetTag: string; modelName: string; manufacturer: string;
    categoryName: string; assignedAt: string; expectedReturnDate: string | null; receiptConfirmed: boolean;
    pendingReturn: { id: number; status: string; expectedReturnDate: string | null } | null;
  }[];
  requests: { id: number; createdAt: string; category: { name: string }; status: string }[];
  licenses: { id: number; assignedAt: string; license: { name: string; vendor: string; expiryDate: string | null } }[];
  custodyHistory: Custody[];
  maintenance: { id: number; asset: AssetIdentity; maintenanceType: string; status: string }[];
  managedDepartments: (Named & { memberCount: number; assetCount: number })[];
}

function ProfileTable<T extends { id: number }>({ title, rows, headers, cells, empty }: {
  title: string; rows: T[]; headers: string[]; cells: (row: T) => ReactNode[]; empty: string;
}) {
  const [page, setPage] = useState(1);
  return <WorkflowTable title={title} unit="records" rows={rows} headers={headers} empty={empty}
    render={(row) => cells(row).map((cell, i) => <TableCell key={headers[i]} className="text-sm">{cell}</TableCell>)}
    page={page} setPage={setPage} loading={false} retry={() => {}} compact />;
}

function AssetTag({ assetId, tag, linked }: { assetId: number; tag: string; linked: boolean }) {
  return linked ? <DetailLink to={`/inventory/${assetId}`} className="dash-mono font-medium text-primary hover:underline">{tag}</DetailLink>
    : <span className="dash-mono">{tag}</span>;
}

function ProfileRecords({ profile, operator }: { profile: UserDetailsRecord; operator: boolean }) {
  const history = profile.custodyHistory.flatMap(({ id, asset, assignedAt, returnedAt }) => [
    { id: id * 2, asset, event: "ASSIGNED", date: assignedAt },
    ...(returnedAt ? [{ id: id * 2 + 1, asset, event: "RETURNED", date: returnedAt }] : []),
  ]).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const tabs = [
    { id: "assets", label: "Assigned Assets", count: profile.activeAssets.length },
    { id: "requests", label: "Requests", count: profile.requests.length },
    { id: "licenses", label: "Software Licenses", count: profile.licenses.length },
    { id: "history", label: "Asset History", count: history.length },
    { id: "maintenance", label: "Maintenance Tasks", count: profile.maintenance.length },
    { id: "departments", label: "Managed Departments", count: profile.managedDepartments.length },
  ];
  const assetLabel = ({ id, assetTag, model }: AssetIdentity) => <div className="grid gap-0.5">
    <span>{model.manufacturer} {model.modelName}</span><AssetTag assetId={id} tag={assetTag} linked={operator} />
  </div>;

  return <Tabs.Root defaultValue="assets" className="grid min-w-0 gap-3">
    <Tabs.List aria-label="User records" className="flex flex-wrap gap-x-2 gap-y-1 border-b pb-1">
      {tabs.map(({ id, label, count }) => <Tabs.Trigger key={id} value={id}
        className="inline-flex min-h-10 items-center gap-2 rounded-md px-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">
        {label}<span className="rounded-sm bg-muted px-1.5 font-mono text-xs text-muted-foreground">{count}</span>
      </Tabs.Trigger>)}
    </Tabs.List>
    <Tabs.Content value="assets" className="min-w-0">
      <ProfileTable title="Assigned Assets" empty="This user has no assets in active custody."
        headers={["Asset tag", "Asset and model", "Category", "Assigned", "Expected return", "Status"]}
        rows={profile.activeAssets.map((asset) => ({ ...asset, id: asset.assignmentId }))}
        cells={(asset) => [<AssetTag assetId={asset.assetId} tag={asset.assetTag} linked={operator} />,
          `${asset.manufacturer} ${asset.modelName}`, asset.categoryName, stamp(asset.assignedAt),
          stamp(asset.pendingReturn?.expectedReturnDate ?? asset.expectedReturnDate),
          <WorkflowStatus status={asset.pendingReturn?.status ?? (asset.receiptConfirmed ? "ASSIGNED" : "AWAITING_RECEIPT")} />]} />
    </Tabs.Content>
    <Tabs.Content value="requests" className="min-w-0">
      <ProfileTable title="Requests" empty="This user has not submitted any asset requests."
        headers={["Request ID", "Category", "Requested", "Status"]} rows={profile.requests}
        cells={(row) => [`REQ-${row.id}`, row.category.name, stamp(row.createdAt), <WorkflowStatus status={row.status} />]} />
    </Tabs.Content>
    <Tabs.Content value="licenses" className="min-w-0">
      <ProfileTable title="Software Licenses" empty="This user has no allocated software seats."
        headers={["Software", "Vendor", "Assigned", "Expires", "Status"]} rows={profile.licenses}
        cells={({ license, assignedAt }) => [license.name, license.vendor, stamp(assignedAt), stamp(license.expiryDate),
          <WorkflowStatus status={license.expiryDate && license.expiryDate < new Date().toISOString().slice(0, 10) ? "EXPIRED" : "ACTIVE"} />]} />
    </Tabs.Content>
    <Tabs.Content value="history" className="min-w-0">
      <ProfileTable title="Asset Custody History" empty="No custody events are recorded for this user."
        headers={["Asset", "Event", "Date"]} rows={history}
        cells={(row) => [assetLabel(row.asset), <WorkflowStatus status={row.event} />, stamp(row.date)]} />
    </Tabs.Content>
    <Tabs.Content value="maintenance" className="min-w-0">
      <ProfileTable title="Maintenance Tasks" empty="No maintenance tasks are assigned to this user."
        headers={["Task ID", "Asset", "Type", "Status"]} rows={profile.maintenance}
        cells={(row) => [`MT-${row.id}`, assetLabel(row.asset), <WorkflowStatus status={row.maintenanceType} />, <WorkflowStatus status={row.status} />]} />
    </Tabs.Content>
    <Tabs.Content value="departments" className="min-w-0">
      <ProfileTable title="Managed Departments" empty="No managed departments are visible for this user."
        headers={["Department", "Members", "Assets in department"]} rows={profile.managedDepartments}
        cells={(row) => [row.name, row.memberCount, row.assetCount]} />
    </Tabs.Content>
  </Tabs.Root>;
}

export default function UserDetails({ viewer }: { viewer: User }) {
  const { id } = useParams();
  const userId = Number(id);
  const validId = Boolean(id && /^\d+$/.test(id) && userId > 0 && userId <= 2_147_483_647);
  const query = useQuery({
    queryKey: ["users", "detail", userId],
    queryFn: ({ signal }) => api<UserDetailsRecord>(`/users/${userId}`, { signal }).then(({ data }) => data),
    enabled: validId,
    retry: (failures, error) => failures < 2 && (!(error instanceof ApiError) || error.status >= 500),
  });
  const profile = query.data;
  const operator = isOperator(viewer);
  const admin = viewer.roles.includes("ADMIN");
  const roles = useQuery({
    queryKey: ["roles", "profile-options"],
    queryFn: ({ signal }) => api<Named[]>("/roles", { signal }).then(({ data }) => data),
    enabled: admin && Boolean(profile),
  });
  const profileName = profile && nameOf(profile);

  return <div className="record-details grid min-w-0 gap-5">
    <DetailBack fallback="/admin/users" fallbackLabel="Back to Users" />
    {!validId ? <ErrorState message="User not found." />
      : query.isError ? query.error instanceof ApiError && query.error.status === 403
        ? <AccessDenied /> : <ErrorState message={errorMessage(query.error)} retry={() => void query.refetch()} />
      : !profile ? <Skeleton className="h-48" aria-label="Loading user details" />
      : <>
        <header className="dash-panel flex flex-wrap items-center justify-between gap-x-6 gap-y-4 p-5 sm:p-6 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200">
          <div className="flex min-w-0 items-center gap-4">
            <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-lg bg-primary/10 font-heading text-lg font-semibold text-primary">
              {profile.firstName.charAt(0)}{profile.lastName.charAt(0)}
            </span>
            <div className="grid min-w-0 gap-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="dash-mono">USR-{profile.id}</span>
                <AccountStatus row={profile} />
              </div>
              <h1 className="font-heading text-2xl leading-tight font-semibold wrap-anywhere">{profileName}</h1>
              <a href={`mailto:${profile.email}`} className="text-sm wrap-anywhere text-muted-foreground hover:text-primary hover:underline">{profile.email}</a>
            </div>
          </div>
          {(operator && profile.isActive || admin) && <div className="flex flex-wrap items-center gap-2">
            {operator && profile.isActive && <AssignAsset key={profile.id} assignee={{ ...profile, departmentName: profile.department?.name ?? null }} />}
            {admin && <ResetUserPassword key={`reset-${profile.id}`} userId={profile.id} name={nameOf(profile)} ownAccount={profile.id === viewer.id} />}
            {admin && <AccountActions key={profile.id} row={{
              ...profile, roles: profile.roles.map(({ name }) => name), departmentName: profile.department?.name ?? null,
            }} roles={roles.data ?? []} />}
            {roles.isError && <Button variant="outline" size="sm" onClick={() => void roles.refetch()}>Retry loading roles</Button>}
          </div>}
        </header>
        <WorkflowMetrics label="User overview" cards={[
          { label: "Assigned assets", value: profile.activeAssets.length, description: "Active custody", icon: Laptop },
          { label: "Pending requests", value: profile.requests.filter(({ status }) => status === "PENDING").length, description: "Awaiting review", icon: ClipboardList },
          { label: "Software licenses", value: profile.licenses.length, description: "Allocated seats", icon: KeyRound },
          { label: "Pending returns", value: profile.activeAssets.filter((asset) => asset.pendingReturn).length, description: "Open returns", icon: RotateCcw },
        ]} />
        <section className="dash-panel" aria-labelledby="profile-information">
          <header className="dash-panel-header"><h2 id="profile-information" className="dash-title">User Information</h2></header>
          <dl className="grid gap-x-5 gap-y-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
            <div className="grid content-start gap-1"><dt className="dash-label">Department</dt><dd className="text-sm wrap-anywhere">{profile.department?.name ?? "Unallocated"}</dd></div>
            <div className="grid content-start gap-1"><dt className="dash-label">Reporting manager</dt><dd className="text-sm wrap-anywhere"><UserProfileLink person={profile.department?.manager} /></dd></div>
            <div className="grid content-start gap-1"><dt className="dash-label">Assigned roles</dt><dd><RoleBadges roles={profile.roles.map(({ name }) => name)} /></dd></div>
            <div className="grid content-start gap-1"><dt className="dash-label">Account created</dt><dd className="text-sm">{stamp(profile.createdAt)}</dd></div>
          </dl>
        </section>
        <ProfileRecords key={profile.id} profile={profile} operator={operator} />
      </>}
  </div>;
}
