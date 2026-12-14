CREATE TABLE "assignment_receipt_policies" (
	"version" integer PRIMARY KEY NOT NULL,
	"policy_text" text NOT NULL,
	"published_by" integer,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "assignment_receipt_policies" ADD CONSTRAINT "assignment_receipt_policies_published_by_users_id_fk" FOREIGN KEY ("published_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
INSERT INTO "assignment_receipt_policies" ("version", "policy_text") VALUES (
	1,
	'The equipment listed above belongs to the company and is provided for my work. I will take reasonable care of it, keep it secure, and follow company software and security policies. I will report loss, theft, or damage to IT promptly. I will return the equipment and its accessories when the company requests them or when my employment ends.'
);
