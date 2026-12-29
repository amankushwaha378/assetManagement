export interface CategoryRecord {
  id: number;
  name: string;
  description: string | null;
  createdAt: string;
}

export interface Category extends CategoryRecord {
  modelCount: number;
  hasRequests?: boolean;
}

export interface CreateCategoryInput {
  name: string;
  description?: string;
}

export type UpdateCategoryInput = Partial<CreateCategoryInput>;
