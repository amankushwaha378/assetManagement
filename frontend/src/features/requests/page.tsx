import { ScrollableTabs } from "@/components/ui/scrollable-tabs";
import { Tabs } from "radix-ui";
import { useSearchParams } from "react-router-dom";
import { canApproveRequests, isOperator } from "@/shared/auth/lib/permissions";
import type { User } from "@/shared/auth/lib/auth.types";
import ApprovalsQueue from "./approvals-queue/page";
import AllRequests from "./all-requests/page";

const tabStyle =
  "border-b-2 border-transparent px-2 py-1.5 text-xs font-semibold text-muted-foreground data-[state=active]:border-primary data-[state=active]:text-primary lg:px-3 lg:py-2 lg:text-sm pointer-coarse:min-h-8 pointer-coarse:lg:min-h-11";

export default function RequestsPage({ user }: { user: User }) {
  const [params, setParams] = useSearchParams();
  const operator = isOperator(user);
  const approver = canApproveRequests(user);
  const tab =
    approver && (!operator || params.get("tab") === "approvals")
      ? "approvals"
      : "requests";

  return (
    <div className="grid min-w-0 gap-5">
      <h1 className="sr-only">Asset Requests</h1>
      <p className="sr-only">Track asset requests from submission through review and fulfillment.</p>
      {operator && approver ? (
        <Tabs.Root
          value={tab}
          activationMode="manual"
          className="grid min-w-0 gap-4"
          onValueChange={(value) =>
            setParams(value === "approvals" ? { tab: value } : {})
          }
        >
          <ScrollableTabs>
            <Tabs.List
              aria-label="Request views"
              className="scrollable-tab-bar gap-2 border-b"
            >
              <Tabs.Trigger value="requests" className={tabStyle}>
                All Requests
              </Tabs.Trigger>
              <Tabs.Trigger value="approvals" className={tabStyle}>
                Approvals Queue
              </Tabs.Trigger>
            </Tabs.List>
          </ScrollableTabs>
          <Tabs.Content value="requests" className="min-w-0">
            <AllRequests user={user} />
          </Tabs.Content>
          <Tabs.Content value="approvals" className="min-w-0">
            <ApprovalsQueue user={user} />
          </Tabs.Content>
        </Tabs.Root>
      ) : operator ? (
        <AllRequests user={user} />
      ) : (
        <ApprovalsQueue user={user} />
      )}
    </div>
  );
}
