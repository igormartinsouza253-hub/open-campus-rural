import { z } from "zod";
import type {
  AcademicCourse,
  AcademicEvent,
  AcademicEventCategory,
  AcademicNotice,
  AcademicSnapshot,
  ComplementaryActivity,
  ComplementaryActivityStatus,
  CourseGradeGroup,
  CurriculumComponent,
  ScheduleMeeting,
  WorkloadCategory,
} from "@/lib/academic-types";

export const COURSE_STATUS_VALUES = ["CURSANDO", "APROVADO", "REPROVADO", "TRANCADO"] as const;
export const COURSE_SOURCE_VALUES = ["manual", "import_csv", "import_pdf"] as const;
export const EVENT_CATEGORY_VALUES = [
  "enrollment",
  "academic",
  "deadline",
  "holiday",
  "exam",
  "recess",
  "activity",
  "assignment",
] as const;

const DAY_LABELS: Record<number, string> = {
  1: "Segunda",
  2: "Terça",
  3: "Quarta",
  4: "Quinta",
  5: "Sexta",
  6: "Sábado",
};

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const dateBrRegex = /^\d{2}\/\d{2}\/\d{4}$/;

export function dayLabelFromNumber(day: number): string {
  return DAY_LABELS[day] || "Dia";
}

export const manualProfileSchema = z.object({
  courseName: z.string().trim().max(180).default(""),
  currentPeriod: z.string().trim().max(24).default(""),
  entryPeriod: z.string().trim().max(24).nullable().optional(),
  curriculumCode: z.string().trim().max(40).nullable().optional(),
  requiredHours: z.number().int().min(0).max(15_000).nullable().optional(),
});

export const manualCourseCreateSchema = z.object({
  code: z.string().trim().min(2).max(24).transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2).max(200),
  period: z.string().trim().min(3).max(24),
  classCode: z.string().trim().max(20).optional().default(""),
  professor: z.string().trim().max(160).nullable().optional(),
  status: z.enum(COURSE_STATUS_VALUES).optional().default("CURSANDO"),
  hours: z.number().int().min(1).max(600).nullable().optional(),
  scheduleCode: z.string().trim().max(40).optional().default(""),
  attendancePercent: z.number().min(0).max(100).nullable().optional(),
  startDate: z.string().trim().regex(dateBrRegex, "Use DD/MM/AAAA").nullable().optional(),
  endDate: z.string().trim().regex(dateBrRegex, "Use DD/MM/AAAA").nullable().optional(),
  source: z.enum(COURSE_SOURCE_VALUES).optional().default("manual"),
});

export const manualCourseUpdateSchema = manualCourseCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Informe ao menos um campo para atualizar." },
);

export const manualMeetingCreateSchema = z.object({
  courseId: z.string().uuid(),
  day: z.number().int().min(1).max(6),
  startTime: z.string().trim().regex(timeRegex, "Horário inválido (HH:MM)"),
  endTime: z.string().trim().regex(timeRegex, "Horário inválido (HH:MM)"),
  location: z.string().trim().max(160).nullable().optional(),
}).refine((value) => value.endTime > value.startTime, {
  message: "O horário de término deve ser após o início.",
  path: ["endTime"],
});

export const manualMeetingUpdateSchema = z.object({
  day: z.number().int().min(1).max(6).optional(),
  startTime: z.string().trim().regex(timeRegex, "Horário inválido (HH:MM)").optional(),
  endTime: z.string().trim().regex(timeRegex, "Horário inválido (HH:MM)").optional(),
  location: z.string().trim().max(160).nullable().optional(),
}).refine((value) => Object.keys(value).length > 0, {
  message: "Informe ao menos um campo para atualizar.",
});

export const manualAssessmentCreateSchema = z.object({
  courseId: z.string().uuid(),
  groupLabel: z.string().trim().min(1).max(80).optional().default("Geral"),
  label: z.string().trim().min(1).max(120),
  grade: z.number().min(0).max(100).nullable().optional(),
  weight: z.number().positive().max(100).optional().default(1),
  maxGrade: z.number().positive().max(100).optional().default(10),
  dueDate: z.string().trim().regex(dateBrRegex, "Use DD/MM/AAAA").nullable().optional(),
});

export const manualAssessmentUpdateSchema = z.object({
  groupLabel: z.string().trim().min(1).max(80).optional(),
  label: z.string().trim().min(1).max(120).optional(),
  grade: z.number().min(0).max(100).nullable().optional(),
  weight: z.number().positive().max(100).optional(),
  maxGrade: z.number().positive().max(100).optional(),
  dueDate: z.string().trim().regex(dateBrRegex, "Use DD/MM/AAAA").nullable().optional(),
}).refine((value) => Object.keys(value).length > 0, {
  message: "Informe ao menos um campo para atualizar.",
});

