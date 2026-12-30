import { matchPath, Navigate, useLocation } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/hooks/useAuth";
import { ProtectedShell } from "@/layouts/workspace/components/ProtectedShell";
import { errorMessage } from "@/lib/api";
import { ErrorState } from "@/components/common/feedback";
import { AppRoutes } from "./app/router";

export function App() {
  const session = useSession();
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
    <AppRoutes
      user={session.data}
      protectedShell={<ProtectedShell user={session.data} />}
    />
  );
}
