import { ClipboardClock } from "lucide-react";
import { Link, useOutletContext } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/common/feedback";
import { AssignmentFormDialog } from "@/features/assignments/components/form-dialog";
import { canApproveRequests } from "@/shared/auth/lib/permissions";
import type { User } from "@/shared/auth/lib/auth.types";
import { RegisterAsset } from "@/features/inventory/components/register-asset/dialog";
import { approvalsQueuePath } from "@/features/requests/lib/requests.format";
import { useInspectAsset } from "@/hooks/useAssetInspection";
import {
  useDashboardActivity,
  useDashboardApprovals,
  useDashboardMetrics,
  useDashboardQueues,
} from "@/hooks/useDashboard";
import { errorMessage } from "@/lib/api";
import { ActionItems } from "./components/action-items";
import { AssetSearch } from "./components/asset-search";
import { MetricCards } from "./components/metrics";
import { RecentActivity } from "./components/recent-activity";
import { number } from "./lib/dashboard-format";

const dashboardDate = new Intl.DateTimeFormat("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Asia/Kolkata",
});

export default function DashboardPage() {
  const user = useOutletContext<User>();
  const inspect = useInspectAsset();
  const canApprove = canApproveRequests(user);
  const metrics = useDashboardMetrics();
  const queues = useDashboardQueues();
  const approvals = useDashboardApprovals(user.id, canApprove);
  const activity = useDashboardActivity();
  const data = metrics.data?.data;
  const queue = queues.data?.data;
  const approvalCount = canApprove ? (approvals.data ?? 0) : 0;
  const failure =
    metrics.error ??
    queues.error ??
    (canApprove ? approvals.error : null) ??
    activity.error;

  return (
    <div className="@container/dashboard grid min-w-0 content-start gap-5 sm:gap-6">
      <section className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="font-heading text-2xl leading-tight font-semibold tracking-tight wrap-anywhere">
            Welcome, {user.firstName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {dashboardDate.format(new Date())}
          </p>
        </div>
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 @min-[30rem]/dashboard:w-auto">
          <AssetSearch
            inspect={inspect}
            className="w-full @min-[30rem]/dashboard:w-48"
          />
          <AssignmentFormDialog user={user} />
          <RegisterAsset secondary />
        </div>
      </section>

      {failure && (
        <ErrorState
          message={errorMessage(failure)}
          retry={() => {
            if (metrics.isError) void metrics.refetch();
            if (queues.isError) void queues.refetch();
            if (canApprove && approvals.isError) void approvals.refetch();
            if (activity.isError) void activity.refetch();
          }}
        />
      )}

      {approvalCount > 0 && (
        <aside
          aria-label="Pending approvals"
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--dash-warning-border)] bg-[var(--warning-surface)] px-4 py-2.5 text-sm"
        >
          <div className="flex items-center gap-2.5">
            <ClipboardClock
              className="size-[18px] shrink-0 text-[var(--warning-text)]"
              aria-hidden="true"
            />
            <p>
              <strong className="font-semibold tabular-nums">
                {number.format(approvalCount)}
              </strong>{" "}
              {approvalCount === 1
                ? "approval waiting for you"
                : "approvals waiting for you"}
            </p>
          </div>
          <Link
            to={approvalsQueuePath}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            Review
          </Link>
        </aside>
      )}

      {data ? (
        <MetricCards metrics={data} />
      ) : (
        metrics.isPending && (
          <Skeleton className="h-32" aria-label="Loading key metrics" />
        )
      )}

      <div className="grid min-w-0 items-start gap-5 sm:gap-6 @min-[50rem]/dashboard:grid-cols-12">
        <div className="min-w-0 @min-[50rem]/dashboard:col-span-7">
          {data && queue ? (
            <ActionItems metrics={data} queue={queue} />
          ) : (
            (metrics.isPending || queues.isPending) && (
              <Skeleton className="h-80" aria-label="Loading action items" />
            )
          )}
        </div>
        <div className="min-w-0 @min-[50rem]/dashboard:col-span-5">
          {activity.data ? (
            <RecentActivity events={activity.data.data} />
          ) : (
            activity.isPending && (
              <Skeleton className="h-80" aria-label="Loading recent activity" />
            )
          )}
        </div>
      </div>
    </div>
  );
}
