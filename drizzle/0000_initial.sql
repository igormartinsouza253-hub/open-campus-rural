CREATE TABLE "academic_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"course_name" text DEFAULT '' NOT NULL,
	"current_period" text DEFAULT '' NOT NULL,
	"entry_period" text,
	"curriculum_code" text,
	"required_hours" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clerk_user_id" text NOT NULL,
	"email" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "app_users_clerk_user_id_unique" UNIQUE("clerk_user_id")
);
--> statement-breakpoint
CREATE TABLE "course_workspaces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"room_id" text NOT NULL,
	"course_code" text NOT NULL,
	"course_name" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"tasks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lecture_recordings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"note_id" text NOT NULL,
	"course_code" text NOT NULL,
	"course_name" text NOT NULL,
	"period" text NOT NULL,
	"lesson_label" text,
	"title" text NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"object_id" uuid,
	"audio_data" "bytea",
	"size_bytes" integer NOT NULL,
	"duration_seconds" integer DEFAULT 0 NOT NULL,
	"transcript" text DEFAULT '' NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'ready' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "manual_calendar_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"course_id" uuid,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"start_date" text NOT NULL,
	"end_date" text NOT NULL,
	"category" text DEFAULT 'academic' NOT NULL,
	"course_code" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "manual_complementary_activities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"submitted_at" text NOT NULL,
	"category" text NOT NULL,
	"type" text DEFAULT '' NOT NULL,
	"description" text NOT NULL,
	"hours" double precision NOT NULL,
	"status" text DEFAULT 'approved' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "manual_course_assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"course_id" uuid NOT NULL,
	"group_label" text DEFAULT 'Geral' NOT NULL,
	"label" text NOT NULL,
	"grade" double precision,
	"weight" double precision DEFAULT 1 NOT NULL,
	"max_grade" double precision DEFAULT 10 NOT NULL,
	"due_date" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "manual_course_meetings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"course_id" uuid NOT NULL,
	"day" integer NOT NULL,
	"day_label" text NOT NULL,
	"start_time" text NOT NULL,
	"end_time" text NOT NULL,
	"location" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "manual_courses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"period" text NOT NULL,
	"class_code" text DEFAULT '' NOT NULL,
	"professor" text,
	"status" text DEFAULT 'CURSANDO' NOT NULL,
	"hours" integer,
	"schedule_code" text DEFAULT '' NOT NULL,
	"attendance_percent" double precision,
	"start_date" text,
	"end_date" text,
	"source" text DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notebook_material_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"notebook_id" text NOT NULL,
	"notebook_name" text NOT NULL,
	"course_code" text NOT NULL,
	"period" text NOT NULL,
	"folder_id" uuid,
	"object_id" uuid,
	"display_name" text NOT NULL,
	"original_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"file_data" "bytea",
	"sha256" text,
	"source" text DEFAULT 'personal' NOT NULL,
	"deleted_at" timestamp with time zone,
	"deleted_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notebook_material_folders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"notebook_id" text NOT NULL,
	"parent_id" uuid,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notebook_material_objects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"sha256" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"storage_backend" text DEFAULT 'postgres' NOT NULL,
	"storage_key" text,
	"file_data" "bytea",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notebook_material_references" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"material_id" uuid NOT NULL,
	"note_id" text NOT NULL,
	"kind" text DEFAULT 'embedded' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notes_workspaces" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notice_states" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"notice_id" text NOT NULL,
	"read_at" timestamp with time zone,
	"archived" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "onedrive_connections" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"microsoft_user_id" text NOT NULL,
	"email" text,
	"display_name" text,
	"drive_id" text NOT NULL,
	"refresh_token_ciphertext" text NOT NULL,
	"refresh_token_iv" text NOT NULL,
	"refresh_token_auth_tag" text NOT NULL,
	"scope" text DEFAULT '' NOT NULL,
	"version" text DEFAULT 'v1' NOT NULL,
	"connected_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "push_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"preferences" jsonb DEFAULT '{"notices":true,"quietHours":{"enabled":true,"start":"22:00","end":"07:00"}}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "push_subscriptions_endpoint_unique" UNIQUE("endpoint")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "course_workspaces_user_room_idx" ON "course_workspaces" USING btree ("user_id","room_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "manual_courses_identity_idx" ON "manual_courses" USING btree ("id","user_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "manual_courses_user_period_code_idx" ON "manual_courses" USING btree ("user_id","period","code","class_code");
