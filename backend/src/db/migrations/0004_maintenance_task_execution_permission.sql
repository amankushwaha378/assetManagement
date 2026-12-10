INSERT INTO "roles" ("name", "description")
VALUES ('TECHNICIAN', 'Handles repair and maintenance activities')
ON CONFLICT ("name") DO NOTHING;
--> statement-breakpoint
INSERT INTO "permissions" ("name", "description")
VALUES ('maintenance.tasks.execute', 'Start maintenance tasks, update progress, and record completion')
ON CONFLICT ("name") DO NOTHING;
--> statement-breakpoint
INSERT INTO "role_permissions" ("role_id", "permission_id", "data_scope")
SELECT "roles"."id", "permissions"."id", 'ASSIGNED'
FROM "roles" CROSS JOIN "permissions"
WHERE "roles"."name" = 'TECHNICIAN' AND "permissions"."name" = 'maintenance.tasks.execute'
ON CONFLICT ("role_id", "permission_id") DO UPDATE SET "data_scope" = EXCLUDED."data_scope";
