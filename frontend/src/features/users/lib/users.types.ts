import type { Person } from "@/lib/record-format";
import type { Named } from "@/shared/workflow-ui";

export interface DirectoryUser extends Person {
  email: string;
  departmentId: number | null;
  departmentName: string | null;
  isActive: boolean;
  isSuperAdmin: boolean;
  roles: string[];
  createdAt: string;
}

export type AssetIdentity = {
  id: number;
  assetTag: string;
  model: { manufacturer: string; modelName: string };
};
type Custody = {
  id: number;
  asset: AssetIdentity;
  assignedAt: string;
  returnedAt: string | null;
};

export interface UserDetailsRecord extends Omit<
  DirectoryUser,
  "roles" | "departmentName"
> {
  department: (Named & { manager: Person | null }) | null;
  roles: Named[];
  activeAssets: {
    assignmentId: number;
    assetId: number;
    assetTag: string;
    modelName: string;
    manufacturer: string;
    categoryName: string;
    assignedAt: string;
    expectedReturnDate: string | null;
    receiptConfirmed: boolean;
    pendingReturn: {
      id: number;
      status: string;
      expectedReturnDate: string | null;
    } | null;
  }[];
  requests: {
    id: number;
    createdAt: string;
    category: { name: string };
    status: string;
  }[];
  licenses: {
    id: number;
    assignedAt: string;
    license: { name: string; vendor: string; expiryDate: string | null };
  }[];
  custodyHistory: Custody[];
  maintenance: {
    id: number;
    asset: AssetIdentity;
    maintenanceType: string;
    status: string;
  }[];
  managedDepartments: (Named & { memberCount: number; assetCount: number })[];
}

export interface DirectoryFilters {
  sort: string;
  search: string;
  departmentId: string;
  roleId: string;
  isActive: "" | "true" | "false";
}

export interface UserProfileInput {
  firstName: string;
  lastName: string;
  email: string;
  departmentId?: number | null;
}

export interface CreateUserInput extends UserProfileInput {
  password: string;
  roleIds: number[];
}

export type UpdateUserInput = UserProfileInput | { isActive: boolean };
