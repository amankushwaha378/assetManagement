import { useQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { getWorkspaceNavigation } from "./navigation";
import { StitchWorkspace } from "./stitch-workspace";
import { api } from "@/lib/api";
import type { User } from "@/features/auth/session";
import { UserProfileLinks } from "@/shared/user-profile-link";
import { ReceiptDeliveryDialog } from "@/features/assignments/components/receipt-delivery";
import { useNotificationSocket } from "@/features/notifications/hooks/use-notification-socket";
import { useSignOut } from "@/features/auth/hooks/use-sign-out";
import { dashboardMetrics } from "@/features/dashboard/api/dashboard";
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
  const { operator, items, title, documentScroll, detailPage, fitTable } =
    getWorkspaceNavigation(user, pathname, administrationRoutes);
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
