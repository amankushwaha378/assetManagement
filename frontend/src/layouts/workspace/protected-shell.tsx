import { Suspense } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { getWorkspaceNavigation } from "./navigation";
import { getWorkspaceLayout, getWorkspacePageTitle } from "./page-layout";
import { WorkspaceLayout } from "./layout";
import { useSignOut } from "@/hooks/useAuth";
import type { User } from "@/shared/auth/lib/auth.types";
import { isOperator } from "@/shared/auth/lib/permissions";
import { UserProfileLinksProvider } from "@/shared/user-profile-link";
import { useNotificationSocket } from "@/hooks/useNotificationSocket";
import { useWorkspaceBadges } from "@/hooks/useWorkspaceData";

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
  const groups = getWorkspaceNavigation(user);
  const title = getWorkspacePageTitle(user, pathname);
  const { documentScroll, detailPage, fitTable } = getWorkspaceLayout(pathname);
  const counts = useWorkspaceBadges(user, isOperator(user));
  return (
    <UserProfileLinksProvider viewer={user}>
      <WorkspaceLayout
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
      </WorkspaceLayout>
    </UserProfileLinksProvider>
  );
}
