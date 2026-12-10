import { relations } from "drizzle-orm";
import { departments, users, roles, userRoles, permissions, rolePermissions } from "./org";
import { locations, assetCategories, assetModels, assets } from "./assets";
import { assetRequests, approvals } from "./requests";
import { assetAssignments, assetReturns } from "./assignments";
import { damageReports, maintenanceTasks } from "./maintenance";
import { assetTransfers } from "./transfers";
import { softwareLicenses, softwareAssignments } from "./licenses";
import { assetHistory } from "./audit";
import { notifications } from "./notifications";

export const departmentsRelations = relations(departments, ({ one, many }) => ({
  manager: one(users, {
    fields: [departments.managerId],
    references: [users.id],
    relationName: "departmentManager",
  }),
  members: many(users, { relationName: "departmentMembers" }),
  assets: many(assets),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  department: one(departments, {
    fields: [users.departmentId],
    references: [departments.id],
    relationName: "departmentMembers",
  }),
  userRoles: many(userRoles),
  createdAssets: many(assets),
  requests: many(assetRequests),
  assignmentsReceived: many(assetAssignments, { relationName: "assignedToUser" }),
  assignmentsGiven: many(assetAssignments, { relationName: "assignedByUser" }),
  returnsInitiated: many(assetReturns, { relationName: "returnInitiator" }),
  damageReports: many(damageReports, { relationName: "damageReporter" }),
  maintenanceTasks: many(maintenanceTasks, { relationName: "technicianTasks" }),
  notifications: many(notifications),
}));

export const rolesRelations = relations(roles, ({ many }) => ({
  userRoles: many(userRoles),
  rolePermissions: many(rolePermissions),
}));

export const userRolesRelations = relations(userRoles, ({ one }) => ({
  user: one(users, {
    fields: [userRoles.userId],
    references: [users.id],
  }),
  role: one(roles, {
    fields: [userRoles.roleId],
    references: [roles.id],
  }),
}));

export const permissionsRelations = relations(permissions, ({ many }) => ({
  rolePermissions: many(rolePermissions),
}));

export const rolePermissionsRelations = relations(rolePermissions, ({ one }) => ({
  role: one(roles, {
    fields: [rolePermissions.roleId],
    references: [roles.id],
  }),
  permission: one(permissions, {
    fields: [rolePermissions.permissionId],
    references: [permissions.id],
  }),
}));

export const assetCategoriesRelations = relations(assetCategories, ({ one, many }) => ({
  parent: one(assetCategories, {
    fields: [assetCategories.parentId],
    references: [assetCategories.id],
    relationName: "categoryHierarchy",
  }),
  children: many(assetCategories, { relationName: "categoryHierarchy" }),
  models: many(assetModels),
}));

export const assetModelsRelations = relations(assetModels, ({ one, many }) => ({
  category: one(assetCategories, {
    fields: [assetModels.categoryId],
    references: [assetCategories.id],
  }),
  assets: many(assets),
  requests: many(assetRequests),
}));

export const locationsRelations = relations(locations, ({ many }) => ({
  assets: many(assets),
}));

export const assetsRelations = relations(assets, ({ one, many }) => ({
  model: one(assetModels, {
    fields: [assets.modelId],
    references: [assetModels.id],
  }),
  location: one(locations, {
    fields: [assets.locationId],
    references: [locations.id],
  }),
  department: one(departments, {
    fields: [assets.departmentId],
    references: [departments.id],
  }),
  createdBy: one(users, {
    fields: [assets.createdBy],
    references: [users.id],
  }),
  assignments: many(assetAssignments),
  damageReports: many(damageReports),
  maintenanceTasks: many(maintenanceTasks),
  transfers: many(assetTransfers),
  history: many(assetHistory),
}));

export const assetRequestsRelations = relations(assetRequests, ({ one, many }) => ({
  requester: one(users, {
    fields: [assetRequests.requestedBy],
    references: [users.id],
  }),
  category: one(assetCategories, {
    fields: [assetRequests.categoryId],
    references: [assetCategories.id],
  }),
  model: one(assetModels, {
    fields: [assetRequests.modelId],
    references: [assetModels.id],
  }),
  approvals: many(approvals),
  assignments: many(assetAssignments),
}));

