"use client";

import { CalendarDays } from "lucide-react";
import { useAcademic } from "@/components/academic-provider";
import { CalendarView } from "@/components/calendar-view";
import { LoadingGrid } from "@/components/loading-grid";
import { Badge } from "@/components/ui/badge";
import type { AcademicEvent, AcademicEventCategory } from "@/lib/academic-types";
import { isCurrentCourse } from "@/lib/course-room";

function activityCategory(kind: "assignment" | "quiz" | "assessment" | "other" | undefined, title: string): AcademicEventCategory {
  if (kind === "assessment" || kind === "quiz" || /prova|avalia[cç][aã]o|exame|teste/i.test(title)) return "exam";
  if (kind === "assignment" || /trabalho|semin[aá]rio|projeto/i.test(title)) return "assignment";
  return "activity";
}

export default function CalendarPage() {
  const { snapshot, loading } = useAcademic();
  const courses = (snapshot?.courses || [])
    .filter((course) => course.period === snapshot?.period && isCurrentCourse(course, snapshot?.period))
    .map((course) => ({ id: course.id, code: course.code, name: course.name, classCode: course.classCode }));
  const events: AcademicEvent[] = snapshot ? [
    ...snapshot.calendarEvents.filter((event) => event.kind !== "activity"),
    ...snapshot.activities.filter((activity) => activity.dueDate).map((activity) => ({
      title: activity.title,
      description: activity.description || `${activity.kind === "assessment" || activity.kind === "quiz" ? "Avaliação" : activity.kind === "assignment" ? "Trabalho" : "Atividade"} cadastrada na disciplina.`,
      startDate: activity.dueDate.split(/\s+/)[0]!,
      endDate: activity.dueDate.split(/\s+/)[0]!,
      source: activity.course || activity.courseCode || "Disciplina",
      category: activityCategory(activity.kind, activity.title),
      kind: "activity" as const,
      courseCode: activity.courseCode,
      courseName: activity.course.replace(/^\s*[^·]+·\s*/, "") || undefined,
    })),
  ] : [];

  return <div className="lg:flex lg:h-full lg:min-h-0 lg:flex-col lg:overflow-hidden">
    <header className="mb-4 flex shrink-0 items-end justify-between gap-4">
      <div><p className="mb-1 text-sm font-semibold text-primary">Agenda acadêmica</p><h1 className="text-2xl font-semibold tracking-[-0.035em] sm:text-3xl">Calendário</h1><p className="mt-1 text-sm text-muted-foreground">Datas acadêmicas, planejamento das turmas e seus eventos em uma única visão.</p></div>
      <Badge variant="outline" className="hidden gap-2 sm:inline-flex"><CalendarDays className="size-4" />{events.length} eventos</Badge>
    </header>
    {loading ? <LoadingGrid /> : <CalendarView events={events} courses={courses} />}
  </div>;
}
