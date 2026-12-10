CREATE TABLE "assignment_receipts" (
	"assignment_id" integer PRIMARY KEY NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"recipient_name" text NOT NULL,
	"recipient_email" text NOT NULL,
	"asset_name" text NOT NULL,
	"asset_tag" text NOT NULL,
	"category_name" text NOT NULL,
	"serial_number" text NOT NULL,
	"policy_version" integer NOT NULL,
	"policy_text" text NOT NULL,
	"acceptance_text" text NOT NULL,
	"signed_name" text,
	"signed_at" timestamp with time zone,
	"signer_ip" text,
	"signer_user_agent" text,
	CONSTRAINT "assignment_receipts_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "assignment_receipts" ADD CONSTRAINT "assignment_receipts_assignment_id_asset_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."asset_assignments"("id") ON DELETE no action ON UPDATE no action;