export const approvalsRelations = relations(approvals, ({ one }) => ({
  request: one(assetRequests, {
    fields: [approvals.requestId],
    references: [assetRequests.id],
  }),
  approver: one(users, {
    fields: [approvals.approverId],
    references: [users.id],
  }),
}));

export const assetAssignmentsRelations = relations(assetAssignments, ({ one, many }) => ({
  asset: one(assets, {
    fields: [assetAssignments.assetId],
    references: [assets.id],
  }),
  request: one(assetRequests, {
    fields: [assetAssignments.requestId],
    references: [assetRequests.id],
  }),
  assignedTo: one(users, {
    fields: [assetAssignments.assignedTo],
    references: [users.id],
    relationName: "assignedToUser",
  }),
  assignedBy: one(users, {
    fields: [assetAssignments.assignedBy],
    references: [users.id],
    relationName: "assignedByUser",
  }),
  returns: many(assetReturns),
}));

export const assetReturnsRelations = relations(assetReturns, ({ one }) => ({
  assignment: one(assetAssignments, {
    fields: [assetReturns.assignmentId],
    references: [assetAssignments.id],
  }),
  initiatedBy: one(users, {
    fields: [assetReturns.initiatedBy],
    references: [users.id],
    relationName: "returnInitiator",
  }),
  receivedBy: one(users, {
    fields: [assetReturns.receivedBy],
    references: [users.id],
  }),
  inspectedBy: one(users, {
    fields: [assetReturns.inspectedBy],
    references: [users.id],
  }),
}));

export const damageReportsRelations = relations(damageReports, ({ one, many }) => ({
  asset: one(assets, {
    fields: [damageReports.assetId],
    references: [assets.id],
  }),
  reportedBy: one(users, {
    fields: [damageReports.reportedBy],
    references: [users.id],
    relationName: "damageReporter",
  }),
  reviewedBy: one(users, {
    fields: [damageReports.reviewedBy],
    references: [users.id],
  }),
  maintenanceTasks: many(maintenanceTasks),
}));

export const maintenanceTasksRelations = relations(maintenanceTasks, ({ one }) => ({
  asset: one(assets, {
    fields: [maintenanceTasks.assetId],
    references: [assets.id],
  }),
  damageReport: one(damageReports, {
    fields: [maintenanceTasks.damageReportId],
    references: [damageReports.id],
  }),
  technician: one(users, {
    fields: [maintenanceTasks.technicianId],
    references: [users.id],
    relationName: "technicianTasks",
  }),
  assignedBy: one(users, {
    fields: [maintenanceTasks.assignedBy],
    references: [users.id],
  }),
}));

export const assetTransfersRelations = relations(assetTransfers, ({ one }) => ({
  asset: one(assets, {
    fields: [assetTransfers.assetId],
    references: [assets.id],
  }),
  fromDepartment: one(departments, {
    fields: [assetTransfers.fromDepartmentId],
    references: [departments.id],
  }),
  toDepartment: one(departments, {
    fields: [assetTransfers.toDepartmentId],
    references: [departments.id],
  }),
  fromLocation: one(locations, {
    fields: [assetTransfers.fromLocationId],
    references: [locations.id],
  }),
  toLocation: one(locations, {
    fields: [assetTransfers.toLocationId],
    references: [locations.id],
  }),
  initiatedBy: one(users, {
    fields: [assetTransfers.initiatedBy],
    references: [users.id],
  }),
  receivedBy: one(users, {
    fields: [assetTransfers.receivedBy],
    references: [users.id],
  }),
}));

export const softwareLicensesRelations = relations(softwareLicenses, ({ many }) => ({
  assignments: many(softwareAssignments),
}));

export const softwareAssignmentsRelations = relations(softwareAssignments, ({ one }) => ({
  license: one(softwareLicenses, {
    fields: [softwareAssignments.softwareLicenseId],
    references: [softwareLicenses.id],
  }),
  assignedTo: one(users, {
    fields: [softwareAssignments.assignedTo],
    references: [users.id],
  }),
  assignedBy: one(users, {
    fields: [softwareAssignments.assignedBy],
    references: [users.id],
  }),
}));

export const assetHistoryRelations = relations(assetHistory, ({ one }) => ({
  asset: one(assets, {
    fields: [assetHistory.assetId],
    references: [assets.id],
  }),
  actor: one(users, {
    fields: [assetHistory.actorId],
    references: [users.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
}));
