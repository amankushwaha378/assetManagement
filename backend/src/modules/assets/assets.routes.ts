import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import {
  createLocationSchema,
  updateLocationSchema,
  createCategorySchema,
  updateCategorySchema,
  createModelSchema,
  updateModelSchema,
  listModelsQuerySchema,
  createAssetSchema,
  updateAssetSchema,
  listAssetsQuerySchema,
} from "./assets.schema";
import { assetsService } from "./assets.service";
import { authMiddleware } from "@/common/middlewares/auth.middleware";
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { sendSuccess } from "@/common/utils/response.util";

export const assetsRoutes = new Hono();

// Global auth on all inventory routes
assetsRoutes.use("*", authMiddleware);

// ==========================================
// LOCATIONS
// ==========================================

// GET /api/v1/locations
assetsRoutes.get("/locations", async (c) => {
  const locations = await assetsService.listLocations();
  return sendSuccess(c, locations);
});

// GET /api/v1/locations/:id
assetsRoutes.get("/locations/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const location = await assetsService.getLocationById(id);
  return sendSuccess(c, location);
});

// POST /api/v1/locations (Admin & Asset Manager)
assetsRoutes.post(
  "/locations",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", createLocationSchema),
  async (c) => {
    const data = c.req.valid("json");
    const newLocation = await assetsService.createLocation(data);
    return sendSuccess(c, newLocation, "Location created successfully", 201);
  }
);

// PUT /api/v1/locations/:id (Admin & Asset Manager)
assetsRoutes.put(
  "/locations/:id",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", updateLocationSchema),
  async (c) => {
    const id = Number(c.req.param("id"));
    const data = c.req.valid("json");
    const updated = await assetsService.updateLocation(id, data);
    return sendSuccess(c, updated, "Location updated successfully");
  }
);

// ==========================================
// CATEGORIES
// ==========================================

// GET /api/v1/categories
assetsRoutes.get("/categories", async (c) => {
  const categories = await assetsService.listCategories();
  return sendSuccess(c, categories);
});

// GET /api/v1/categories/:id
assetsRoutes.get("/categories/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const category = await assetsService.getCategoryById(id);
  return sendSuccess(c, category);
});

// POST /api/v1/categories (Admin & Asset Manager)
assetsRoutes.post(
  "/categories",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", createCategorySchema),
  async (c) => {
    const data = c.req.valid("json");
    const newCategory = await assetsService.createCategory(data);
    return sendSuccess(c, newCategory, "Category created successfully", 201);
  }
);

// PUT /api/v1/categories/:id (Admin & Asset Manager)
assetsRoutes.put(
  "/categories/:id",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", updateCategorySchema),
  async (c) => {
    const id = Number(c.req.param("id"));
    const data = c.req.valid("json");
    const updated = await assetsService.updateCategory(id, data);
    return sendSuccess(c, updated, "Category updated successfully");
  }
);

// ==========================================
// ASSET MODELS
// ==========================================

// GET /api/v1/models
assetsRoutes.get(
  "/models",
  zValidator("query", listModelsQuerySchema),
  async (c) => {
    const query = c.req.valid("query");
    const models = await assetsService.listModels(query);
    return sendSuccess(c, models);
  }
);

// GET /api/v1/models/:id
assetsRoutes.get("/models/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const model = await assetsService.getModelById(id);
  return sendSuccess(c, model);
});

// POST /api/v1/models (Admin & Asset Manager)
assetsRoutes.post(
  "/models",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", createModelSchema),
  async (c) => {
    const data = c.req.valid("json");
    const newModel = await assetsService.createModel(data);
    return sendSuccess(c, newModel, "Asset model created successfully", 201);
  }
);

// PUT /api/v1/models/:id (Admin & Asset Manager)
assetsRoutes.put(
  "/models/:id",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", updateModelSchema),
  async (c) => {
    const id = Number(c.req.param("id"));
    const data = c.req.valid("json");
    const updated = await assetsService.updateModel(id, data);
    return sendSuccess(c, updated, "Asset model updated successfully");
  }
);

// ==========================================
// PHYSICAL ASSETS
// ==========================================

// GET /api/v1/assets (shares the asset scope used by the detail route)
assetsRoutes.get(
  "/assets",
  zValidator("query", listAssetsQuerySchema),
  async (c) => {
    const query = c.req.valid("query");
    const currentUser = c.get("user");

    const result = await assetsService.listAssets(query, currentUser);
    return sendSuccess(c, result.assets, undefined, 200, result.meta);
  }
);

// GET /api/v1/assets/:id
assetsRoutes.get("/assets/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const asset = await assetsService.getAssetById(id, c.get("user"));
  return sendSuccess(c, asset);
});

// POST /api/v1/assets (Admin & Asset Manager)
assetsRoutes.post(
  "/assets",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", createAssetSchema),
  async (c) => {
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const newAsset = await assetsService.createAsset(data, currentUser.id);
    return sendSuccess(c, newAsset, "Physical asset registered successfully", 201);
  }
);

// PUT /api/v1/assets/:id (Admin & Asset Manager)
assetsRoutes.put(
  "/assets/:id",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", updateAssetSchema),
  async (c) => {
    const id = Number(c.req.param("id"));
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const updated = await assetsService.updateAsset(id, data, currentUser.id);
    return sendSuccess(c, updated, "Asset details updated successfully");
  }
);
