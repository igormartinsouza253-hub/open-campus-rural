import type { AcademicSnapshot, ScheduleMeeting } from "@/lib/academic-types";
import { isCompletedCourse, isCurrentCourse, parseAcademicDate } from "@/lib/academic-insights";

export type PeriodPerformance = { period: string; average?: number; completed: number; attempted: number; hours: number };
export type WeekDayOverview = { date: Date; label: string; classes: Array<{ code: string; name: string; meeting: ScheduleMeeting }>; activities: string[]; events: string[] };
export type CompletionEstimate = { remainingHours: number; semesters?: number; expectedPeriod?: string; officialPeriod?: string; averageHoursPerPeriod?: number };

function normalizedPeriod(value: string) {
  const match = value.match(/(\d{4})[.\/-]([12])/);
  return match ? `${match[1]}.${match[2]}` : value;
}

function nextPeriod(value: string, amount: number) {
  const match = normalizedPeriod(value).match(/(\d{4})[.]([12])/);
  if (!match) return undefined;
  let year = Number(match[1]);
  let semester = Number(match[2]);
  for (let index = 0; index < amount; index += 1) {
    if (semester === 1) semester = 2;
    else { semester = 1; year += 1; }
  }
  return `${year}.${semester}`;
}

export function performanceByPeriod(snapshot: AcademicSnapshot): PeriodPerformance[] {
  const groups = new Map<string, typeof snapshot.courses>();
  for (const course of snapshot.courses) {
    if (!course.period) continue;
    const period = normalizedPeriod(course.period);
    groups.set(period, [...(groups.get(period) || []), course]);
  }
  return [...groups].map(([period, courses]) => {
    const completed = courses.filter(isCompletedCourse);
    const grades = completed.map((course) => course.grade).filter((grade): grade is number => grade !== undefined);
    return {
      period,
      average: grades.length ? grades.reduce((sum, grade) => sum + grade, 0) / grades.length : undefined,
      completed: completed.length,
      attempted: courses.length,
      hours: completed.reduce((sum, course) => sum + (course.hours || 0), 0),
    };
  }).sort((a, b) => a.period.localeCompare(b.period, "pt-BR", { numeric: true })).slice(-8);
}

export function weekOverview(snapshot: AcademicSnapshot, now = new Date()): WeekDayOverview[] {
  const active = snapshot.courses.filter((course) => isCurrentCourse(course, snapshot.period));
  const activities = snapshot.activities.map((activity) => ({ ...activity, date: parseAcademicDate(activity.dueDate) }));
  const events = snapshot.calendarEvents.map((event) => ({ ...event, start: parseAcademicDate(event.startDate), end: parseAcademicDate(event.endDate) }));
  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(now);
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + offset);
    const sameDay = (value: Date | null) => value && value.getFullYear() === date.getFullYear() && value.getMonth() === date.getMonth() && value.getDate() === date.getDate();
    const classes = active.flatMap((course) => (course.meetings || []).filter((meeting) => meeting.day === date.getDay()).map((meeting) => ({ code: course.code, name: course.name, meeting }))).sort((a, b) => a.meeting.start.localeCompare(b.meeting.start));
    return {
      date,
      label: offset === 0 ? "Hoje" : offset === 1 ? "Amanhã" : new Intl.DateTimeFormat("pt-BR", { weekday: "short" }).format(date).replace(".", ""),
      classes,
      activities: activities.filter((activity) => sameDay(activity.date)).map((activity) => activity.title),
      events: events.filter((event) => event.start && event.end && date >= new Date(event.start.getFullYear(), event.start.getMonth(), event.start.getDate()) && date <= new Date(event.end.getFullYear(), event.end.getMonth(), event.end.getDate(), 23, 59)).map((event) => event.title),
    };
  });
}

export function estimateCompletion(snapshot: AcademicSnapshot): CompletionEstimate {
  const completedHours = snapshot.completedHours ?? snapshot.courses.filter(isCompletedCourse).reduce((sum, course) => sum + (course.hours || 0), 0);
  const requiredHours = snapshot.requiredHours;
  const remainingHours = requiredHours ? Math.max(0, requiredHours - completedHours) : 0;
  const officialPeriod = snapshot.student.standardCompletion ? normalizedPeriod(snapshot.student.standardCompletion) : undefined;
  const performance = performanceByPeriod(snapshot).filter((period) => period.hours > 0);
  const averageHoursPerPeriod = performance.length ? Math.round(performance.reduce((sum, period) => sum + period.hours, 0) / performance.length) : undefined;
  if (!requiredHours || !averageHoursPerPeriod) return { remainingHours, averageHoursPerPeriod, officialPeriod };
  const semesters = Math.ceil(remainingHours / averageHoursPerPeriod);
  const basePeriod = normalizedPeriod(snapshot.period || performance.at(-1)?.period || "");
  return { remainingHours, semesters, expectedPeriod: nextPeriod(basePeriod, semesters), officialPeriod, averageHoursPerPeriod };
}

export function curriculumLeverage(snapshot: AcademicSnapshot) {
  const pending = snapshot.curriculum.filter((component) => !component.completed);
  return pending.map((component) => ({
    ...component,
    unlocks: pending.filter((candidate) => candidate.prerequisites?.includes(component.code)).length,
  })).filter((component) => component.unlocks > 0).sort((a, b) => b.unlocks - a.unlocks || a.period.localeCompare(b.period, "pt-BR", { numeric: true })).slice(0, 5);
}
