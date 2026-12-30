import type { AcademicActivity, AcademicCourse, AcademicNotice, AcademicSnapshot, CourseParticipant, CoursePlan, CourseTopic } from "@/lib/academic-types";
import type { ScheduleMeeting } from "@/lib/academic-types";
import { courseColorIndex } from "./course-colors.ts";

const currentPattern = /^(MATR|REC|CURSANDO)$/i;
const completedPattern = /^(APR|APRN|DISP|CUMP|TRANS|INCORP)$/i;

function normalized(value?: string) {
  return (value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase();
}

function slugPart(value?: string) {
  return normalized(value) || "na";
}

export function courseRoomId(course: AcademicCourse) {
  return [course.period, course.code, course.classCode].map(slugPart).join("-");
}

export function findCourseByRoomId(courses: AcademicCourse[], roomId: string) {
  return courses.find((course) => courseRoomId(course) === roomId);
}

export function isCurrentCourse(course: AcademicCourse, currentPeriod?: string) {
  return currentPattern.test(course.status)
    || /matriculad|cursando|em andamento/i.test(course.status)
    || (!course.status && Boolean(currentPeriod) && course.period === currentPeriod);
}

export function isCompletedCourse(course: AcademicCourse) {
  return completedPattern.test(course.status) || /aprovad|conclu/i.test(course.status);
}

function personNameTokens(value?: string) {
  const ignored = new Set(["dr", "dra", "prof", "profa", "professor", "professora", "dep", "departamento", "instituto"]);
  return (value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .match(/[a-z]{2,}/g)
    ?.filter((token) => !ignored.has(token)) || [];
}

export function courseParticipantRole(participant: CourseParticipant, course: AcademicCourse) {
  const professorTokens = personNameTokens(course.professor);
  const participantTokens = new Set(personNameTokens(participant.name));
  if (
    professorTokens.length >= 2
    && professorTokens.every((token) => participantTokens.has(token))
  ) {
    return "Docente";
  }
  return participant.role || "Participante";
}

export function coursePlanFromProgram(topics?: CourseTopic[]): CoursePlan | undefined {
  if (!topics?.length) return undefined;
  return {
    source: "class-program",
    content: topics.map((topic, index) => {
      const dates = topic.startDate
        ? ` (${topic.startDate}${topic.endDate && topic.endDate !== topic.startDate ? ` – ${topic.endDate}` : ""})`
        : "";
      return `${index + 1}. ${topic.title}${dates}${topic.description ? ` — ${topic.description}` : ""}`;
    }).join("\n"),
  };
}

export function effectiveCoursePlan(course: AcademicCourse) {
  return course.plan || coursePlanFromProgram(course.topics);
}

function addCoursePlanValue(plan: CoursePlan, label: string, value: string) {
  const normalizedLabel = label.replace(/:$/, "").trim();
  const normalizedValue = value.trim();
  if (!normalizedValue) return false;
  if (/ementa/i.test(normalizedLabel)) plan.syllabus = normalizedValue;
  else if (/objetiv/i.test(normalizedLabel)) plan.objectives = `${plan.objectives || ""} ${normalizedValue}`.trim();
  else if (/conte[uú]do program[aá]tico|^conte[uú]do$/i.test(normalizedLabel)) plan.content = `${plan.content || ""} ${normalizedValue}`.trim();
  else if (/metodolog|procedimentos? de ensino/i.test(normalizedLabel)) plan.methodology = normalizedValue;
  else if (/avalia|verifica.*aprendizagem/i.test(normalizedLabel)) plan.assessment = normalizedValue;
  else if (/refer[eê]n|bibliograf/i.test(normalizedLabel)) {
    plan.references = normalizedValue.split(/\s*(?:\n|;|•)\s*/).filter(Boolean);
  } else if (/^(livro|artigo|site|outro)$/i.test(normalizedLabel)) {
    plan.references = [...(plan.references || []), normalizedValue];
  } else return false;
  return true;
}

export function coursePlanFromRows(rows: string[][]): CoursePlan | undefined {
  const plan: CoursePlan = {};
  let pendingLabel: string | undefined;
  for (const cells of rows) {
    if (!cells.length) continue;
    if (cells.length === 1) {
      const value = cells[0].trim();
      if (/^(ementa|objetivos?|conte[uú]do(?: program[aá]tico)?|metodologia|avalia[cç][aã]o|refer[eê]ncias?|bibliografia):?$/i.test(value)) {
        pendingLabel = value;
        continue;
      }
      const inline = value.match(/^([^:]{2,50}):\s+(.+)$/);
      if (inline && addCoursePlanValue(plan, inline[1], inline[2])) {
        pendingLabel = undefined;
        continue;
      }
      if (pendingLabel && addCoursePlanValue(plan, pendingLabel, value)) {
        pendingLabel = undefined;
      }
      continue;
    }
    if (addCoursePlanValue(plan, cells[0], cells.slice(1).join(" "))) {
      pendingLabel = undefined;
    }
  }
  return Object.values(plan).some((value) => Array.isArray(value) ? value.length : Boolean(value))
    ? plan
    : undefined;
}

export function courseTopicsFromProgramContent(content?: string): CourseTopic[] {
  const normalizedContent = content?.replace(/\s+/g, " ").trim();
  if (!normalizedContent) return [];
  const romanSection = /(?=\b(?:VIII|VII|VI|IV|IX|III|II|V|X|I)\s*[-–])/g;
  const sections = normalizedContent.split(romanSection).map((section) => section.trim()).filter(Boolean);
  return sections.map((section, index) => {
    const heading = section.match(/^((?:VIII|VII|VI|IV|IX|III|II|V|X|I)\s*[-–]\s*.*?)(?=\s+\d+(?:\.\d+)*[.)]?\s)/i);
    const title = (heading?.[1] || (sections.length === 1 ? "Conteúdo programático" : section.slice(0, 120))).trim();
    const description = heading ? section.slice(heading[1].length).trim() : section;
    return {
      id: `program-${index + 1}-${normalized(title).slice(0, 48)}`,
      title,
      description: description && description !== title ? description : undefined,
    };
  });
}

export function activityBelongsToCourse(activity: AcademicActivity, course: AcademicCourse) {
  if (activity.courseCode && normalized(activity.courseCode) === normalized(course.code)) {
    return !activity.period || !course.period || activity.period === course.period;
  }
  const reference = normalized(activity.course);
  if (!reference) return false;
  const code = normalized(course.code);
  const name = normalized(course.name);
  return reference.includes(code) || code.includes(reference) || reference.includes(name) || name.includes(reference);
}

export function noticeBelongsToCourse(notice: AcademicNotice, course: AcademicCourse) {
  if (notice.courseCode && normalized(notice.courseCode) === normalized(course.code)) {
    return !notice.period || !course.period || notice.period === course.period;
  }
  const source = normalized(`${notice.courseName || ""} ${notice.title}`);
  return Boolean(source) && (source.includes(normalized(course.code)) || source.includes(normalized(course.name)));
}

export function courseActivities(snapshot: AcademicSnapshot, course: AcademicCourse) {
  return snapshot.activities.filter((activity) => activityBelongsToCourse(activity, course));
}

export function courseNotices(snapshot: AcademicSnapshot, course: AcademicCourse) {
  return snapshot.notices.filter((notice) => noticeBelongsToCourse(notice, course));
}

export function parseAcademicDate(value?: string) {
  if (!value) return null;
  const brazilian = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (brazilian) {
    const date = new Date(Number(brazilian[3]), Number(brazilian[2]) - 1, Number(brazilian[1]), 23, 59, 59);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function sortedCourseActivities(activities: AcademicActivity[]) {
  return [...activities].sort((a, b) => {
    const aTime = parseAcademicDate(a.dueDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const bTime = parseAcademicDate(b.dueDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });
}

export function nextCourseActivity(activities: AcademicActivity[], now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return sortedCourseActivities(activities).find((activity) => {
    const date = parseAcademicDate(activity.dueDate);
    return !date || date.getTime() >= start;
  });
}

function meetingTime(value: string) {
  const match = value.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return { hours, minutes };
}

function courseBoundary(value?: string) {
  if (!value) return null;
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
  return Number.isNaN(date.getTime()) ? null : date;
}

export type UpcomingCourseMeeting = {
  meeting: ScheduleMeeting;
  startsAt: Date;
  endsAt: Date;
  ongoing: boolean;
  daysUntil: number;
};

export function nextCourseMeeting(course: AcademicCourse, now = new Date()): UpcomingCourseMeeting | null {
  const courseStart = courseBoundary(course.startDate);
  const courseEnd = courseBoundary(course.endDate);
  if (courseEnd) {
    courseEnd.setHours(23, 59, 59, 999);
    if (now.getTime() > courseEnd.getTime()) return null;
  }
  const reference = courseStart && courseStart.getTime() > now.getTime() ? courseStart : now;
  const candidates = (course.meetings || []).flatMap((meeting) => {
    const start = meetingTime(meeting.start);
    const end = meetingTime(meeting.end);
    if (!start || !end || meeting.day < 0 || meeting.day > 6) return [];

    let daysFromReference = (meeting.day - reference.getDay() + 7) % 7;
    const startsAt = new Date(reference);
    startsAt.setHours(start.hours, start.minutes, 0, 0);
    startsAt.setDate(startsAt.getDate() + daysFromReference);
    const endsAt = new Date(reference);
    endsAt.setHours(end.hours, end.minutes, 0, 0);
    endsAt.setDate(endsAt.getDate() + daysFromReference);

    if (reference === now && daysFromReference === 0 && endsAt.getTime() <= now.getTime()) {
      daysFromReference = 7;
      startsAt.setDate(startsAt.getDate() + 7);
      endsAt.setDate(endsAt.getDate() + 7);
    }
    if (courseEnd && startsAt.getTime() > courseEnd.getTime()) return [];

    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const meetingDay = new Date(startsAt.getFullYear(), startsAt.getMonth(), startsAt.getDate());
    const daysUntil = Math.round((meetingDay.getTime() - today.getTime()) / 86_400_000);

    return [{
      meeting,
      startsAt,
      endsAt,
      ongoing: reference === now && daysUntil === 0 && startsAt.getTime() <= now.getTime() && endsAt.getTime() > now.getTime(),
      daysUntil,
    }];
  });

  return candidates.sort((first, second) => first.startsAt.getTime() - second.startsAt.getTime())[0] || null;
}

export function upcomingMeetingLabel(upcoming: UpcomingCourseMeeting | null) {
  if (!upcoming) return "A confirmar";
  if (upcoming.ongoing) return `Agora, até ${upcoming.meeting.end}`;
  if (upcoming.daysUntil === 0) return `Hoje, ${upcoming.meeting.start}`;
  if (upcoming.daysUntil === 1) return `Amanhã, ${upcoming.meeting.start}`;
  if (upcoming.daysUntil > 6) {
    const date = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(upcoming.startsAt);
    return `${date}, ${upcoming.meeting.start}`;
  }
  return `${upcoming.meeting.dayLabel}, ${upcoming.meeting.start}`;
}

export function daysUntilAcademicDate(value?: string, now = new Date()) {
  const date = parseAcademicDate(value);
  if (!date) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.ceil((target.getTime() - today.getTime()) / 86_400_000);
}

export function courseAccentIndex(course: AcademicCourse) {
  return courseColorIndex(course);
}
