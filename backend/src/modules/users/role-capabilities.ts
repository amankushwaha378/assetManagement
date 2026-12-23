import type { DataScope } from "@/common/types";
import { maintenanceExecutionScope } from "@/modules/maintenance/maintenance.service";

interface RoleCapability {
  name: string;
  description: string;
  scope: DataScope;
}

export function roleCapabilities(role: string): RoleCapability[] {
  const admin = role === "ADMIN";
  const operator = admin || role === "ASSET_MANAGER";
  const manager = role === "MANAGER";
  const technician = role === "TECHNICIAN";
  const workflowScope = operator ? "ALL" : manager ? "TEAM" : "OWN";

  const capabilities: RoleCapability[] = [
    {
      name: "Manage personal profile",
      description: "View and update your profile and change your password.",
      scope: "OWN",
    },
    {
      name: "Manage notifications",
      description: "Read and mark your notifications.",
      scope: "OWN",
    },
    {
      name: "Browse the asset catalog",
      description: "View categories and models for equipment requests.",
      scope: "ALL",
    },
    {
      name: "Submit asset requests",
      description: "Submit a request for an asset.",
      scope: "OWN",
    },
    {
      name: "Cancel asset requests",
      description: "Cancel pending requests.",
      scope: admin ? "ALL" : "OWN",
    },
    {
      name: "View asset requests",
      description: "See requests and track their status.",
      scope: workflowScope,
    },
    {
      name: "View asset assignments",
      description: "See current custody and assignment history.",
      scope: workflowScope,
    },
    {
      name: "Confirm asset receipt",
      description:
        "Confirm receipt of an eligible assignment without a signing requirement.",
      scope: admin ? "ALL" : "OWN",
    },
    {
      name: "Sign asset receipt",
      description: "Sign a receipt for an asset assigned to you.",
      scope: "OWN",
    },
    {
      name: "Initiate asset returns",
      description: "Start a return for an eligible assignment.",
      scope: operator ? "ALL" : "OWN",
    },
    {
      name: "View asset returns",
      description: "Track return and inspection records.",
      scope: workflowScope,
    },
    {
      name: "Report asset damage or loss",
      description: "File an incident report for an eligible asset.",
      scope: operator ? "ALL" : "OWN",
    },
    {
      name: "View damage and loss reports",
      description: "Track reported incidents and their outcomes.",
      scope: workflowScope,
    },
    {
      name: "View physical assets",
      description: operator
        ? "View the full asset inventory."
        : manager
          ? "View assets in your custody and in the departments you manage."
          : technician
            ? "View assets in your custody or linked to your maintenance tasks."
            : "View assets in your custody.",
      scope: operator
        ? "ALL"
        : manager
          ? "TEAM"
          : technician
            ? "ASSIGNED"
            : "OWN",
    },
    {
      name: "View software license catalog",
      description: "View software licenses with masked keys.",
      scope: "ALL",
    },
    {
      name: "View assigned software licenses",
      description: "See your software license allocations.",
      scope: "OWN",
    },
  ];

  if (manager || admin) {
    capabilities.unshift({
      name: "Approve or reject asset requests",
      description: admin
        ? "Review other users' pending requests and record a decision."
        : "Review pending employee requests from departments you manage. Requests from managers, asset managers, and admins go to an admin.",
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
      {
        name: "Manage inventory and asset catalog",
        description:
          "Register and update assets, categories, and models. Delete unused categories and models.",
        scope: "ALL",
      },
      {
        name: "Assign assets",
        description: "Make direct asset assignments.",
        scope: "ALL",
      },
      {
        name: "Fulfill approved asset requests",
        description:
          "Assign eligible inventory to the requester and mark the request fulfilled.",
        scope: "ALL",
      },
      {
        name: "Receive and inspect returns",
        description:
          "Receive equipment, record its condition, and complete or cancel returns.",
        scope: "ALL",
      },
      {
        name: "Review damage and loss",
        description:
          "Review incident reports and route eligible assets to repair.",
        scope: "ALL",
      },
      {
        name: "Schedule maintenance",
        description: "Create tasks and assign technicians.",
        scope: "ALL",
      },
      {
        name: "Transfer inventory",
        description: "Move unassigned assets between departments.",
        scope: "ALL",
      },
      {
        name: "Manage software licenses",
        description: "Manage licenses and seats, and reveal license keys.",
        scope: "ALL",
      },
      {
        name: "View operational reports and audit logs",
        description: "Review lifecycle metrics, reports, and asset history.",
        scope: "ALL",
      },
      {
        name: "Create user accounts",
        description: admin
          ? "Create accounts and assign initial roles."
          : "Create accounts with non-admin roles.",
        scope: "ALL",
      },
    );
  }

  if (admin) {
    capabilities.unshift(
      {
        name: "Approve own asset requests",
        description: "Approve your own pending asset requests.",
        scope: "OWN",
      },
      {
        name: "Manage users and role assignments",
        description: "Update accounts, assign roles, and reset passwords.",
        scope: "ALL",
      },
      {
        name: "Manage departments",
        description: "Create and update departments and their managers.",
        scope: "ALL",
      },
      {
        name: "View role permissions",
        description: "Inspect role access and assigned accounts.",
        scope: "ALL",
      },
      {
        name: "Manage assignment receipt policy",
        description: "View and publish the policy used for asset receipts.",
        scope: "ALL",
      },
    );
  }

  if (operator || technician) {
    capabilities.unshift({
      name: "View maintenance tasks",
      description: "See repair and maintenance task details.",
      scope: operator ? "ALL" : "ASSIGNED",
    });
    const scope = maintenanceExecutionScope([role]);
    if (scope) {
      capabilities.unshift({
        name: "Execute maintenance tasks",
        description:
          "Start repairs, update progress, and record completion and costs.",
        scope,
      });
    }
  } else {
    capabilities.push({
      name: "View maintenance tasks",
      description: "See maintenance tasks for the assets in your custody.",
      scope: "OWN",
    });
  }

  return capabilities;
}