export const manualEventCreateSchema = z.object({
  courseId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(600).optional().default(""),
  startDate: z.string().trim().regex(dateBrRegex, "Use DD/MM/AAAA"),
  endDate: z.string().trim().regex(dateBrRegex, "Use DD/MM/AAAA").optional(),
  category: z.enum(EVENT_CATEGORY_VALUES).optional().default("academic"),
  courseCode: z.string().trim().max(24).nullable().optional(),
});

export const manualComplementaryCreateSchema = z.object({
  submittedAt: z.string().trim().regex(dateBrRegex, "Use DD/MM/AAAA").optional(),
  category: z.string().trim().min(2).max(120),
  type: z.string().trim().max(120).optional().default(""),
  description: z.string().trim().min(2).max(300),
  hours: z.number().positive().max(500),
  status: z.enum(["approved", "submitted", "rejected"]).optional().default("approved"),
});

export type ManualProfileRow = {
  courseName: string;
  currentPeriod: string;
  entryPeriod: string | null;
  curriculumCode: string | null;
  requiredHours: number | null;
};

export type ManualCourseRow = {
  id: string;
  code: string;
  name: string;
  period: string;
  classCode: string;
  professor: string | null;
  status: string;
  hours: number | null;
  scheduleCode: string;
  attendancePercent: number | null;
  startDate: string | null;
  endDate: string | null;
  source: string;
};

export type ManualMeetingRow = {
  id: string;
  courseId: string;
  day: number;
  dayLabel: string;
  startTime: string;
  endTime: string;
  location: string | null;
};

export type ManualAssessmentRow = {
  id: string;
  courseId: string;
  groupLabel: string;
  label: string;
  grade: number | null;
  weight: number;
  maxGrade: number;
  dueDate: string | null;
};

export type ManualEventRow = {
  id: string;
  courseId: string | null;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  category: string;
  courseCode: string | null;
};

export type ManualComplementaryRow = {
  id: string;
  submittedAt: string;
  category: string;
  type: string;
  description: string;
  hours: number;
  status: string;
};

