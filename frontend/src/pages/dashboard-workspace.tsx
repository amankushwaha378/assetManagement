import { useQuery } from "@tanstack/react-query";
import { useOutletContext } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetQuickSearch } from "@/shared/asset-quick-search";
import { ErrorState } from "@/shared/feedback";
import { RegisterAsset } from "@/shared/register-asset";
import { useInspectAsset } from "@/shared/stitch-workspace";
import { WorkflowHeader } from "@/shared/workflow-ui";
import { errorMessage } from "@/services/api";
import { dashboardActivity, dashboardMetrics, dashboardWorkflow } from "@/services/dashboard";
import { canApproveRequests, type User } from "@/services/session";
import { ActivityPanel, InventoryStatus, KpiStrip, MaintenancePanel, WorkflowQueue } from "./dashboard-panels";

export function DashboardWorkspace() {
  const user = useOutletContext<User>();
  const inspect = useInspectAsset();
  const canApprove = canApproveRequests(user);
  const metrics = useQuery(dashboardMetrics);
  const workflow = useQuery(dashboardWorkflow(canApprove, user.id));
  const activity = useQuery(dashboardActivity);
  const data = metrics.data?.data;
  const pending = workflow.data;
  const failure = metrics.error ?? workflow.error ?? activity.error;
  return <div className="grid gap-5">
        <WorkflowHeader title="Lifecycle Overview"><AssetQuickSearch inspect={inspect} /><RegisterAsset /></WorkflowHeader>
        {failure && <ErrorState message={errorMessage(failure)} retry={() => { void metrics.refetch(); void workflow.refetch(); void activity.refetch(); }} />}
        {data ? <KpiStrip metrics={data} canApprove={canApprove} /> : metrics.isPending && <Skeleton className="h-52" aria-label="Loading overview metrics" />}
        <div className="grid gap-5 lg:grid-cols-12" aria-label="Operational Triage">
          <div className="flex min-w-0 flex-col gap-5 lg:col-span-7">
            {pending ? <WorkflowQueue groups={pending.groups} canApprove={canApprove} /> : workflow.isPending && <Skeleton className="h-52" aria-label="Loading workflow queue" />}
            {data && pending && <MaintenancePanel stats={data.maintenance} tasks={pending.tasks} inspect={inspect} />}
          </div>
          <div className="flex min-w-0 flex-col gap-5 lg:col-span-5">
            {data && <InventoryStatus assets={data.assets} />}
            {activity.data ? <ActivityPanel events={activity.data.data} inspect={inspect} /> : activity.isPending && <Skeleton className="h-44" aria-label="Loading asset activity" />}
          </div>
        </div>
  </div>;
}
