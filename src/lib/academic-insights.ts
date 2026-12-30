import type { AcademicCourse, AcademicSnapshot, EnrollmentRequest, ScheduleMeeting } from "@/lib/academic-types";
import { parseScheduleCode, scheduleMeetingLocation } from "./schedule.ts";

export type RiskLevel = "critical" | "attention" | "info";
export type AcademicRisk = {
  id: string;
  level: RiskLevel;
  title: string;
  description: string;
  href: string;
};

export type TimelineClass = {
  course: AcademicCourse;
  meeting: ScheduleMeeting;
  startsAt: Date;
  endsAt: Date;
  dayOffset: number;
};

const currentPattern = /^(MATR|REC|CURSANDO)$/i;
const approvedPattern = /^(APR|APRN|DISP|CUMP|TRANS|INCORP)$/i;

export function isCurrentCourse(course: AcademicCourse, period?: string) {
  return currentPattern.test(course.status) || /matriculad|cursando/i.test(course.status) || (!course.status && Boolean(period) && course.period === period);
}

export function isCompletedCourse(course: AcademicCourse) {
  return approvedPattern.test(course.status) || /aprovad/i.test(course.status);
}

export function parseAcademicDate(value?: string) {
  if (!value) return null;
  const normalized = value.trim();
  const brazilian = normalized.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (brazilian) {
    const [, day, month, year, hour = "23", minute = "59"] = brazilian;
    const date = new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function atTime(reference: Date, dayOffset: number, time: string) {
  const [hours, minutes = 0] = time.split(":").map(Number);
  const date = new Date(reference);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

function completeCourseMeetings(course: AcademicCourse) {
  const saved = course.meetings || [];
  const parsed = parseScheduleCode(course.schedule);
  if (!parsed.length) return saved;
  return parsed.map((meeting) => ({
    ...meeting,
    location: scheduleMeetingLocation(saved, meeting),
  }));
}

function currentScheduleCourses(snapshot: AcademicSnapshot) {
  const period = snapshot.period || snapshot.courses
    .filter((course) => !isCompletedCourse(course))
    .map((course) => course.period)
    .filter(Boolean)
    .sort((first, second) => second.localeCompare(first, "pt-BR", { numeric: true }))[0];
  return snapshot.courses.filter((course) => isCurrentCourse(course, period)
    || (Boolean(period) && course.period === period && !isCompletedCourse(course)));
}

export function upcomingClasses(snapshot: AcademicSnapshot, now = new Date(), limit = 8): TimelineClass[] {
  const current = currentScheduleCourses(snapshot);
  const today = now.getDay();
  return current.flatMap((course) => completeCourseMeetings(course).map((meeting) => {
    let dayOffset = (meeting.day - today + 7) % 7;
    const endsToday = atTime(now, dayOffset, meeting.end);
    if (dayOffset === 0 && endsToday.getTime() < now.getTime()) dayOffset = 7;
    return {
      course,
      meeting,
      startsAt: atTime(now, dayOffset, meeting.start),
      endsAt: atTime(now, dayOffset, meeting.end),
      dayOffset,
    };
  })).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime()).slice(0, limit);
}

export function classesOnDay(snapshot: AcademicSnapshot, day = new Date()): TimelineClass[] {
  const current = currentScheduleCourses(snapshot);
  const weekday = day.getDay();
  return current.flatMap((course) => completeCourseMeetings(course)
    .filter((meeting) => meeting.day === weekday)
    .map((meeting) => ({
      course,
      meeting,
      startsAt: atTime(day, 0, meeting.start),
      endsAt: atTime(day, 0, meeting.end),
      dayOffset: 0,
    })))
    .sort((first, second) => first.startsAt.getTime() - second.startsAt.getTime());
}

export function upcomingActivities(snapshot: AcademicSnapshot, now = new Date()) {
  return snapshot.activities.map((activity) => ({ ...activity, date: parseAcademicDate(activity.dueDate) }))
    .filter((activity) => !activity.date || activity.date.getTime() >= now.getTime() - 24 * 60 * 60 * 1000)
    .sort((a, b) => (a.date?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.date?.getTime() ?? Number.MAX_SAFE_INTEGER));
}

export function scheduleConflicts(requests: EnrollmentRequest[]) {
  const conflicts: Array<{ first: EnrollmentRequest; second: EnrollmentRequest; dayLabel: string; start: string; end: string }> = [];
  for (let firstIndex = 0; firstIndex < requests.length; firstIndex += 1) {
    for (let secondIndex = firstIndex + 1; secondIndex < requests.length; secondIndex += 1) {
      const first = requests[firstIndex];
      const second = requests[secondIndex];
      for (const firstMeeting of first.meetings) {
        const overlap = second.meetings.find((meeting) => meeting.day === firstMeeting.day && meeting.start < firstMeeting.end && meeting.end > firstMeeting.start);
        if (overlap) conflicts.push({ first, second, dayLabel: firstMeeting.dayLabel, start: firstMeeting.start > overlap.start ? firstMeeting.start : overlap.start, end: firstMeeting.end < overlap.end ? firstMeeting.end : overlap.end });
      }
    }
  }
  return conflicts;
}

export function academicRisks(snapshot: AcademicSnapshot, now = new Date()): AcademicRisk[] {
  const risks: AcademicRisk[] = [];
  const active = snapshot.courses.filter((course) => isCurrentCourse(course, snapshot.period));
  for (const course of active) {
    if (course.attendancePercent !== undefined && course.attendancePercent < 75) risks.push({ id: `attendance-critical-${course.code}`, level: "critical", title: `Frequência crítica em ${course.code}`, description: `${course.attendancePercent.toLocaleString("pt-BR")}% de frequência registrada. Confira os lançamentos e procure o docente.`, href: "/app/academico/historico" });
    else if (course.attendancePercent !== undefined && course.attendancePercent < 80) risks.push({ id: `attendance-${course.code}`, level: "attention", title: `Atenção à frequência em ${course.code}`, description: `${course.attendancePercent.toLocaleString("pt-BR")}% de frequência registrada no SIGAA.`, href: "/app/academico/historico" });
    if (course.grade !== undefined && course.grade < 5) risks.push({ id: `grade-${course.code}`, level: "attention", title: `Média abaixo de 5 em ${course.code}`, description: `A média registrada é ${course.grade.toLocaleString("pt-BR", { minimumFractionDigits: 1 })}. Use o simulador para planejar as próximas avaliações.`, href: "/app#simulador" });
  }
  for (const activity of upcomingActivities(snapshot, now)) {
    if (!activity.date) continue;
    const days = Math.ceil((activity.date.getTime() - now.getTime()) / 86_400_000);
    if (days <= 1) risks.push({ id: `activity-${activity.course}-${activity.title}`, level: days < 0 ? "critical" : "attention", title: days < 0 ? "Prazo possivelmente vencido" : "Atividade vence em breve", description: `${activity.title}${activity.course ? ` · ${activity.course}` : ""} · ${activity.dueDate}`, href: "/app/calendario" });
  }
  const rejected = snapshot.enrollmentRequests.filter((request) => /indeferid|rejeitad|cancelad/i.test(request.status));
  if (rejected.length) risks.push({ id: "enrollment-rejected", level: "critical", title: `${rejected.length} solicitação(ões) não aprovada(s)`, description: "Abra a matrícula para conferir a situação informada pelo SIGAA.", href: "/app/matricula" });
  const conflicts = scheduleConflicts(snapshot.enrollmentRequests);
  if (conflicts.length) risks.push({ id: "enrollment-conflicts", level: "attention", title: `${conflicts.length} conflito(s) de horário`, description: "Há sobreposição entre disciplinas da prévia de matrícula.", href: "/app/matricula" });
  if (!risks.length) risks.push({ id: "all-good", level: "info", title: "Nenhum risco imediato identificado", description: "Notas, frequência, prazos e matrícula estão sem alertas com os dados disponíveis.", href: "/app/academico/historico" });
  return risks.sort((a, b) => ({ critical: 0, attention: 1, info: 2 }[a.level] - { critical: 0, attention: 1, info: 2 }[b.level]));
}