function roundGrade(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeCourseGradeGroups(
  assessments: ManualAssessmentRow[],
  courseStatus = "CURSANDO",
): { gradeGroups: CourseGradeGroup[]; finalGrade?: number } {
  if (!assessments.length) return { gradeGroups: [], finalGrade: undefined };
  const groups = new Map<string, ManualAssessmentRow[]>();
  for (const item of assessments) {
    const label = item.groupLabel || "Geral";
    const list = groups.get(label);
    if (list) list.push(item);
    else groups.set(label, [item]);
  }

  const gradeGroups: CourseGradeGroup[] = [];
  for (const [label, items] of groups) {
    const graded = items.filter((item) => item.grade !== null && Number.isFinite(item.grade));
    let groupAverage: number | undefined;
    if (graded.length) {
      const totalWeight = graded.reduce((sum, item) => sum + (item.weight > 0 ? item.weight : 1), 0);
      const weightedSum = graded.reduce((sum, item) => {
        const scale = item.maxGrade > 0 ? 10 / item.maxGrade : 1;
        return sum + (item.grade as number) * scale * (item.weight > 0 ? item.weight : 1);
      }, 0);
      groupAverage = totalWeight > 0 ? roundGrade(weightedSum / totalWeight) : undefined;
    }
    gradeGroups.push({
      label,
      assessments: items.map((item) => ({
        id: item.id,
        label: item.label,
        grade: item.grade ?? undefined,
        weight: item.weight,
        maxGrade: item.maxGrade,
        dueDate: item.dueDate ?? undefined,
      })),
      finalGrade: groupAverage,
      status: courseStatus,
    });
  }

  const groupFinals = gradeGroups
    .map((group) => group.finalGrade)
    .filter((value): value is number => value !== undefined);
  const finalGrade = groupFinals.length
    ? roundGrade(groupFinals.reduce((sum, v) => sum + v, 0) / groupFinals.length)
    : undefined;

  return { gradeGroups, finalGrade };
}

function formatScheduleSummary(meetings: ScheduleMeeting[], fallbackCode: string): string {
  if (fallbackCode) return fallbackCode;
  return meetings
    .map((meeting) => `${meeting.dayLabel} ${meeting.start}–${meeting.end}`)
    .join(" · ");
}

function statusLabelForCourse(status: string): string {
  switch (status.toUpperCase()) {
    case "APROVADO":
      return "Aprovado";
    case "REPROVADO":
      return "Reprovado";
    case "TRANCADO":
      return "Trancado";
    default:
      return "Cursando";
  }
}

export function buildManualAcademicSnapshot(input: {
  profile?: ManualProfileRow | null;
  courses: ManualCourseRow[];
  meetings: ManualMeetingRow[];
  assessments: ManualAssessmentRow[];
  events: ManualEventRow[];
  complementary: ManualComplementaryRow[];
  officialCalendar?: AcademicEvent[];
  curriculum?: CurriculumComponent[];
  workload?: WorkloadCategory[];
  notices?: AcademicNotice[];
}): AcademicSnapshot {
  const meetingsByCourse = new Map<string, ScheduleMeeting[]>();
  for (const row of input.meetings) {
    const meeting: ScheduleMeeting = {
      id: row.id,
      day: row.day,
      dayLabel: row.dayLabel || dayLabelFromNumber(row.day),
      start: row.startTime,
      end: row.endTime,
      location: row.location ?? undefined,
    };
    const list = meetingsByCourse.get(row.courseId);
    if (list) list.push(meeting);
    else meetingsByCourse.set(row.courseId, [meeting]);
  }

  const assessmentsByCourse = new Map<string, ManualAssessmentRow[]>();
  for (const row of input.assessments) {
    const list = assessmentsByCourse.get(row.courseId);
    if (list) list.push(row);
    else assessmentsByCourse.set(row.courseId, [row]);
  }

  const courses: AcademicCourse[] = input.courses.map((row) => {
    const courseMeetings = (meetingsByCourse.get(row.id) || []).sort(
      (a, b) => a.day - b.day || a.start.localeCompare(b.start),
    );
    const courseAssessments = assessmentsByCourse.get(row.id) || [];
    const { gradeGroups, finalGrade } = computeCourseGradeGroups(courseAssessments, row.status);
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      schedule: formatScheduleSummary(courseMeetings, row.scheduleCode),
      period: row.period,
      status: row.status,
      statusLabel: statusLabelForCourse(row.status),
      hours: row.hours ?? undefined,
      classCode: row.classCode || undefined,
      professor: row.professor ?? undefined,
      startDate: row.startDate ?? undefined,
      endDate: row.endDate ?? undefined,
      grade: finalGrade,
      attendancePercent: row.attendancePercent ?? undefined,
      source: row.source,
      gradeGroups: gradeGroups.length ? gradeGroups : undefined,
      meetings: courseMeetings.length ? courseMeetings : undefined,
    };
  });

  const currentPeriod = input.profile?.currentPeriod
    || courses.find((course) => course.status === "CURSANDO")?.period
    || courses[0]?.period
    || "";

  const completedHours = courses
    .filter((course) => course.status === "APROVADO")
    .reduce((sum, course) => sum + (course.hours || 0), 0);
  const requiredHours = input.profile?.requiredHours ?? undefined;
  const integralizationPercent = requiredHours && requiredHours > 0
    ? Math.min(100, Math.round((completedHours / requiredHours) * 100))
    : undefined;

  const manualEvents: AcademicEvent[] = input.events.map((row) => ({
    id: row.id,
    courseId: row.courseId ?? undefined,
    title: row.title,
    description: row.description,
    startDate: row.startDate,
    endDate: row.endDate,
    source: "Cadastro manual",
    category: (EVENT_CATEGORY_VALUES.includes(row.category as AcademicEventCategory)
      ? row.category
      : "academic") as AcademicEventCategory,
    kind: "calendar",
    courseCode: row.courseCode ?? undefined,
  }));

  const complementaryActivities: ComplementaryActivity[] = input.complementary.map((row) => {
    const status = (["submitted", "approved", "rejected"].includes(row.status)
      ? row.status
      : "approved") as ComplementaryActivityStatus;
    return {
      id: row.id,
      submittedAt: row.submittedAt,
      category: row.category,
      type: row.type,
      description: row.description,
      requestedHours: row.hours,
      approvedHours: status === "approved" ? row.hours : 0,
      status,
      statusLabel: status === "approved" ? "Aprovada" : status === "rejected" ? "Indeferida" : "Em análise",
    };
  });

  return {
    student: {
      name: "",
      course: input.profile?.courseName || "",
      entryPeriod: input.profile?.entryPeriod ?? undefined,
      curriculum: input.profile?.curriculumCode ?? undefined,
    },
    period: currentPeriod,
    pendingActivities: 0,
    activities: [],
    completedHours,
    requiredHours,
    integralizationPercent,
    courses,
    calendarEvents: [...(input.officialCalendar || []), ...manualEvents],
    curriculum: input.curriculum || [],
    workload: input.workload || [],
    complementaryActivities,
    enrollmentRequests: [],
    offeredClasses: [],
    notices: input.notices || [],
  };
}
