"use client";

import { useMemo, useState } from "react";
import { CalendarRange, Clock3, Info, MapPin } from "lucide-react";
import { useAcademic } from "@/components/academic-provider";
import { LoadingGrid } from "@/components/loading-grid";
import { CreateCourseDialog } from "@/components/manual-course-dialog";
import { PageHeading } from "@/components/page-heading";
import { ScheduleGrid, scheduleColor, type ScheduleEntry } from "@/components/schedule-grid";
import { courseTitle, parseScheduleCode, scheduleMeetingLocation } from "@/lib/schedule";
import { isCurrentCourse } from "@/lib/academic-insights";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

function ScheduleSummary({
  selectedPeriod,
  entries,
  meetings,
  options,
  onPeriodChange,
}: {
  selectedPeriod: string;
  entries: ScheduleEntry[];
  meetings: number;
  options: string[];
  onPeriodChange: (value: string) => void;
}) {
  return <div className="w-full rounded-3xl border bg-card/75 p-4 shadow-sm sm:w-[32rem]">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3"><Info className="mt-0.5 size-5 shrink-0 text-primary" /><div className="min-w-0"><p className="font-semibold">{selectedPeriod ? `Grade de ${selectedPeriod}` : "Grade de horários"}</p><p className="mt-0.5 text-xs leading-5 text-muted-foreground">Horários cadastrados manualmente por disciplina.</p></div></div>
      <div className="flex items-center gap-2">
        {options.length > 0 && <Select value={selectedPeriod} onValueChange={(value) => onPeriodChange(value || "")}><SelectTrigger className="!h-10 w-full shrink-0 rounded-xl px-3 sm:w-36"><CalendarRange /><SelectValue placeholder="Período" /></SelectTrigger><SelectContent align="end">{options.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select>}
        <CreateCourseDialog defaultPeriod={selectedPeriod || "2026.1"} triggerLabel="Nova" triggerVariant="outline" />
      </div>
    </div>
    <div className="mt-3 flex flex-wrap gap-2 border-t pt-3"><Badge variant="secondary">{entries.length} disciplinas</Badge><Badge variant="outline">{meetings} encontros</Badge></div>
  </div>;
}

export default function SchedulePage() {
  const { snapshot, loading } = useAcademic();
  const options = useMemo(
    () => [...new Set((snapshot?.courses.map((course) => course.period) || []).filter(Boolean))].sort((a, b) => b.localeCompare(a)),
    [snapshot],
  );
  const [period, setPeriod] = useState("");
  const selectedPeriod = period || snapshot?.period || options[0] || "";
  const sourceEntries = (snapshot?.courses || [])
    .filter((course) => (!selectedPeriod || course.period === selectedPeriod) && (selectedPeriod !== snapshot?.period || isCurrentCourse(course, snapshot.period)))
    .map((course) => ({
      period: course.period,
      code: course.code,
      name: course.name,
      classCode: course.classCode,
      status: course.statusLabel || course.status,
      scheduleCode: course.schedule,
      professor: course.professor,
      hours: course.hours,
      meetings: course.meetings || [],
    }));
  const entries: ScheduleEntry[] = sourceEntries.map((entry) => {
    const parsed = parseScheduleCode(entry.scheduleCode);
    const meetingsFromCode = parsed.length ? parsed : entry.meetings;
    const meetings = meetingsFromCode.filter((meeting) => meeting.day >= 1 && meeting.day <= 5).map((meeting) => ({
      ...meeting,
      location: scheduleMeetingLocation(entry.meetings, meeting),
    }));
    return { ...entry, meetings };
  });
  const meetings = entries.reduce((total, entry) => total + entry.meetings.length, 0);
  const summary = <ScheduleSummary selectedPeriod={selectedPeriod} entries={entries} meetings={meetings} options={options} onPeriodChange={setPeriod} />;

  return <div>
    <PageHeading eyebrow="Organização acadêmica" title="Grade de horários" description="Visualize seus encontros semanais e adicione novas disciplinas quando precisar." compactOnMobile action={!loading && <div className="hidden sm:block">{summary}</div>} />
    {loading ? <LoadingGrid /> : <>
      <ScheduleGrid entries={entries} />
      {entries.length > 0 && <section className="mt-8 hidden gap-3 md:grid md:grid-cols-2 xl:grid-cols-3">{entries.map((entry) => <Card key={`${entry.code}-${entry.classCode || "sem-turma"}`} className="min-w-0 rounded-3xl"><CardContent className="min-w-0 p-4 sm:p-5"><div className="flex min-w-0 items-start gap-3"><span aria-hidden="true" className={`mt-1.5 size-3 shrink-0 rounded-full ${scheduleColor(entry).dot}`} /><div className="min-w-0 flex-1"><h2 className="break-words text-lg font-semibold leading-6">{courseTitle(entry.name)}</h2><p className="mt-1 text-sm font-medium text-primary">{entry.code}</p></div></div><div className="mt-3 flex flex-wrap gap-2">{entry.classCode && <Badge variant="outline">Turma {entry.classCode}</Badge>}{entry.scheduleCode && <Badge variant="outline">{entry.scheduleCode}</Badge>}{entry.status && <Badge variant="secondary" className="max-w-full">{entry.status}</Badge>}</div><div className="mt-4 grid gap-2.5 text-sm text-muted-foreground">{entry.meetings.map((meeting) => <div key={`${meeting.day}-${meeting.start}-${meeting.end}`} className="grid min-w-0 grid-cols-[1rem_1fr] gap-2"><Clock3 className="mt-0.5 size-4 shrink-0" /><div className="min-w-0"><p>{meeting.dayLabel}, {meeting.start}–{meeting.end}</p>{meeting.location && <p title={meeting.location} className="mt-1 flex min-w-0 items-start gap-1 text-xs leading-5"><MapPin className="mt-0.5 size-3 shrink-0" /><span className="line-clamp-2 break-words">{meeting.location}</span></p>}</div></div>)}</div></CardContent></Card>)}</section>}
      <div className="mt-6 sm:hidden">{summary}</div>
    </>}
  </div>;
}
