-- Keep the earliest name in each group and preserve every ID and foreign key.
LOCK TABLE "asset_categories", "asset_models", "departments", "locations" IN SHARE ROW EXCLUSIVE MODE;
--> statement-breakpoint
DO $$
DECLARE
  catalog record;
  duplicate record;
  suffix text;
  candidate text;
  attempt integer;
  name_taken boolean;
BEGIN
  FOR catalog IN
    SELECT * FROM (VALUES
      ('departments', 'name', 'ARRAY[]::text[]', 100),
      ('locations', 'name', 'ARRAY[]::text[]', 255),
      ('asset_categories', 'name', 'ARRAY[coalesce(parent_id, 0)::text]', 255),
      ('asset_models', 'model_name', 'ARRAY[category_id::text, lower(btrim(manufacturer))]', 255)
    ) AS catalogs(table_name, name_column, scope, max_length)
  LOOP
    FOR duplicate IN EXECUTE format(
      'SELECT id, original_name, name_scope FROM (
         SELECT id, btrim(%1$I) AS original_name, %3$s AS name_scope,
           row_number() OVER (PARTITION BY %3$s, lower(btrim(%1$I)) ORDER BY id) AS position
         FROM %2$I
       ) AS ranked WHERE position > 1 ORDER BY id',
      catalog.name_column, catalog.table_name, catalog.scope
    )
    LOOP
      attempt := 1;
      LOOP
        suffix := format(' (duplicate #%s%s)', duplicate.id,
          CASE WHEN attempt = 1 THEN '' ELSE '-' || attempt END);
        candidate := left(duplicate.original_name, catalog.max_length - length(suffix)) || suffix;
        EXECUTE format(
          'SELECT EXISTS (SELECT 1 FROM %1$I WHERE %3$s = $1 AND lower(btrim(%2$I)) = lower($2))',
          catalog.table_name, catalog.name_column, catalog.scope
        ) INTO name_taken USING duplicate.name_scope, candidate;
        EXIT WHEN NOT name_taken;
        attempt := attempt + 1;
      END LOOP;
      EXECUTE format('UPDATE %I SET %I = $1 WHERE id = $2', catalog.table_name, catalog.name_column)
        USING candidate, duplicate.id;
    END LOOP;
  END LOOP;
END
$$;
--> statement-breakpoint
CREATE UNIQUE INDEX "asset_categories_sibling_name_normalized_uidx" ON "asset_categories" USING btree (coalesce("parent_id", 0),lower(btrim("name")));--> statement-breakpoint
CREATE UNIQUE INDEX "asset_models_identity_normalized_uidx" ON "asset_models" USING btree ("category_id",lower(btrim("manufacturer")),lower(btrim("model_name")));--> statement-breakpoint
CREATE UNIQUE INDEX "departments_name_normalized_uidx" ON "departments" USING btree (lower(btrim("name")));--> statement-breakpoint
CREATE UNIQUE INDEX "locations_name_normalized_uidx" ON "locations" USING btree (lower(btrim("name")));
