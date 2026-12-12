ALTER TABLE "asset_assignments" ADD COLUMN "loss_report_id" integer;--> statement-breakpoint
ALTER TABLE "asset_assignments" ADD CONSTRAINT "asset_assignments_loss_report_id_damage_reports_id_fk" FOREIGN KEY ("loss_report_id") REFERENCES "public"."damage_reports"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
-- Reconcile legacy custody where the recorded loss still matches the current asset status.
WITH resolved_losses AS (
  SELECT DISTINCT ON (a.id) a.id AS assignment_id, d.id AS report_id, d.updated_at, d.reviewed_by
  FROM asset_assignments a
  JOIN assets s ON s.id = a.asset_id AND s.status = 'LOST'
  JOIN damage_reports d ON d.asset_id = a.asset_id AND d.report_type = 'LOSS' AND d.status = 'RESOLVED'
  WHERE a.returned_at IS NULL AND d.created_at >= a.assigned_at
  ORDER BY a.id, d.updated_at DESC, d.id DESC
), closed_custody AS (
  UPDATE asset_assignments a
  SET returned_at = loss.updated_at, loss_report_id = loss.report_id
  FROM resolved_losses loss
  WHERE a.id = loss.assignment_id
  RETURNING a.id, a.asset_id, loss.report_id, loss.reviewed_by
), cancelled_returns AS (
  UPDATE asset_returns r SET status = 'CANCELLED'
  FROM closed_custody a
  WHERE r.assignment_id = a.id AND r.status IN ('INITIATED', 'RECEIVED', 'INSPECTED')
  RETURNING r.id, a.asset_id, a.report_id, a.reviewed_by
)
INSERT INTO asset_history (asset_id, actor_id, event_type, description)
SELECT asset_id, reviewed_by, 'STATUS_CHANGED'::asset_event_type,
  format('Closed assignment #%s due to resolved loss report #%s.', id, report_id)
FROM closed_custody
UNION ALL
SELECT asset_id, reviewed_by, 'STATUS_CHANGED'::asset_event_type,
  format('Cancelled return RET-%s due to resolved loss report #%s.', id, report_id)
FROM cancelled_returns;
--> statement-breakpoint
WITH resolved_losses AS (
  SELECT DISTINCT ON (d.asset_id) d.asset_id, d.id, d.reviewed_by
  FROM damage_reports d
  JOIN assets s ON s.id = d.asset_id AND s.status = 'LOST'
  WHERE d.report_type = 'LOSS' AND d.status = 'RESOLVED'
  ORDER BY d.asset_id, d.updated_at DESC, d.id DESC
), cancelled_tasks AS (
  UPDATE maintenance_tasks t SET status = 'CANCELLED'
  FROM resolved_losses loss
  WHERE t.asset_id = loss.asset_id AND t.status IN ('PENDING', 'IN_PROGRESS')
  RETURNING t.id, t.asset_id, loss.id AS report_id, loss.reviewed_by
)
INSERT INTO asset_history (asset_id, actor_id, event_type, description)
SELECT asset_id, reviewed_by, 'STATUS_CHANGED',
  format('Cancelled maintenance task #%s due to resolved loss report #%s.', id, report_id)
FROM cancelled_tasks;
