import type { DataScope } from "@/common/types";

interface RoleCapability {
  name: string;
  description: string;
  scope: DataScope;
}

// These entries describe the role and scope checks in the API. Stored
// permission grants are handled separately where the API enforces them.
export function roleCapabilities(role: string, taskExecutionScope?: DataScope): RoleCapability[] {
  const admin = role === "ADMIN";
  const operator = admin || role === "ASSET_MANAGER";
  const manager = role === "MANAGER";
  const technician = role === "TECHNICIAN";
  const workflowScope = operator ? "ALL" : manager ? "TEAM" : "OWN";

  const capabilities: RoleCapability[] = [
    { name: "Submit asset requests", description: "Submit a request for an asset.", scope: "OWN" },
    { name: "Cancel asset requests", description: "Cancel pending requests.", scope: admin ? "ALL" : "OWN" },
    { name: "View asset requests", description: "See requests and track their status.", scope: workflowScope },
    { name: "View asset assignments", description: "See current custody and assignment history.", scope: workflowScope },
    { name: "Confirm asset receipt", description: "Confirm receipt of an eligible asset assignment.", scope: admin ? "ALL" : "OWN" },
    { name: "Initiate asset returns", description: "Start a return for an eligible assignment.", scope: operator ? "ALL" : "OWN" },
    { name: "View asset returns", description: "Track return and inspection records.", scope: workflowScope },
    { name: "Report asset damage or loss", description: "File an incident report for an eligible asset.", scope: operator ? "ALL" : "OWN" },
    { name: "View damage and loss reports", description: "Track reported incidents and their outcomes.", scope: workflowScope },
  ];

  if (manager || admin) {
    capabilities.unshift({
      name: "Approve or reject asset requests",
      description: "Review other users’ requests and record a decision.",
      scope: admin ? "ALL" : "TEAM",
    });
  }

  if (operator || manager) {
    capabilities.push({
      name: "View user profiles",
      description: "Open profiles in the user directory.",
      scope: operator ? "ALL" : "TEAM",
    });
  }

  if (operator) {
    capabilities.unshift(
      { name: "Manage inventory and asset catalog", description: "Register and update assets, locations, categories, and models.", scope: "ALL" },
      { name: "Assign assets", description: "Fulfill approved requests and make direct assignments.", scope: "ALL" },
      { name: "Receive and inspect returns", description: "Receive equipment, record its condition, and complete returns.", scope: "ALL" },
      { name: "Review damage and loss", description: "Review incident reports and route eligible assets to repair.", scope: "ALL" },
      { name: "Schedule maintenance", description: "Create tasks and assign technicians.", scope: "ALL" },
      { name: "Transfer inventory", description: "Move unassigned assets between locations and departments.", scope: "ALL" },
      { name: "Manage software licenses", description: "Manage licenses and seats, and reveal license keys.", scope: "ALL" },
      { name: "View operational reports and audit logs", description: "Review lifecycle metrics, reports, and asset history.", scope: "ALL" },
      { name: "Create user accounts", description: "Add accounts to the directory.", scope: "ALL" },
    );
  }

  if (admin) {
    capabilities.unshift(
      { name: "Manage users and role assignments", description: "Update accounts, assign roles, and reset passwords.", scope: "ALL" },
      { name: "Manage departments", description: "Create and update departments and their managers.", scope: "ALL" },
      { name: "View role permissions", description: "Inspect role access and assigned accounts.", scope: "ALL" },
    );
  }

  if (operator || technician) {
    capabilities.unshift({
      name: "View maintenance tasks",
      description: "See repair and maintenance task details.",
      scope: operator ? "ALL" : "ASSIGNED",
    });
    const scope = admin ? "ALL" : taskExecutionScope;
    if (scope === "ALL" || scope === "ASSIGNED") {
      capabilities.unshift({
        name: "Execute maintenance tasks",
        description: "Start repairs, update progress, and record completion and costs.",
        scope: technician ? "ASSIGNED" : scope,
      });
    }
  }

  return capabilities;
}
