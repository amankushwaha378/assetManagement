import type { ReactNode } from "react";
import { Navigate, Route, Routes, useOutletContext } from "react-router-dom";
import { CatalogPage, ReceiptPolicyPage } from "@/features/administration";
import { AssignmentsPage, SignReceiptPage } from "@/features/assignments";
import { AuditLogsPage } from "@/features/audit";
import {
  canAccess,
  ChangePasswordPage,
  isOperator,
  LoginPage,
  Restricted,
  type User,
} from "@/features/auth";
import { AssetDetailsPage, InventoryPage } from "@/features/inventory";
import { DashboardPage } from "@/features/dashboard";
import { NotificationsPage } from "@/features/notifications";
import { MyProfilePage } from "@/features/profile";
import { MyAssetsPage } from "@/features/my-assets";
import { LicensesPage } from "@/features/licenses";
import { MaintenancePage } from "@/features/maintenance";
import { ReturnsPage } from "@/features/returns";
import { ReportsPage } from "@/features/reports";
import { UserDetailsPage, UsersPage } from "@/features/users";
import { TransfersPage } from "@/features/transfers";
import { approvalsQueuePath, MyRequestsPage, RequestsPage } from "@/features/requests";
import { AdministrationLayout } from "@/layouts/AdministrationLayout";
import { AccessDenied, ErrorState } from "@/components/common/feedback";
import { administrationTabs, administrationTabsBySection } from "./administration-tabs";

function HomeRoute() {
  const user = useOutletContext<User>();
  return (
    <Navigate to={isOperator(user) ? "/dashboard" : "/my/assets"} replace />
  );
}

function AdministrationIndex() {
  const user = useOutletContext<User>();
  const first = administrationTabs.find(({ role }) => canAccess(user, role));
  return first ? <Navigate to={first.path} replace /> : <AccessDenied />;
}

function AdministrationSection() {
  return (
    <Restricted
      role="directory"
      render={(user) => (
        <AdministrationLayout
          user={user}
          tabs={administrationTabs.filter(({ role }) => canAccess(user, role))}
        />
      )}
    />
  );
}

function PersonalRequests() {
  return <MyRequestsPage user={useOutletContext<User>()} />;
}

function PersonalAssets() {
  return <MyAssetsPage user={useOutletContext<User>()} />;
}

function PersonalProfile() {
  return <MyProfilePage user={useOutletContext<User>()} />;
}

export function AppRoutes({
  user,
  protectedShell,
}: {
  user: User | null | undefined;
  protectedShell: ReactNode;
}) {
  return (
    <Routes>
      {/* Routes outside the signed-in workspace. */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/sign" element={<SignReceiptPage />} />
      <Route
        path="/change-password"
        element={
          user?.mustChangePassword ? (
            <ChangePasswordPage />
          ) : (
            <Navigate to={user ? "/" : "/login"} replace />
          )
        }
      />

      <Route element={protectedShell}>
        <Route index element={<HomeRoute />} />
        <Route
          path="/dashboard"
          element={<Restricted render={() => <DashboardPage />} />}
        />
        <Route
          path="/inventory"
          element={<Restricted render={() => <InventoryPage />} />}
        />
        <Route
          path="/inventory/:id"
          element={<Restricted render={() => <AssetDetailsPage />} />}
        />
        <Route
          path="/requests"
          element={
            <Restricted
              role="requests"
              render={(user) => <RequestsPage user={user} />}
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
            <Restricted render={(user) => <AssignmentsPage user={user} />} />
          }
        />
        <Route
          path="/returns"
          element={<Restricted render={(user) => <ReturnsPage user={user} />} />}
        />
        <Route
          path="/maintenance"
          element={
            <Restricted
              role="maintenance"
              render={(user) => <MaintenancePage user={user} />}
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
          element={<Restricted render={() => <TransfersPage />} />}
        />
        <Route
          path="/licenses"
          element={<Restricted render={(user) => <LicensesPage user={user} />} />}
        />
        <Route
          path="/reports"
          element={<Restricted render={() => <ReportsPage />} />}
        />
        <Route
          path="/audit"
          element={<Restricted render={() => <AuditLogsPage />} />}
        />

        <Route
          path="/admin/users/:id"
          element={
            <Restricted
              role="directory"
              render={(user) => <UserDetailsPage viewer={user} />}
            />
          }
        />
        <Route path="/admin" element={<AdministrationSection />}>
          <Route index element={<AdministrationIndex />} />
          <Route
            path={administrationTabsBySection.users.path}
            element={
              <Restricted
                role={administrationTabsBySection.users.role}
                render={(user) => <UsersPage user={user} />}
              />
            }
          />
          <Route
            path={administrationTabsBySection.departments.path}
            element={
              <Restricted
                role={administrationTabsBySection.departments.role}
                render={() => <CatalogPage key="departments" kind="departments" />}
              />
            }
          />
          <Route
            path={administrationTabsBySection.categories.path}
            element={
              <Restricted
                role={administrationTabsBySection.categories.role}
                render={() => <CatalogPage key="categories" kind="categories" />}
              />
            }
          />
          <Route
            path={administrationTabsBySection.models.path}
            element={
              <Restricted
                role={administrationTabsBySection.models.role}
                render={() => <CatalogPage key="models" kind="models" />}
              />
            }
          />
          <Route
            path={administrationTabsBySection.receiptPolicy.path}
            element={
              <Restricted
                role={administrationTabsBySection.receiptPolicy.role}
                render={() => <ReceiptPolicyPage />}
              />
            }
          />
        </Route>

        <Route path="/my/assets" element={<PersonalAssets />} />
        <Route path="/me" element={<PersonalProfile />} />
        <Route path="/my/profile" element={<Navigate to="/me" replace />} />
        <Route path="/my/requests" element={<PersonalRequests />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route
          path="*"
          element={<ErrorState message="This page could not be found." />}
        />
      </Route>
    </Routes>
  );
}
