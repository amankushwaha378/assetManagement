import type { Person } from "@/shared/workflow-ui";

export const assetStatuses = ["AVAILABLE", "ASSIGNED", "UNDER_REPAIR", "RETIRED", "LOST"] as const;
export const assetConditions = ["NEW", "GOOD", "FAIR", "DAMAGED", "NON_FUNCTIONAL"] as const;

export interface AssetSummary {
  id: number;
  assetTag: string;
  displayName: string;
  serialNumber: string;
  status: string;
  condition: string;
  model: { id: number; manufacturer: string; modelName: string; categoryId: number; categoryName: string };
  location: string;
  department: string | null;
  warrantyExpiry: string | null;
  hasPendingTransfer: boolean;
  assignedTo?: { id: number; name: string; receiptConfirmed: boolean } | null;
}

export interface AssetDetail extends Omit<AssetSummary, "location" | "department" | "model" | "assignedTo" | "hasPendingTransfer"> {
  locationId: number;
  departmentId: number | null;
  model: { manufacturer: string; modelName: string; category: { name: string } };
  location: { name: string };
  department: { name: string } | null;
  purchaseDate: string | null;
  purchaseCost: number | null;
  warrantyExpiry: string | null;
  incidentReportBlock: string | null;
  activeCustody: {
    id: number;
    assignedAt: string;
    expectedReturnDate: string | null;
    assignmentReason: string | null;
    receiptConfirmed: boolean;
    receiptConfirmedAt: string | null;
    assignedTo: Person;
    assignedBy: Person;
  } | null;
}

export interface AssignmentSummary {
  id: number;
  assignedTo: Person;
  assignedAt: string;
  assignedBy: Person;
  assignmentReason: string | null;
  receiptConfirmedAt: string | null;
  returnedAt: string | null;
  receiptConfirmed: boolean;
}

export interface Activity {
  id: number;
  assetId: number;
  assetTag?: string;
  actorId: number | null;
  actorName: string;
  eventType: string;
  description?: string | null;
  oldValue?: string | null;
  newValue?: string | null;
  createdAt: string;
}
