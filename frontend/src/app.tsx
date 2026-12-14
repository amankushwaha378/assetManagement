import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, type ReactNode } from "react";
import {
  ArrowLeftRight,
  Boxes,
  Building2,
  ChartNoAxesCombined,
  ClipboardList,
  FileClock,
  FileText,
  KeyRound,
  Layers3,
  LayoutDashboard,
  MapPin,
  PackageCheck,
  RotateCcw,
  Settings,
  ShieldCheck,
  Tags,
  UsersRound,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import {
  matchPath,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useOutletContext,
  useParams,
} from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { AdministrationLayout } from "@/shared/administration-layout";
import {
  StitchWorkspace,
  type NavigationItem,
} from "@/shared/stitch-workspace";
import { AccessDenied, ErrorState } from "@/shared/feedback";
import { Login } from "@/pages/login";
import { ChangePassword } from "@/pages/change-password";
import { api, errorMessage } from "@/services/api";
import {
  canApproveRequests,
  canViewUserProfiles,
  isOperator,
  sessionQuery,
  type User,
} from "@/services/session";
import { UserProfileLinks } from "@/shared/user-profile-link";
import { ReceiptDeliveryDialog } from "@/shared/receipt-delivery";
import { useNotificationSocket } from "@/hooks/use-notification-socket";
import { useSignOut } from "@/hooks/use-sign-out";
import { dashboardMetrics } from "@/services/dashboard";
import { approvalsQueuePath } from "@/services/requests";

const Reports = lazy(() =>
  import("@/pages/reports").then((module) => ({ default: module.Reports })),
);
const DashboardWorkspace = lazy(() =>
  import("@/pages/dashboard-workspace").then((module) => ({
    default: module.DashboardWorkspace,
  })),
);
const InventoryWorkspace = lazy(() =>
  import("@/pages/inventory-workspace").then((module) => ({
    default: module.InventoryWorkspace,
  })),
);
const AssetDetails = lazy(() =>
  import("@/pages/asset-details").then((module) => ({
    default: module.AssetDetails,
  })),
);
const Assignments = lazy(() => import("@/pages/assignments"));
const SignReceipt = lazy(() => import("@/pages/sign-receipt"));
const MyAssets = lazy(() => import("@/pages/my-assets"));
const RequestsWorkspace = lazy(() => import("@/pages/requests-workspace"));
const MyRequests = lazy(() =>
  import("@/pages/requests").then((module) => ({ default: module.MyRequests })),
);
const Returns = lazy(() => import("@/pages/returns"));
const AuditLogs = lazy(() => import("@/pages/audit"));
const Licenses = lazy(() => import("@/pages/licenses"));
const Maintenance = lazy(() =>
  import("@/pages/maintenance").then((module) => ({
    default: module.Maintenance,
  })),
);
const Notifications = lazy(() =>
  import("@/pages/operations").then((module) => ({
    default: module.Notifications,
  })),
);
const Transfers = lazy(() =>
  import("@/pages/transfers").then((module) => ({ default: module.Transfers })),
);
const CatalogAdmin = lazy(() =>
  import("@/pages/admin").then((module) => ({ default: module.CatalogAdmin })),
);
const RolesAdmin = lazy(() =>
  import("@/pages/admin").then((module) => ({ default: module.RolesAdmin })),
);
const UsersAdmin = lazy(() =>
  import("@/pages/admin").then((module) => ({ default: module.UsersAdmin })),
);
const ReceiptPolicyAdmin = lazy(() => import("@/pages/admin-receipt-policy"));
const UserDetails = lazy(() => import("@/pages/user-details"));
const MyProfile = lazy(() => import("@/pages/my-profile"));

const operations: NavigationItem[] = [
  { label: "Lifecycle Overview", to: "/dashboard", icon: LayoutDashboard },
  { label: "Inventory", to: "/inventory", icon: Boxes },
  { label: "Assignments", to: "/assignments", icon: PackageCheck },
  { label: "Returns", to: "/returns", icon: RotateCcw },
  { label: "Maintenance", to: "/maintenance", icon: Wrench },
  { label: "Transfers", to: "/transfers", icon: ArrowLeftRight },
  { label: "Software licenses", to: "/licenses", icon: KeyRound },
  { label: "Reports", to: "/reports", icon: ChartNoAxesCombined },
  { label: "Audit logs", to: "/audit", icon: FileClock },
];
const administrationRoutes = [
  {
    path: "users",
    label: "Users",
    icon: UsersRound,
    role: "directory",
    page: (user: User) => <UsersAdmin user={user} />,
  },
  {
    path: "departments",
    label: "Departments",
    icon: Building2,
    role: "admin",
    page: <CatalogAdmin key="departments" kind="departments" />,
  },
  {
    path: "roles",
    label: "Roles",
    icon: ShieldCheck,
    role: "admin",
    page: <RolesAdmin />,
  },
  {
    path: "locations",
    label: "Locations",
    icon: MapPin,
    role: "operator",
    page: <CatalogAdmin key="locations" kind="locations" />,
  },
  {
    path: "categories",
    label: "Categories",
    icon: Tags,
    role: "operator",
    page: <CatalogAdmin key="categories" kind="categories" />,
  },
  {
    path: "models",
    label: "Models",
    icon: Layers3,
    role: "operator",
    page: <CatalogAdmin key="models" kind="models" />,
  },
  {
    path: "receipt-policy",
    label: "Asset Use Policy",
    icon: FileText,
    role: "admin",
    page: <ReceiptPolicyAdmin />,
  },
] satisfies Array<{
  path: string;
  label: string;
  icon: LucideIcon;
  role: AccessRole;
  page: ReactNode | ((user: User) => ReactNode);
}>;
const personalNavigation: NavigationItem[] = [
  { label: "My assets", to: "/my/assets", icon: Boxes },
  { label: "My requests", to: "/my/requests", icon: ClipboardList },
];
const tablePagePaths = [
  ...operations.map(({ to }) => to),
  ...personalNavigation.map(({ to }) => to),
  ...administrationRoutes.map(({ path }) => `/admin/${path}`),
  "/requests",
  "/notifications",
];

function ProtectedShell({ user }: { user: User | null | undefined }) {
  const { pathname } = useLocation();
  const signOut = useSignOut();
  if (!user)
    return (
      <Navigate
        to="/login"
        replace
        state={
          pathname === "/my/assets" ? { returnTo: "/my/assets" } : undefined
        }
      />
    );
  return <SignedInWorkspace user={user} onSignOut={signOut.mutateAsync} />;
}

function SignedInWorkspace({
  user,
  onSignOut,
}: {
  user: User;
  onSignOut: () => Promise<void>;
}) {
  useNotificationSocket(user.id, user.sessionVersion);
  const { pathname } = useLocation();
  const operator = isOperator(user);
  const canApprove = canApproveRequests(user);
  const metrics = useQuery({ ...dashboardMetrics, enabled: operator });
  const queues = useQuery({
    queryKey: ["dashboard", "sidebar-queues"],
    queryFn: ({ signal }) =>
      api<{ pendingReturns: number; pendingTransfers: number }>(
        "/dashboard/workflow-queues",
        { signal },
      ),
    enabled: operator,
  });
  const items: NavigationItem[] = [...(operator ? operations : [])];
  if (operator || canApprove)
    items.push({ label: "Requests", to: "/requests", icon: ClipboardList });
  if (operator)
    items.push({ label: "Administration", to: "/admin", icon: Settings });
  else if (canAccess(user, "directory"))
    items.push({ label: "Users", to: "/admin/users", icon: UsersRound });
  if (!operator && user.roles.includes("TECHNICIAN"))
    items.push({ label: "Maintenance", to: "/maintenance", icon: Wrench });
  items.push(...personalNavigation);
  const dashboard = Boolean(matchPath("/dashboard", pathname));
  const assetDetails = Boolean(matchPath("/inventory/:id", pathname));
  const userDetails = Boolean(matchPath("/admin/users/:id", pathname));
  const returns = Boolean(matchPath("/returns", pathname));
  const personalRequests = Boolean(matchPath("/my/requests", pathname));
  const personalAssets = Boolean(matchPath("/my/assets", pathname));
  const personalProfile = Boolean(matchPath("/me", pathname));
  const reports = Boolean(matchPath("/reports", pathname));
  const auditLogs = Boolean(matchPath("/audit", pathname));
  const administration = Boolean(matchPath("/admin/*", pathname));
  const title = dashboard
    ? "Dashboard"
    : reports
      ? "Reports"
      : auditLogs
        ? "Audit Logs"
        : personalAssets
          ? "My Assets"
          : personalRequests
            ? "My Requests"
            : returns
              ? "Returns & Inspections"
              : assetDetails
                ? "Asset Details"
                : personalProfile
                  ? "My Profile"
                  : matchPath("/notifications", pathname)
                    ? "Notifications"
                    : userDetails
                      ? "User Details"
                      : administration
                        ? (administrationRoutes.find(({ path }) =>
                            matchPath(`/admin/${path}`, pathname),
                          )?.label ?? "Administration")
                        : (items.find((item) => matchPath(item.to, pathname))
                            ?.label ?? "Asset management");
  const data = metrics.data?.data;
  const work = queues.data?.data;
  const counts = operator
    ? {
        "/inventory": data?.assets.totalCount,
        "/assignments": data?.assignments.active,
        "/returns": work?.pendingReturns,
        "/transfers": work?.pendingTransfers,
        "/maintenance": data
          ? data.maintenance.pending + data.maintenance.inProgress
          : undefined,
        "/requests": data?.requests.pending,
        "/licenses": data?.licenses.totalLicenses,
      }
    : {};
  return (
    <UserProfileLinks viewer={user}>
      <ReceiptDeliveryDialog />
      <StitchWorkspace
        user={user}
        items={items}
        onSignOut={onSignOut}
        title={title}
        counts={counts}
        documentScroll={userDetails || reports || dashboard}
        detailPage={userDetails || assetDetails}
        fitTable={tablePagePaths.some((path) => matchPath(path, pathname))}
      >
        <Suspense
          fallback={
            <Skeleton className="h-40 w-full" aria-label="Loading page" />
          }
        >
          <Outlet context={user} />
        </Suspense>
      </StitchWorkspace>
    </UserProfileLinks>
  );
}

function HomeRoute() {
  const user = useOutletContext<User>();
  return (
    <Navigate to={isOperator(user) ? "/dashboard" : "/my/assets"} replace />
  );
}

type AccessRole =
  | "operator"
  | "admin"
  | "approver"
  | "requests"
  | "maintenance"
  | "directory";

function canAccess(user: User, role: AccessRole) {
  return role === "admin"
    ? user.roles.includes("ADMIN")
    : role === "directory"
      ? canViewUserProfiles(user)
      : role === "approver"
        ? canApproveRequests(user)
        : role === "requests"
          ? isOperator(user) || canApproveRequests(user)
          : role === "maintenance"
            ? isOperator(user) || user.roles.includes("TECHNICIAN")
            : isOperator(user);
}

function Restricted({
  render,
  role = "operator",
}: {
  render: (user: User) => ReactNode;
  role?: AccessRole;
}) {
  const user = useOutletContext<User>();
  return canAccess(user, role) ? render(user) : <AccessDenied />;
}

function AdministrationIndex() {
  const user = useOutletContext<User>();
  const first = administrationRoutes.find(({ role }) => canAccess(user, role));
  return first ? <Navigate to={first.path} replace /> : <AccessDenied />;
}

function LegacyAdminAssets() {
  const { id } = useParams();
  const { search, hash, state } = useLocation();
  const pathname = id ? `/inventory/${encodeURIComponent(id)}` : "/inventory";
  return <Navigate to={{ pathname, search, hash }} state={state} replace />;
}

function PersonalRequests() {
  return <MyRequests user={useOutletContext<User>()} />;
}

function PersonalAssets() {
  return <MyAssets user={useOutletContext<User>()} />;
}

function PersonalProfile() {
  return <MyProfile user={useOutletContext<User>()} />;
}

export function App({ componentPreview }: { componentPreview?: ReactNode }) {
  const session = useQuery(sessionQuery);
  const { pathname } = useLocation();
  const passwordPage = Boolean(matchPath("/change-password", pathname));
  if (session.isPending)
    return (
      <main className="grid min-h-dvh place-items-center">
        <Skeleton className="h-10 w-48" aria-label="Checking session" />
      </main>
    );
  if (session.data?.mustChangePassword && !passwordPage)
    return <Navigate to="/change-password" replace />;
  if (
    session.isError &&
    !matchPath("/login", pathname) &&
    !matchPath("/sign", pathname)
  ) {
    return (
      <main className="mx-auto h-dvh max-w-lg overflow-y-auto p-4">
        <ErrorState
          message={errorMessage(session.error)}
          retry={() => void session.refetch()}
        />
      </main>
    );
  }
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/sign" element={<SignReceipt />} />
      {componentPreview && (
        <Route path="/__components" element={componentPreview} />
      )}
      <Route
        path="/change-password"
        element={
          session.data?.mustChangePassword ? (
            <ChangePassword />
          ) : (
            <Navigate to={session.data ? "/" : "/login"} replace />
          )
        }
      />
      <Route element={<ProtectedShell user={session.data} />}>
        <Route index element={<HomeRoute />} />
        <Route
          path="/dashboard"
          element={<Restricted render={() => <DashboardWorkspace />} />}
        />
        <Route
          path="/inventory"
          element={<Restricted render={() => <InventoryWorkspace />} />}
        />
        <Route
          path="/inventory/:id"
          element={<Restricted render={() => <AssetDetails />} />}
        />
        <Route
          path="/requests"
          element={
            <Restricted
              role="requests"
              render={(user) => <RequestsWorkspace user={user} />}
            />
          }
        />
        <Route
          path="/approvals"
          element={
            <Restricted
              role="approver"
              render={() => <Navigate to={approvalsQueuePath} replace />}
            />
          }
        />
        <Route
          path="/assignments"
          element={
            <Restricted render={(user) => <Assignments user={user} />} />
          }
        />
        <Route
          path="/returns"
          element={<Restricted render={(user) => <Returns user={user} />} />}
        />
        <Route
          path="/maintenance"
          element={
            <Restricted
              role="maintenance"
              render={(user) => <Maintenance user={user} />}
            />
          }
        />
        <Route
          path="/damage"
          element={
            <Restricted
              render={() => <Navigate to="/maintenance?tab=damage" replace />}
            />
          }
        />
        <Route
          path="/transfers"
          element={<Restricted render={() => <Transfers />} />}
        />
        <Route
          path="/licenses"
          element={<Restricted render={(user) => <Licenses user={user} />} />}
        />
        <Route
          path="/reports"
          element={<Restricted render={() => <Reports />} />}
        />
        <Route
          path="/audit"
          element={<Restricted render={() => <AuditLogs />} />}
        />
        <Route
          path="/admin/users/:id"
          element={
            <Restricted
              role="directory"
              render={(user) => <UserDetails viewer={user} />}
            />
          }
        />
        <Route path="/admin/assets/:id?" element={<LegacyAdminAssets />} />
        <Route
          path="/admin"
          element={
            <Restricted
              role="directory"
              render={(user) => (
                <AdministrationLayout
                  user={user}
                  tabs={administrationRoutes.filter(({ role }) =>
                    canAccess(user, role),
                  )}
                />
              )}
            />
          }
        >
          <Route index element={<AdministrationIndex />} />
          {administrationRoutes.map(({ path, role, page }) => (
            <Route
              key={path}
              path={path}
              element={
                <Restricted
                  role={role}
                  render={(user) =>
                    typeof page === "function" ? page(user) : page
                  }
                />
              }
            />
          ))}
        </Route>
        <Route path="/my/assets" element={<PersonalAssets />} />
        <Route path="/me" element={<PersonalProfile />} />
        <Route path="/my/profile" element={<Navigate to="/me" replace />} />
        <Route path="/my/requests" element={<PersonalRequests />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route
          path="*"
          element={<ErrorState message="This page could not be found." />}
        />
      </Route>
    </Routes>
  );
}
