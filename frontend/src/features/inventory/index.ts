import { lazy } from "react";

// Pages
export const InventoryPage = lazy(() => import("./pages/InventoryPage"));
export const AssetDetailsPage = lazy(() => import("./pages/AssetDetailsPage"));

// Components
export { RegisterAsset } from "./components/register-asset";

// Queries
export { assetDetailQuery } from "./hooks/useInventory";
