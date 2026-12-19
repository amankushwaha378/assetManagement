ALTER TABLE "users" ADD COLUMN "is_super_admin" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
UPDATE "users" SET "is_super_admin" = true
WHERE "email" = 'admin@assetmgmt.com'
  AND EXISTS (
    SELECT 1 FROM "user_roles"
    JOIN "roles" ON "roles"."id" = "user_roles"."role_id"
    WHERE "user_roles"."user_id" = "users"."id" AND "roles"."name" = 'ADMIN'
  );
--> statement-breakpoint
CREATE UNIQUE INDEX "users_super_admin_uidx" ON "users" USING btree ("is_super_admin") WHERE "users"."is_super_admin";
