export interface ModelRecord {
  id: number;
  categoryId: number;
  manufacturer: string;
  modelName: string;
  description: string | null;
  createdAt: string;
}

export interface Model extends ModelRecord {
  category: { id: number; name: string };
  assetCount: number;
  hasRequests?: boolean;
}

export interface CreateModelInput {
  categoryId: number;
  manufacturer: string;
  modelName: string;
  description?: string;
}

export type UpdateModelInput = Partial<CreateModelInput>;
