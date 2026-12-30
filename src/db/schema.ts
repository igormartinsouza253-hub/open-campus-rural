import { boolean, customType, doublePrecision, foreignKey, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { AcademicNotificationPreferences } from "@/lib/academic-types";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

export const appUsers = pgTable("app_users", {
  id: uuid("id").defaultRandom().primaryKey(),
  clerkUserId: text("clerk_user_id").notNull().unique(),
  email: text("email").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => appUsers.id, { onDelete: "cascade" }).notNull(),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  preferences: jsonb("preferences").$type<AcademicNotificationPreferences>().default({ notices: true, quietHours: { enabled: true, start: "22:00", end: "07:00" } }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const oneDriveConnections = pgTable("onedrive_connections", {
  userId: uuid("user_id").references(() => appUsers.id, { onDelete: "cascade" }).primaryKey(),
  tenantId: text("tenant_id").notNull(),
  microsoftUserId: text("microsoft_user_id").notNull(),
  email: text("email"),
  displayName: text("display_name"),
  driveId: text("drive_id").notNull(),
  refreshTokenCiphertext: text("refresh_token_ciphertext").notNull(),
  refreshTokenIv: text("refresh_token_iv").notNull(),
  refreshTokenAuthTag: text("refresh_token_auth_tag").notNull(),
  scope: text("scope").default("").notNull(),
  version: text("version").default("v1").notNull(),
  connectedAt: timestamp("connected_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const academicProfiles = pgTable("academic_profiles", {
  userId: uuid("user_id").references(() => appUsers.id, { onDelete: "cascade" }).primaryKey(),
  courseName: text("course_name").default("").notNull(),
  currentPeriod: text("current_period").default("").notNull(),
  entryPeriod: text("entry_period"),
  curriculumCode: text("curriculum_code"),
  requiredHours: integer("required_hours"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const manualCourses = pgTable("manual_courses", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => appUsers.id, { onDelete: "cascade" }).notNull(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  period: text("period").notNull(),
  classCode: text("class_code").default("").notNull(),
  professor: text("professor"),
  status: text("status").default("CURSANDO").notNull(),
  hours: integer("hours"),
  scheduleCode: text("schedule_code").default("").notNull(),
  attendancePercent: doublePrecision("attendance_percent"),
  startDate: text("start_date"),
  endDate: text("end_date"),
  source: text("source").default("manual").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("manual_courses_identity_idx").on(table.id, table.userId),
  uniqueIndex("manual_courses_user_period_code_idx").on(table.userId, table.period, table.code, table.classCode),
  index("manual_courses_user_period_idx").on(table.userId, table.period),
]);

export const manualCourseMeetings = pgTable("manual_course_meetings", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => appUsers.id, { onDelete: "cascade" }).notNull(),
  courseId: uuid("course_id").notNull(),
  day: integer("day").notNull(),
  dayLabel: text("day_label").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  location: text("location"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("manual_course_meetings_user_course_idx").on(table.userId, table.courseId),
  foreignKey({ name: "manual_course_meetings_course_fk", columns: [table.courseId, table.userId], foreignColumns: [manualCourses.id, manualCourses.userId] }).onDelete("cascade"),
]);

export const manualCourseAssessments = pgTable("manual_course_assessments", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => appUsers.id, { onDelete: "cascade" }).notNull(),
  courseId: uuid("course_id").notNull(),
  groupLabel: text("group_label").default("Geral").notNull(),
  label: text("label").notNull(),
  grade: doublePrecision("grade"),
  weight: doublePrecision("weight").default(1).notNull(),
  maxGrade: doublePrecision("max_grade").default(10).notNull(),
  dueDate: text("due_date"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("manual_course_assessments_user_course_idx").on(table.userId, table.courseId),
  foreignKey({ name: "manual_course_assessments_course_fk", columns: [table.courseId, table.userId], foreignColumns: [manualCourses.id, manualCourses.userId] }).onDelete("cascade"),
]);

export const manualCalendarEvents = pgTable("manual_calendar_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => appUsers.id, { onDelete: "cascade" }).notNull(),
  courseId: uuid("course_id"),
  title: text("title").notNull(),
  description: text("description").default("").notNull(),
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  category: text("category").default("academic").notNull(),
  courseCode: text("course_code"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("manual_calendar_events_user_date_idx").on(table.userId, table.startDate),
  foreignKey({ name: "manual_calendar_events_course_fk", columns: [table.courseId, table.userId], foreignColumns: [manualCourses.id, manualCourses.userId] }).onDelete("set null"),
]);

export const manualComplementaryActivities = pgTable("manual_complementary_activities", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => appUsers.id, { onDelete: "cascade" }).notNull(),
  submittedAt: text("submitted_at").notNull(),
  category: text("category").notNull(),
  type: text("type").default("").notNull(),
  description: text("description").notNull(),
  hours: doublePrecision("hours").notNull(),
  status: text("status").default("approved").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("manual_complementary_activities_user_idx").on(table.userId, table.createdAt),
]);

export const noticeStates = pgTable("notice_states", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => appUsers.id, { onDelete: "cascade" }).notNull(),
  noticeId: text("notice_id").notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
  archived: boolean("archived").default(false).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("notice_states_user_notice_idx").on(table.userId, table.noticeId),
]);