--> statement-breakpoint
CREATE UNIQUE INDEX "notebook_material_folders_identity_idx" ON "notebook_material_folders" USING btree ("id","user_id","notebook_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "notebook_material_objects_user_hash_idx" ON "notebook_material_objects" USING btree ("user_id","sha256");
--> statement-breakpoint
CREATE UNIQUE INDEX "notebook_material_references_unique_idx" ON "notebook_material_references" USING btree ("user_id","material_id","note_id","kind");
--> statement-breakpoint
CREATE UNIQUE INDEX "notice_states_user_notice_idx" ON "notice_states" USING btree ("user_id","notice_id");
--> statement-breakpoint
ALTER TABLE "academic_profiles" ADD CONSTRAINT "academic_profiles_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "course_workspaces" ADD CONSTRAINT "course_workspaces_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "lecture_recordings" ADD CONSTRAINT "lecture_recordings_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "lecture_recordings" ADD CONSTRAINT "lecture_recordings_object_id_notebook_material_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "public"."notebook_material_objects"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "manual_calendar_events" ADD CONSTRAINT "manual_calendar_events_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "manual_calendar_events" ADD CONSTRAINT "manual_calendar_events_course_fk" FOREIGN KEY ("course_id","user_id") REFERENCES "public"."manual_courses"("id","user_id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "manual_complementary_activities" ADD CONSTRAINT "manual_complementary_activities_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "manual_course_assessments" ADD CONSTRAINT "manual_course_assessments_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "manual_course_assessments" ADD CONSTRAINT "manual_course_assessments_course_fk" FOREIGN KEY ("course_id","user_id") REFERENCES "public"."manual_courses"("id","user_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "manual_course_meetings" ADD CONSTRAINT "manual_course_meetings_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "manual_course_meetings" ADD CONSTRAINT "manual_course_meetings_course_fk" FOREIGN KEY ("course_id","user_id") REFERENCES "public"."manual_courses"("id","user_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "manual_courses" ADD CONSTRAINT "manual_courses_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notebook_material_files" ADD CONSTRAINT "notebook_material_files_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notebook_material_files" ADD CONSTRAINT "notebook_material_files_object_id_notebook_material_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "public"."notebook_material_objects"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notebook_material_files" ADD CONSTRAINT "notebook_material_files_folder_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."notebook_material_folders"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notebook_material_folders" ADD CONSTRAINT "notebook_material_folders_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notebook_material_folders" ADD CONSTRAINT "notebook_material_folders_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."notebook_material_folders"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notebook_material_objects" ADD CONSTRAINT "notebook_material_objects_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notebook_material_references" ADD CONSTRAINT "notebook_material_references_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notebook_material_references" ADD CONSTRAINT "notebook_material_references_material_id_notebook_material_files_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."notebook_material_files"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notes_workspaces" ADD CONSTRAINT "notes_workspaces_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notice_states" ADD CONSTRAINT "notice_states_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "onedrive_connections" ADD CONSTRAINT "onedrive_connections_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "course_workspaces_user_updated_idx" ON "course_workspaces" USING btree ("user_id","updated_at");
--> statement-breakpoint
CREATE INDEX "lecture_recordings_user_note_idx" ON "lecture_recordings" USING btree ("user_id","note_id","created_at");
--> statement-breakpoint
CREATE INDEX "lecture_recordings_user_course_idx" ON "lecture_recordings" USING btree ("user_id","course_code","period");
--> statement-breakpoint
CREATE INDEX "manual_calendar_events_user_date_idx" ON "manual_calendar_events" USING btree ("user_id","start_date");
--> statement-breakpoint
CREATE INDEX "manual_complementary_activities_user_idx" ON "manual_complementary_activities" USING btree ("user_id","created_at");
--> statement-breakpoint
CREATE INDEX "manual_course_assessments_user_course_idx" ON "manual_course_assessments" USING btree ("user_id","course_id");
--> statement-breakpoint
CREATE INDEX "manual_course_meetings_user_course_idx" ON "manual_course_meetings" USING btree ("user_id","course_id");
--> statement-breakpoint
CREATE INDEX "manual_courses_user_period_idx" ON "manual_courses" USING btree ("user_id","period");
--> statement-breakpoint
CREATE INDEX "notebook_material_files_user_notebook_idx" ON "notebook_material_files" USING btree ("user_id","notebook_id","folder_id","updated_at");
--> statement-breakpoint
CREATE INDEX "notebook_material_files_user_deleted_idx" ON "notebook_material_files" USING btree ("user_id","deleted_at","updated_at");
--> statement-breakpoint
CREATE INDEX "notebook_material_files_object_idx" ON "notebook_material_files" USING btree ("object_id");
--> statement-breakpoint
CREATE INDEX "notebook_material_folders_user_notebook_idx" ON "notebook_material_folders" USING btree ("user_id","notebook_id","parent_id");
--> statement-breakpoint
CREATE INDEX "notebook_material_references_material_idx" ON "notebook_material_references" USING btree ("user_id","material_id");
