import { useQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { getWorkspaceNavigation } from "./navigation";
import { StitchWorkspace } from "./stitch-workspace";
import { canApproveRequests } from "@/features/auth/permissions";
import type { User } from "@/features/auth/session";
import { UserProfileLinks } from "@/shared/user-profile-link";
import { useNotificationSocket } from "@/features/notifications/hooks/use-notification-socket";
import { useSignOut } from "@/features/auth/hooks/use-sign-out";
import {
  dashboardApprovals,
  dashboardMetrics,
} from "@/features/dashboard/api/dashboard";
import { administrationRoutes } from "@/app/router";

export function ProtectedShell({ user }: { user: User | null | undefined }) {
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
  const { operator, groups, title, documentScroll, detailPage, fitTable } =
    getWorkspaceNavigation(user, pathname, administrationRoutes);
  const approver = canApproveRequests(user);
  const metrics = useQuery({ ...dashboardMetrics, enabled: operator });
  const approvals = useQuery(dashboardApprovals(user.id, approver));
  const data = operator ? metrics.data?.data : undefined;
  const counts = {
    "/assignments": data?.assignments.overdue,
    "/requests":
      (approver ? (approvals.data ?? 0) : 0) + (data?.requests.approved ?? 0),
  };
  return (
    <UserProfileLinks viewer={user}>
      <StitchWorkspace
        user={user}
        groups={groups}
        onSignOut={onSignOut}
        title={title}
        counts={counts}
        documentScroll={documentScroll}
        detailPage={detailPage}
        fitTable={fitTable}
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
