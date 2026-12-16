-- Reader accounts (mobile number + password) and their saved stories.
-- Idempotent; the Worker applies the same statements (src/lib/reader-ddl.ts).
CREATE TABLE IF NOT EXISTS "readers" (
	"id" serial PRIMARY KEY NOT NULL,
	"phone" text NOT NULL,
	"name" text,
	"password_hash" text NOT NULL,
	"state_id" integer REFERENCES "public"."states"("id") ON DELETE set null,
	"city_id" integer REFERENCES "public"."cities"("id") ON DELETE set null,
	"topics" text DEFAULT '[]' NOT NULL,
	"notify" text DEFAULT '{}' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"signup_ip" text,
	"last_login_at" bigint,
	"created_at" bigint DEFAULT (extract(epoch from now()) * 1000)::bigint NOT NULL,
	"updated_at" bigint DEFAULT (extract(epoch from now()) * 1000)::bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "reader_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"reader_id" integer NOT NULL REFERENCES "public"."readers"("id") ON DELETE cascade,
	"expires_at" bigint NOT NULL,
	"created_at" bigint DEFAULT (extract(epoch from now()) * 1000)::bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "reader_saves" (
	"reader_id" integer NOT NULL REFERENCES "public"."readers"("id") ON DELETE cascade,
	"article_id" integer NOT NULL REFERENCES "public"."articles"("id") ON DELETE cascade,
	"created_at" bigint DEFAULT (extract(epoch from now()) * 1000)::bigint NOT NULL,
	CONSTRAINT "reader_saves_reader_id_article_id_pk" PRIMARY KEY("reader_id","article_id")
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "readers_phone_uq" ON "readers" USING btree ("phone");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "readers_created_idx" ON "readers" USING btree ("created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "reader_sessions_reader_idx" ON "reader_sessions" USING btree ("reader_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "reader_saves_reader_idx" ON "reader_saves" USING btree ("reader_id","created_at");
--> statement-breakpoint
ALTER TABLE "readers" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "reader_sessions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "reader_saves" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON "readers", "reader_sessions", "reader_saves" FROM anon, authenticated;
    REVOKE ALL ON SEQUENCE "readers_id_seq" FROM anon, authenticated;
  END IF;
END $$;
