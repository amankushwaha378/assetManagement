import { TriangleAlert, Wrench } from "lucide-react";
import { Tabs } from "radix-ui";
import { useSearchParams } from "react-router-dom";
import { isOperator } from "@/shared/auth/lib/permissions";
import type { User } from "@/shared/auth/lib/auth.types";
import { useIncidentReports, useMaintenanceStaff, useMaintenanceTasks } from "@/hooks/useMaintenance";
import { WorkflowHeader, WorkflowTabsList } from "@/shared/workflow-ui";
import DamageLoss from "./damage-loss/page";
import MaintenanceTasks from "./tasks/page";

export default function MaintenancePage({ user }: { user: User }) {
  const operator = isOperator(user);
  const [params, setParams] = useSearchParams();
  const tab = operator && params.get("tab") === "damage" ? "damage" : "tasks";
  const tasksQuery = useMaintenanceTasks();
  const reportsQuery = useIncidentReports(operator);
  const staffQuery = useMaintenanceStaff(operator);
  const tasks = tasksQuery.data ?? [];
  const reports = reportsQuery.data ?? [];
  const staff = (staffQuery.data ?? []).filter((person) =>
    person.roles.includes("TECHNICIAN"),
  );
  return (
    <div className="grid min-w-0 gap-5">
      <WorkflowHeader
        compact
        title="Maintenance"
        description="Execute preventive and corrective maintenance tasks and review reported asset damage or loss."
      />
      <Tabs.Root
        value={tab}
        onValueChange={(value) =>
          setParams((current) => {
            const next = new URLSearchParams(current);
            if (value === "damage") next.set("tab", value);
            else next.delete("tab");
            next.delete("task");
            return next;
          })
        }
        className="grid min-w-0 gap-4"
      >
        <WorkflowTabsList
          compact
          label="Maintenance views"
          items={[
            {
              value: "tasks",
              label: "Maintenance Tasks",
              count: tasks.length,
              icon: Wrench,
            },
            ...(operator
              ? [
                  {
                    value: "damage",
                    label: "Damage & Loss Queue",
                    count: reports.length,
                    icon: TriangleAlert,
                  },
                ]
              : []),
          ]}
        />
        <MaintenanceTasks
          tasks={tasks}
          reports={reports}
          staff={staff}
          operator={operator}
          loading={tasksQuery.isPending}
          error={tasksQuery.error}
          ready={tasksQuery.isSuccess}
          retry={() => void tasksQuery.refetch()}
        />
        {operator && (
          <DamageLoss
            active={tab === "damage"}
            userId={user.id}
            reports={reports}
            staff={staff}
            tasks={tasks}
            ready={reportsQuery.isSuccess}
            loading={reportsQuery.isPending}
            error={reportsQuery.error}
            retry={() => void reportsQuery.refetch()}
          />
        )}
      </Tabs.Root>
    </div>
  );
}
