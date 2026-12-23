import { db } from "@/db";
import { assetHistory, assets, assetModels, users } from "@/db/schema";
import { eq, and, asc, desc, count, gte, lte, isNull, sql } from "drizzle-orm";
import { AppError } from "@/common/types";
import type { ListAssetAuditQuery, ListAuditEventsQuery } from "./audit.schema";

export class AuditService {
  // ==========================================
  // GET HISTORICAL TIMELINE FOR SPECIFIC ASSET
  // ==========================================
  async getAssetTimeline(assetId: number, query: ListAssetAuditQuery) {
    const asset = await db.query.assets.findFirst({
      where: eq(assets.id, assetId),
      with: {
        model: true,
      },
    });

    if (!asset) {
      throw new AppError("Asset not found", 404);
    }

    const page = query.page;
    const limit = query.limit;
    const offset = (page - 1) * limit;

    const whereClause = eq(assetHistory.assetId, assetId);

    const rows = await db
      .select({
        id: assetHistory.id,
        assetId: assetHistory.assetId,
        actorId: assetHistory.actorId,
        actorFirstName: users.firstName,
        actorLastName: users.lastName,
        actorEmail: users.email,
        eventType: assetHistory.eventType,
        description: assetHistory.description,
        oldValue: assetHistory.oldValue,
        newValue: assetHistory.newValue,
        createdAt: assetHistory.createdAt,
      })
      .from(assetHistory)
      .leftJoin(users, eq(assetHistory.actorId, users.id))
      .where(whereClause)
      .orderBy(desc(assetHistory.createdAt), desc(assetHistory.id))
      .limit(limit)
      .offset(offset);

    const [totalRes] = await db
      .select({ count: count() })
      .from(assetHistory)
      .where(whereClause);

    const total = Number(totalRes?.count || 0);
    const totalPages = Math.ceil(total / limit) || 1;

    const formattedEvents = rows.map((r) => ({
      id: r.id,
      assetId: r.assetId,
      actorId: r.actorId,
      actorName:
        r.actorFirstName && r.actorLastName
          ? `${r.actorFirstName} ${r.actorLastName}`
          : "System",
      actorEmail: r.actorEmail,
      eventType: r.eventType,
      description: r.description,
      oldValue: r.oldValue,
      newValue: r.newValue,
      createdAt: r.createdAt.toISOString(),
    }));

    return {
      asset: {
        id: asset.id,
        assetTag: asset.assetTag,
        serialNumber: asset.serialNumber,
        status: asset.status,
        condition: asset.condition,
        modelName: `${asset.model.manufacturer} ${asset.model.modelName}`,
      },
      events: formattedEvents,
      meta: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  // ==========================================
  // LIST GLOBAL AUDIT EVENTS WITH FILTERS
  // ==========================================
  async listActors() {
    const actors = await db
      .selectDistinct({
        id: assetHistory.actorId,
        firstName: users.firstName,
        lastName: users.lastName,
      })
      .from(assetHistory)
      .leftJoin(users, eq(assetHistory.actorId, users.id))
      .orderBy(
        asc(users.firstName),
        asc(users.lastName),
        asc(assetHistory.actorId),
      );
    return actors.map(({ id, firstName, lastName }) => ({
      id,
      name: id === null ? "System" : `${firstName} ${lastName}`,
    }));
  }

  async listAuditEvents(query: ListAuditEventsQuery) {
    const page = query.page;
    const limit = query.limit;
    const offset = (page - 1) * limit;

    const conditions = [];

    if (query.assetId) {
      conditions.push(eq(assetHistory.assetId, query.assetId));
    }

    if (query.actorId === "system") {
      conditions.push(isNull(assetHistory.actorId));
    } else if (query.actorId) {
      conditions.push(eq(assetHistory.actorId, query.actorId));
    }

    if (query.eventType) {
      conditions.push(eq(assetHistory.eventType, query.eventType));
    }
    if (query.search) {
      conditions.push(sql`strpos(lower(concat_ws(' ', 'EVT-' || ${assetHistory.id}, ${assets.assetTag}, ${assetModels.manufacturer},
        ${assetModels.modelName}, ${assetHistory.description}, coalesce(${users.firstName}, 'System'), ${users.lastName})), lower(${query.search})) > 0`);
    }

    if (query.startDate) {
      const parsedStart = new Date(query.startDate);
      if (!isNaN(parsedStart.getTime())) {
        conditions.push(gte(assetHistory.createdAt, parsedStart));
      }
    }

    if (query.endDate) {
      const parsedEnd = new Date(query.endDate);
      if (!isNaN(parsedEnd.getTime())) {
        conditions.push(lte(assetHistory.createdAt, parsedEnd));
      }
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const rows = await db
      .select({
        id: assetHistory.id,
        assetId: assetHistory.assetId,
        assetTag: assets.assetTag,
        manufacturer: assetModels.manufacturer,
        modelName: assetModels.modelName,
        actorId: assetHistory.actorId,
        actorFirstName: users.firstName,
        actorLastName: users.lastName,
        actorEmail: users.email,
        eventType: assetHistory.eventType,
        description: assetHistory.description,
        oldValue: assetHistory.oldValue,
        newValue: assetHistory.newValue,
        createdAt: assetHistory.createdAt,
      })
      .from(assetHistory)
      .innerJoin(assets, eq(assetHistory.assetId, assets.id))
      .innerJoin(assetModels, eq(assets.modelId, assetModels.id))
      .leftJoin(users, eq(assetHistory.actorId, users.id))
      .where(whereClause)
      .orderBy(
        ...(query.sort === "oldest"
          ? [asc(assetHistory.createdAt), asc(assetHistory.id)]
          : [desc(assetHistory.createdAt), desc(assetHistory.id)]),
      )
      .limit(limit)
      .offset(offset);

    const [totalRes] = await db
      .select({ count: count() })
      .from(assetHistory)
      .innerJoin(assets, eq(assetHistory.assetId, assets.id))
      .innerJoin(assetModels, eq(assets.modelId, assetModels.id))
      .leftJoin(users, eq(assetHistory.actorId, users.id))
      .where(whereClause);

    const total = Number(totalRes?.count || 0);
    const totalPages = Math.ceil(total / limit) || 1;

    const formattedEvents = rows.map((r) => ({
      id: r.id,
      assetId: r.assetId,
      assetTag: r.assetTag,
      manufacturer: r.manufacturer,
      modelName: r.modelName,
      actorId: r.actorId,
      actorName:
        r.actorFirstName && r.actorLastName
          ? `${r.actorFirstName} ${r.actorLastName}`
          : "System",
      actorEmail: r.actorEmail,
      eventType: r.eventType,
      description: r.description,
      oldValue: r.oldValue,
      newValue: r.newValue,
      createdAt: r.createdAt.toISOString(),
    }));

    return {
      events: formattedEvents,
      meta: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }
}

export const auditService = new AuditService();