export const courseWorkspaces = pgTable("course_workspaces", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => appUsers.id, { onDelete: "cascade" }).notNull(),
  roomId: text("room_id").notNull(),
  courseCode: text("course_code").notNull(),
  courseName: text("course_name").notNull(),
  notes: text("notes").default("").notNull(),
  tasks: jsonb("tasks").$type<Array<{
    id: string;
    title: string;
    completed: boolean;
    createdAt: string;
  }>>().default([]).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("course_workspaces_user_room_idx").on(table.userId, table.roomId),
  index("course_workspaces_user_updated_idx").on(table.userId, table.updatedAt),
]);

export const notesWorkspaces = pgTable("notes_workspaces", {
  userId: uuid("user_id").references(() => appUsers.id, { onDelete: "cascade" }).primaryKey(),
  data: jsonb("data").$type<{ notebooks: unknown[]; trash?: unknown[]; preferences?: Record<string, unknown> }>().notNull(),
  revision: integer("revision").default(1).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const notebookMaterialObjects = pgTable("notebook_material_objects", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => appUsers.id, { onDelete: "cascade" }).notNull(),
  sha256: text("sha256").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  storageBackend: text("storage_backend").default("postgres").notNull(),
  storageKey: text("storage_key"),
  fileData: bytea("file_data"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("notebook_material_objects_user_hash_idx").on(table.userId, table.sha256),
]);

export const lectureRecordings = pgTable("lecture_recordings", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => appUsers.id, { onDelete: "cascade" }).notNull(),
  noteId: text("note_id").notNull(),
  courseCode: text("course_code").notNull(),
  courseName: text("course_name").notNull(),
  period: text("period").notNull(),
  lessonLabel: text("lesson_label"),
  title: text("title").notNull(),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  objectId: uuid("object_id").references(() => notebookMaterialObjects.id, { onDelete: "restrict" }),
  audioData: bytea("audio_data"),
  sizeBytes: integer("size_bytes").notNull(),
  durationSeconds: integer("duration_seconds").default(0).notNull(),
  transcript: text("transcript").default("").notNull(),
  summary: text("summary").default("").notNull(),
  status: text("status").default("ready").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("lecture_recordings_user_note_idx").on(table.userId, table.noteId, table.createdAt),
  index("lecture_recordings_user_course_idx").on(table.userId, table.courseCode, table.period),
]);

export const notebookMaterialFolders = pgTable("notebook_material_folders", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => appUsers.id, { onDelete: "cascade" }).notNull(),
  notebookId: text("notebook_id").notNull(),
  parentId: uuid("parent_id"),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("notebook_material_folders_identity_idx").on(table.id, table.userId, table.notebookId),
  index("notebook_material_folders_user_notebook_idx").on(table.userId, table.notebookId, table.parentId),
  foreignKey({ name: "notebook_material_folders_parent_fk", columns: [table.parentId], foreignColumns: [table.id] }).onDelete("set null"),
]);

export const notebookMaterialFiles = pgTable("notebook_material_files", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => appUsers.id, { onDelete: "cascade" }).notNull(),
  notebookId: text("notebook_id").notNull(),
  notebookName: text("notebook_name").notNull(),
  courseCode: text("course_code").notNull(),
  period: text("period").notNull(),
  folderId: uuid("folder_id"),
  objectId: uuid("object_id").references(() => notebookMaterialObjects.id, { onDelete: "restrict" }),
  displayName: text("display_name").notNull(),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  fileData: bytea("file_data"),
  sha256: text("sha256"),
  source: text("source").default("personal").notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  deletedReason: text("deleted_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("notebook_material_files_user_notebook_idx").on(table.userId, table.notebookId, table.folderId, table.updatedAt),
  index("notebook_material_files_user_deleted_idx").on(table.userId, table.deletedAt, table.updatedAt),
  index("notebook_material_files_object_idx").on(table.objectId),
  foreignKey({ name: "notebook_material_files_folder_fk", columns: [table.folderId], foreignColumns: [notebookMaterialFolders.id] }).onDelete("set null"),
]);

export const notebookMaterialReferences = pgTable("notebook_material_references", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => appUsers.id, { onDelete: "cascade" }).notNull(),
  materialId: uuid("material_id").references(() => notebookMaterialFiles.id, { onDelete: "cascade" }).notNull(),
  noteId: text("note_id").notNull(),
  kind: text("kind").default("embedded").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("notebook_material_references_unique_idx").on(table.userId, table.materialId, table.noteId, table.kind),
  index("notebook_material_references_material_idx").on(table.userId, table.materialId),
]);
