ALTER TABLE "asset_categories" DROP CONSTRAINT "asset_categories_parent_id_asset_categories_id_fk";
--> statement-breakpoint
DROP INDEX "asset_categories_sibling_name_normalized_uidx";
--> statement-breakpoint
-- Keep the lowest ID's name in each group. Rename the other rows in place so
-- existing models and requests keep their category IDs.
DO $$
DECLARE
  duplicate record;
  suffix text;
  candidate text;
  attempt integer;
BEGIN
  FOR duplicate IN
    SELECT id, original_name
    FROM (
      SELECT id, btrim(name) AS original_name,
        row_number() OVER (PARTITION BY lower(btrim(name)) ORDER BY id) AS position
      FROM asset_categories
    ) AS ranked
    WHERE position > 1
    ORDER BY id
  LOOP
    attempt := 1;
    LOOP
      suffix := format(' (duplicate #%s%s)', duplicate.id,
        CASE WHEN attempt = 1 THEN '' ELSE '-' || attempt END);
      candidate := left(duplicate.original_name, 255 - length(suffix)) || suffix;
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM asset_categories WHERE lower(btrim(name)) = lower(candidate)
      );
      attempt := attempt + 1;
    END LOOP;

    UPDATE asset_categories SET name = candidate WHERE id = duplicate.id;
  END LOOP;
END
$$;
--> statement-breakpoint
ALTER TABLE "asset_categories" DROP COLUMN "parent_id";
--> statement-breakpoint
CREATE UNIQUE INDEX "asset_categories_name_normalized_uidx" ON "asset_categories" USING btree (lower(btrim("name")));
