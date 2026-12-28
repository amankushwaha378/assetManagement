export type InventoryFacets = {
  categoryId: string;
  condition: string;
  departmentId: string;
  warranty: string;
};

export interface InventoryFilters {
  search: string;
  status: string;
  condition: string;
  categoryId: string;
  departmentId: string;
  warranty: string;
  sort: string;
}

export type InventoryModel = { id: number; manufacturer: string; modelName: string };

export interface RegisterAssetInput {
  assetTag: string;
  serialNumber: string;
  modelId: number;
  condition: string;
  status: string;
  departmentId?: number;
  purchaseDate?: string;
  warrantyExpiry?: string;
  purchaseCost?: number;
}
