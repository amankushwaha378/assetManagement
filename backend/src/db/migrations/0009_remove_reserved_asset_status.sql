LOCK TABLE "public"."assets" IN ACCESS EXCLUSIVE MODE;--> statement-breakpoint
WITH converted_assets AS (
  UPDATE assets a
  SET status = (CASE
    WHEN EXISTS (
      SELECT 1 FROM damage_reports d
      WHERE d.asset_id = a.id AND d.report_type = 'LOSS' AND d.status IN ('PENDING', 'UNDER_REVIEW')
    ) THEN 'LOST'
    WHEN EXISTS (
      SELECT 1 FROM maintenance_tasks t WHERE t.asset_id = a.id AND t.status IN ('PENDING', 'IN_PROGRESS')
    ) OR EXISTS (
      SELECT 1 FROM damage_reports d
      WHERE d.asset_id = a.id AND d.report_type = 'DAMAGE' AND d.status IN ('PENDING', 'UNDER_REVIEW')
    ) THEN 'UNDER_REPAIR'
    WHEN EXISTS (
      SELECT 1 FROM asset_assignments c WHERE c.asset_id = a.id AND c.returned_at IS NULL
    ) THEN 'ASSIGNED'
    ELSE 'AVAILABLE'
  END)::asset_status, updated_at = now()
  WHERE a.status = 'RESERVED'
  RETURNING a.id, a.status
)
INSERT INTO asset_history (asset_id, event_type, description, old_value, new_value)
SELECT id, 'STATUS_CHANGED', 'Inventory status updated because Reserved was removed.',
  '{"status":"RESERVED"}', json_build_object('status', status)::text
FROM converted_assets;--> statement-breakpoint
ALTER TABLE "public"."assets" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "public"."assets" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."asset_status";--> statement-breakpoint
CREATE TYPE "public"."asset_status" AS ENUM('AVAILABLE', 'ASSIGNED', 'UNDER_REPAIR', 'RETIRED', 'LOST');--> statement-breakpoint
ALTER TABLE "public"."assets" ALTER COLUMN "status" SET DATA TYPE "public"."asset_status" USING "status"::"public"."asset_status";--> statement-breakpoint
ALTER TABLE "public"."assets" ALTER COLUMN "status" SET DEFAULT 'AVAILABLE';
