import { Hono } from "hono";
import { zValidator } from "@/common/middlewares/validation.middleware";
import { idParamSchema } from "@/common/schemas/id-param.schema";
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
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { sendSuccess } from "@/common/utils/response.util";

export const locationsRoutes = new Hono();
export const categoriesRoutes = new Hono();
export const modelsRoutes = new Hono();
export const assetsRoutes = new Hono();

// ==========================================
// LOCATIONS
// ==========================================

// GET /api/v1/locations
locationsRoutes.get("/", async (c) => {
  const locations = await assetsService.listLocations();
  return sendSuccess(c, locations);
});

// GET /api/v1/locations/:id
locationsRoutes.get("/:id", zValidator("param", idParamSchema), async (c) => {
  const id = c.req.valid("param").id;
  const location = await assetsService.getLocationById(id);
  return sendSuccess(c, location);
});

// POST /api/v1/locations (Admin & Asset Manager)
locationsRoutes.post(
  "/",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", createLocationSchema),
  async (c) => {
    const data = c.req.valid("json");
    const newLocation = await assetsService.createLocation(data);
    return sendSuccess(c, newLocation, "Location created successfully", 201);
  }
);

// PUT /api/v1/locations/:id (Admin & Asset Manager)
locationsRoutes.put(
  "/:id",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("param", idParamSchema),
  zValidator("json", updateLocationSchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const data = c.req.valid("json");
    const updated = await assetsService.updateLocation(id, data);
    return sendSuccess(c, updated, "Location updated successfully");
  }
);

// ==========================================
// CATEGORIES
// ==========================================

// GET /api/v1/categories
categoriesRoutes.get("/", async (c) => {
  const categories = await assetsService.listCategories();
  return sendSuccess(c, categories);
});

// GET /api/v1/categories/:id
categoriesRoutes.get("/:id", zValidator("param", idParamSchema), async (c) => {
  const id = c.req.valid("param").id;
  const category = await assetsService.getCategoryById(id);
  return sendSuccess(c, category);
});

// POST /api/v1/categories (Admin & Asset Manager)
categoriesRoutes.post(
  "/",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", createCategorySchema),
  async (c) => {
    const data = c.req.valid("json");
    const newCategory = await assetsService.createCategory(data);
    return sendSuccess(c, newCategory, "Category created successfully", 201);
  }
);

// PUT /api/v1/categories/:id (Admin & Asset Manager)
categoriesRoutes.put(
  "/:id",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("param", idParamSchema),
  zValidator("json", updateCategorySchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const data = c.req.valid("json");
    const updated = await assetsService.updateCategory(id, data);
    return sendSuccess(c, updated, "Category updated successfully");
  }
);

// ==========================================
// ASSET MODELS
// ==========================================

// GET /api/v1/models
modelsRoutes.get(
  "/",
  zValidator("query", listModelsQuerySchema),
  async (c) => {
    const query = c.req.valid("query");
    const models = await assetsService.listModels(query);
    return sendSuccess(c, models);
  }
);

// GET /api/v1/models/:id
modelsRoutes.get("/:id", zValidator("param", idParamSchema), async (c) => {
  const id = c.req.valid("param").id;
  const model = await assetsService.getModelById(id);
  return sendSuccess(c, model);
});

// POST /api/v1/models (Admin & Asset Manager)
modelsRoutes.post(
  "/",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", createModelSchema),
  async (c) => {
    const data = c.req.valid("json");
    const newModel = await assetsService.createModel(data);
    return sendSuccess(c, newModel, "Asset model created successfully", 201);
  }
);

// PUT /api/v1/models/:id (Admin & Asset Manager)
modelsRoutes.put(
  "/:id",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("param", idParamSchema),
  zValidator("json", updateModelSchema),
  async (c) => {
    const id = c.req.valid("param").id;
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
  "/",
  zValidator("query", listAssetsQuerySchema),
  async (c) => {
    const query = c.req.valid("query");
    const currentUser = c.get("user");

    const result = await assetsService.listAssets(query, currentUser);
    return sendSuccess(c, result.assets, undefined, 200, result.meta);
  }
);

// GET /api/v1/assets/:id
assetsRoutes.get("/:id", zValidator("param", idParamSchema), async (c) => {
  const id = c.req.valid("param").id;
  const asset = await assetsService.getAssetById(id, c.get("user"));
  return sendSuccess(c, asset);
});

// POST /api/v1/assets (Admin & Asset Manager)
assetsRoutes.post(
  "/",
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
  "/:id",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("param", idParamSchema),
  zValidator("json", updateAssetSchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const updated = await assetsService.updateAsset(id, data, currentUser.id);
    return sendSuccess(c, updated, "Asset details updated successfully");
  }
);
