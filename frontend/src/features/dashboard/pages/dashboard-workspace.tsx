import { useQuery } from "@tanstack/react-query";
import { ClipboardClock } from "lucide-react";
import { Link, useOutletContext } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/common/feedback";
import { AssignAsset } from "@/features/assignments/components/assignment-form";
import { canApproveRequests } from "@/features/auth/permissions";
import type { User } from "@/features/auth/session";
import { RegisterAsset } from "@/features/inventory/components/register-asset";
import { approvalsQueuePath } from "@/features/requests/requests";
import { useInspectAsset } from "@/layouts/stitch-workspace";
import { errorMessage } from "@/lib/api";
import { AssetQuickSearch } from "@/shared/asset-quick-search";
import {
  dashboardActivity,
  dashboardApprovals,
  dashboardMetrics,
  dashboardQueues,
} from "../api/dashboard";
import {
  ActionPanel,
  ActivityPanel,
  KpiStrip,
} from "../components/dashboard-panels";

const dashboardDate = new Intl.DateTimeFormat("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Asia/Kolkata",
});
const count = new Intl.NumberFormat();

export function DashboardWorkspace() {
  const user = useOutletContext<User>();
  const inspect = useInspectAsset();
  const canApprove = canApproveRequests(user);
  const metrics = useQuery(dashboardMetrics);
  const queues = useQuery(dashboardQueues);
  const approvals = useQuery(dashboardApprovals(user.id, canApprove));
  const activity = useQuery(dashboardActivity);
  const data = metrics.data?.data;
  const queue = queues.data?.data;
  const approvalCount = canApprove ? (approvals.data ?? 0) : 0;
  const failure =
    metrics.error ??
    queues.error ??
    (canApprove ? approvals.error : null) ??
    activity.error;

  return (
    <div className="@container/dashboard mx-auto grid w-full min-w-0 max-w-[90rem] content-start gap-5 py-2 sm:gap-6 sm:py-4">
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
          <AssetQuickSearch
            inspect={inspect}
            className="w-full @min-[30rem]/dashboard:w-48"
          />
          <AssignAsset user={user} />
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
                {count.format(approvalCount)}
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
        <KpiStrip metrics={data} />
      ) : (
        metrics.isPending && (
          <Skeleton className="h-32" aria-label="Loading key metrics" />
        )
      )}

      <div className="grid min-w-0 items-start gap-5 sm:gap-6 @min-[50rem]/dashboard:grid-cols-12">
        <div className="min-w-0 @min-[50rem]/dashboard:col-span-7">
          {data && queue ? (
            <ActionPanel metrics={data} queue={queue} />
          ) : (
            (metrics.isPending || queues.isPending) && (
              <Skeleton className="h-80" aria-label="Loading action items" />
            )
          )}
        </div>
        <div className="min-w-0 @min-[50rem]/dashboard:col-span-5">
          {activity.data ? (
            <ActivityPanel events={activity.data.data} />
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
