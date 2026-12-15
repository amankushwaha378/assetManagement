import { lazy, type ReactNode } from "react";
import {
  Building2,
  FileText,
  Layers3,
  MapPin,
  ShieldCheck,
  Tags,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { Navigate, Route, Routes, useLocation, useOutletContext, useParams } from "react-router-dom";
import { ChangePassword } from "@/features/auth/pages/change-password";
import { Login } from "@/features/auth/pages/login";
import { approvalsQueuePath } from "@/features/requests/requests";
import { Restricted } from "@/features/auth/guards/restricted";
import { canAccess, isOperator, type AccessRole } from "@/features/auth/permissions";
import type { User } from "@/features/auth/session";
import { AdministrationLayout } from "@/shared/administration-layout";
import { AccessDenied, ErrorState } from "@/components/common/feedback";

const Reports = lazy(() =>
  import("@/features/reports/pages/reports").then((module) => ({ default: module.Reports })),
);
const DashboardWorkspace = lazy(() =>
  import("@/features/dashboard/pages/dashboard-workspace").then((module) => ({
    default: module.DashboardWorkspace,
  })),
);
const InventoryWorkspace = lazy(() =>
  import("@/features/inventory/pages/inventory-workspace").then((module) => ({
    default: module.InventoryWorkspace,
  })),
);
const AssetDetails = lazy(() =>
  import("@/features/inventory/pages/asset-details").then((module) => ({
    default: module.AssetDetails,
  })),
);
const Assignments = lazy(() => import("@/features/assignments/pages/assignments"));
const SignReceipt = lazy(() => import("@/features/assignments/pages/sign-receipt"));
const MyAssets = lazy(() => import("@/features/my-assets/pages/my-assets"));
const RequestsWorkspace = lazy(() => import("@/features/requests/pages/requests-workspace"));
const MyRequests = lazy(() =>
  import("@/features/requests/pages/my-requests").then((module) => ({ default: module.MyRequests })),
);
const Returns = lazy(() => import("@/features/returns/pages/returns"));
const AuditLogs = lazy(() => import("@/features/audit/pages/audit"));
const Licenses = lazy(() => import("@/features/licenses/pages/licenses"));
const Maintenance = lazy(() =>
  import("@/features/maintenance/pages/maintenance").then((module) => ({
    default: module.Maintenance,
  })),
);
const Notifications = lazy(() =>
  import("@/features/notifications/pages/notifications").then((module) => ({
    default: module.Notifications,
  })),
);
const Transfers = lazy(() =>
  import("@/features/transfers/pages/transfers").then((module) => ({ default: module.Transfers })),
);
const CatalogAdmin = lazy(() =>
  import("@/features/administration/pages/catalog-workspace").then((module) => ({ default: module.CatalogAdmin })),
);
const RolesAdmin = lazy(() =>
  import("@/features/roles/pages/roles-admin").then((module) => ({ default: module.RolesAdmin })),
);
const UsersAdmin = lazy(() =>
  import("@/features/users/pages/users-admin").then((module) => ({ default: module.UsersAdmin })),
);
const ReceiptPolicyAdmin = lazy(() => import("@/features/administration/receipt-policy/admin-receipt-policy"));
const UserDetails = lazy(() => import("@/features/users/pages/user-details"));
const MyProfile = lazy(() => import("@/features/profile/pages/my-profile"));

export const administrationRoutes = [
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

function HomeRoute() {
  const user = useOutletContext<User>();
  return (
    <Navigate to={isOperator(user) ? "/dashboard" : "/my/assets"} replace />
  );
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

export function AppRoutes({
  user,
  componentPreview,
  protectedShell,
}: {
  user: User | null | undefined;
  componentPreview?: ReactNode;
  protectedShell: ReactNode;
}) {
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
          user?.mustChangePassword ? (
            <ChangePassword />
          ) : (
            <Navigate to={user ? "/" : "/login"} replace />
          )
        }
      />
      <Route element={protectedShell}>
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
