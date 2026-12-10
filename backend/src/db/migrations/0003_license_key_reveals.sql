CREATE TABLE "software_license_key_reveals" (
	"id" serial PRIMARY KEY NOT NULL,
	"software_license_id" integer NOT NULL,
	"actor_id" integer NOT NULL,
	"revealed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "software_license_key_reveals" ADD CONSTRAINT "software_license_key_reveals_software_license_id_software_licenses_id_fk" FOREIGN KEY ("software_license_id") REFERENCES "public"."software_licenses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "software_license_key_reveals" ADD CONSTRAINT "software_license_key_reveals_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;