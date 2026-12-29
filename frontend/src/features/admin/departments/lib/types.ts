export interface DepartmentManager {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
}

export interface Department {
  id: number;
  name: string;
  description: string | null;
  managerId: number | null;
  createdAt: string;
  manager: DepartmentManager | null;
  memberCount: number;
}

export interface CreateDepartmentInput {
  name: string;
  description?: string;
  managerId?: number | null;
}

export type UpdateDepartmentInput = Partial<CreateDepartmentInput>;
