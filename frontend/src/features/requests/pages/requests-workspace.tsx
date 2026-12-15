import { Tabs } from "radix-ui";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { canApproveRequests, isOperator } from "@/features/auth/permissions";
import type { User } from "@/features/auth/session";
import { CreateAssetRequest } from "@/features/requests/components/create-asset-request";
import { WorkflowHeader } from "@/shared/workflow-ui";
import ApprovalsQueue from "./approvals";
import Requests from "./requests";

const tabStyle = "border-b-2 border-transparent px-3 py-2 text-sm font-semibold text-muted-foreground data-[state=active]:border-primary data-[state=active]:text-primary";

export default function RequestsWorkspace({ user }: { user: User }) {
  const [params, setParams] = useSearchParams();
  const [exportTarget, setExportTarget] = useState<HTMLDivElement | null>(null);
  const operator = isOperator(user);
  const approver = canApproveRequests(user);
  const tab = approver && (!operator || params.get("tab") === "approvals") ? "approvals" : "requests";

  return <div className="grid min-w-0 gap-5">
    <WorkflowHeader title="Asset Requests" description="Track asset requests from submission through review and fulfillment.">
      <div className="contents" ref={setExportTarget} />
      {operator && <CreateAssetRequest />}
    </WorkflowHeader>
    {operator && approver ? <Tabs.Root value={tab} activationMode="manual" className="grid min-w-0 gap-4"
      onValueChange={(value) => setParams(value === "approvals" ? { tab: value } : {})}>
      <Tabs.List aria-label="Request views" className="flex flex-wrap gap-2 border-b">
        <Tabs.Trigger value="requests" className={tabStyle}>All Requests</Tabs.Trigger>
        <Tabs.Trigger value="approvals" className={tabStyle}>Approvals Queue</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="requests" className="min-w-0"><Requests user={user} exportTarget={exportTarget} /></Tabs.Content>
      <Tabs.Content value="approvals" className="min-w-0"><ApprovalsQueue user={user} exportTarget={exportTarget} /></Tabs.Content>
    </Tabs.Root> : operator ? <Requests user={user} exportTarget={exportTarget} /> : <ApprovalsQueue user={user} exportTarget={exportTarget} />}
  </div>;
}
