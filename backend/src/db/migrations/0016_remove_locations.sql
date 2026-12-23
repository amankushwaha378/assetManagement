ALTER TABLE "asset_transfers" DROP CONSTRAINT "asset_transfers_from_location_id_locations_id_fk";
--> statement-breakpoint
ALTER TABLE "asset_transfers" DROP CONSTRAINT "asset_transfers_to_location_id_locations_id_fk";
--> statement-breakpoint
ALTER TABLE "assets" DROP CONSTRAINT "assets_location_id_locations_id_fk";
--> statement-breakpoint
ALTER TABLE "asset_transfers" DROP COLUMN "from_location_id";
--> statement-breakpoint
ALTER TABLE "asset_transfers" DROP COLUMN "to_location_id";
--> statement-breakpoint
ALTER TABLE "assets" DROP COLUMN "location_id";
--> statement-breakpoint
DROP TABLE "locations";
