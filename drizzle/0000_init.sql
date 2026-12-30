CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visit_id" uuid NOT NULL,
	"pageview_id" uuid NOT NULL,
	"name" text NOT NULL,
	"props" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "links" (
	"slug" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "login_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"origin_hash" text NOT NULL,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pageviews" (
	"id" uuid PRIMARY KEY NOT NULL,
	"visit_id" uuid NOT NULL,
	"load_id" uuid NOT NULL,
	"path" text NOT NULL,
	"kind" text NOT NULL,
	"project_slug" text,
	"started_at" timestamp with time zone NOT NULL,
	"duration_ms" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "visits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visitor_hash" text NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"last_seen_at" timestamp with time zone NOT NULL,
	"landing_path" text NOT NULL,
	"lang" text,
	"source" text NOT NULL,
	"referrer_host" text,
	"utm_source" text,
	"utm_medium" text,
	"utm_campaign" text,
	"ref" text,
	"country" text,
	"region" text,
	"city" text,
	"device" text NOT NULL,
	"os" text,
	"browser" text,
	"browser_lang" text
);
--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_visit_id_visits_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_pageview_id_pageviews_id_fk" FOREIGN KEY ("pageview_id") REFERENCES "public"."pageviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pageviews" ADD CONSTRAINT "pageviews_visit_id_visits_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "events_visit_idx" ON "events" USING btree ("visit_id");--> statement-breakpoint
CREATE INDEX "events_name_idx" ON "events" USING btree ("name","at");--> statement-breakpoint
CREATE INDEX "login_attempts_origin_idx" ON "login_attempts" USING btree ("origin_hash","at");--> statement-breakpoint
CREATE INDEX "pageviews_visit_idx" ON "pageviews" USING btree ("visit_id");--> statement-breakpoint
CREATE INDEX "pageviews_load_idx" ON "pageviews" USING btree ("load_id");--> statement-breakpoint
CREATE INDEX "visits_visitor_idx" ON "visits" USING btree ("visitor_hash","last_seen_at");--> statement-breakpoint
CREATE INDEX "visits_started_idx" ON "visits" USING btree ("started_at");--> statement-breakpoint
CREATE INDEX "visits_ref_idx" ON "visits" USING btree ("ref");