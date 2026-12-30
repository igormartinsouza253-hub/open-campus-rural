import type { AcademicCourse, AcademicSnapshot } from "@/lib/academic-types";
import { sanitizeCourseLearningContent } from "./course-learning-content.ts";
import { mergeScheduleMeetings, scheduleMeetingLocation } from "./schedule.ts";

function normalizedClassCode(value?: string) {
  return (value || "").trim().replace(/^0+/, "") || "0";
}

function courseKey(course: AcademicCourse) {
  return `${course.period}|${course.code.replace(/[.]\d$/, "")}|${normalizedClassCode(course.classCode)}`.toLocaleLowerCase("pt-BR");
}

function uniqueById<T extends { id: string }>(values: T[] = []) {
  return [...new Map(values.map((value) => [value.id, value])).values()];
}

function isCompletedOrRejected(course: AcademicCourse) {
  return /^(APR|APRN|DISP|CUMP|TRANS|INCORP|CANC|TRANC|REP)/i.test(course.status)
    || /aprovad|conclu|cancelad|trancad|reprovad|indeferid/i.test(course.status);
}

export function inferCurrentAcademicPeriod(snapshot: Pick<AcademicSnapshot, "period" | "courses">) {
  if (snapshot.period) return snapshot.period;
  return snapshot.courses
    .filter((course) => !isCompletedOrRejected(course))
    .map((course) => course.period)
    .filter(Boolean)
    .sort((first, second) => second.localeCompare(first, "pt-BR", { numeric: true }))[0] || "";
}

function mergeCourses(first: AcademicCourse, second: AcademicCourse): AcademicCourse {
  const firstCurrent = /^(MATR|REC|CURSANDO)$/i.test(first.status) || /matriculad|cursando/i.test(first.status);
  const secondCurrent = /^(MATR|REC|CURSANDO)$/i.test(second.status) || /matriculad|cursando/i.test(second.status);
  const preferred = secondCurrent && !firstCurrent ? second : first;
  const fallback = preferred === first ? second : first;
  return {
    ...fallback,
    ...preferred,
    professor: preferred.professor || fallback.professor,
    plan: preferred.plan || fallback.plan,
    topics: uniqueById([...(preferred.topics || []), ...(fallback.topics || [])]),
    materials: uniqueById([...(preferred.materials || []), ...(fallback.materials || [])]),
    participants: uniqueById((preferred.participants?.length || 0) >= (fallback.participants?.length || 0) ? preferred.participants : fallback.participants),
    forums: uniqueById([...(preferred.forums || []), ...(fallback.forums || [])]),
    meetings: mergeScheduleMeetings([...(preferred.meetings || []), ...(fallback.meetings || [])]),
  };
}

export function normalizeAcademicSnapshot(snapshot: AcademicSnapshot): AcademicSnapshot {
  const courses = new Map<string, AcademicCourse>();
  for (const rawCourse of snapshot.courses || []) {
    const course = sanitizeCourseLearningContent(rawCourse);
    const key = courseKey(course);
    courses.set(key, courses.has(key) ? mergeCourses(courses.get(key)!, course) : course);
  }
  const period = inferCurrentAcademicPeriod({ period: snapshot.period, courses: [...courses.values()] });
  const scheduleSources = [...(snapshot.enrollmentRequests || []), ...(snapshot.offeredClasses || [])];
  const normalizedCourses = [...courses.values()].map((course) => {
    const matchingSources = course.period === period ? scheduleSources.filter((source) => source.code === course.code
      && (!source.classCode || !course.classCode || normalizedClassCode(source.classCode) === normalizedClassCode(course.classCode))) : [];
    const sourceMeetings = matchingSources.flatMap((source) => source.meetings || []);
    const fallbackLocation = matchingSources.find((source) => source.location)?.location;
    const baseMeetings = mergeScheduleMeetings([...(course.meetings || []), ...sourceMeetings]);
    const meetings = baseMeetings.map((meeting) => ({
      ...meeting,
      location: scheduleMeetingLocation(sourceMeetings, meeting) || meeting.location || fallbackLocation,
    }));
    const enrichedCourse = { ...course, meetings };
    const currentPeriodCourse = !snapshot.enrollmentOpen && Boolean(period) && course.period === period;
    const completedOrRejected = isCompletedOrRejected(course);
    if (!currentPeriodCourse || completedOrRejected) return enrichedCourse;
    return { ...enrichedCourse, status: "MATR", statusLabel: "Cursando" };
  });
  return { ...snapshot, period, courses: normalizedCourses };
}
