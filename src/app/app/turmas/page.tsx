"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Gauge,
  GraduationCap,
  Megaphone,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import type { AcademicCourse, AcademicNotice } from "@/lib/academic-types";
import {
  courseActivities,
  courseNotices,
  courseRoomId,
  daysUntilAcademicDate,
  isCompletedCourse,
  isCurrentCourse,
  nextCourseActivity,
  nextCourseMeeting,
  noticeBelongsToCourse,
  upcomingMeetingLabel,
} from "@/lib/course-room";
import { courseColor } from "@/lib/course-colors";
import { compactCampusClassroomLabel } from "@/lib/campus-locations";
import { useAcademic } from "@/components/academic-provider";
import { AcademicLoadError } from "@/components/academic-load-error";
import { CreateCourseDialog } from "@/components/manual-course-dialog";
import { GradeSimulator } from "@/components/grade-simulator";
import { LoadingGrid } from "@/components/loading-grid";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function formatGrade(value?: number) {
  return value === undefined ? "—" : value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

function displayCourseName(value: string) {
  const minorWords = new Set(["a", "à", "as", "de", "da", "das", "do", "dos", "e", "em", "para"]);
  return value.toLocaleLowerCase("pt-BR").split(/\s+/).map((word, index) => {
    if (/^(?:i|ii|iii|iv|v|vi|vii|viii|ix|x)$/i.test(word)) return word.toUpperCase();
    if (index > 0 && minorWords.has(word)) return word;
    return word.charAt(0).toLocaleUpperCase("pt-BR") + word.slice(1);
  }).join(" ");
}

function deadlineLabel(value?: string) {
  const days = daysUntilAcademicDate(value);
  if (days === null) return value || "Prazo não informado";
  if (days < 0) return "Prazo encerrado";
  if (days === 0) return "Vence hoje";
  if (days === 1) return "Vence amanhã";
  return `Vence em ${days} dias`;
}

function CourseRoomCard({ course }: { course: AcademicCourse }) {
  const { snapshot } = useAcademic();
  if (!snapshot) return null;
  const accent = courseColor(course);
  const activities = courseActivities(snapshot, course);
  const notices = courseNotices(snapshot, course);
  const nextActivity = nextCourseActivity(activities);
  const unread = notices.filter((notice) => !notice.readAt && !notice.archived).length;
  const upcomingMeeting = nextCourseMeeting(course);
  const location = compactCampusClassroomLabel(upcomingMeeting?.meeting.location);
  const healthy = !nextActivity && unread === 0;

  return (
    <Link
      href={`/app/academico/turmas/${courseRoomId(course)}`}
      className={`group relative flex min-h-[11.25rem] flex-col overflow-hidden rounded-[1.35rem] border bg-card p-3.5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:min-h-[12.5rem] sm:rounded-[1.6rem] sm:p-5 ${accent.hover}`}
    >
      <span className={`absolute inset-y-0 left-0 w-1 ${accent.bar}`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={accent.badge}>{course.code}</Badge>
            {course.classCode && <span className="text-[11px] font-medium text-muted-foreground">Turma {course.classCode}</span>}
          </div>
          <h2 className="mt-2.5 line-clamp-2 text-[15px] font-semibold leading-5 tracking-[-.015em] sm:line-clamp-1">{displayCourseName(course.name)}</h2>
          <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{course.professor || "Docente não informado"}</p>
        </div>
        <span className={`mt-0.5 size-2.5 shrink-0 rounded-full ${accent.bar}`} aria-hidden="true" />
      </div>

      <div className="mt-3.5 grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:mt-4">
        <div className="min-w-0 rounded-2xl bg-muted/50 px-3 py-2.5">
          <p className="text-[10px] font-medium uppercase tracking-[.08em] text-muted-foreground">Próxima aula</p>
          <div className="mt-1.5 flex min-w-0 items-center gap-2 text-xs">
            <strong className="shrink-0">{upcomingMeetingLabel(upcomingMeeting)}</strong>
            <span className="min-w-0 truncate text-muted-foreground"><MapPin className="mr-1 inline size-3" />{location}</span>
          </div>
        </div>
        {nextActivity ? <div className="max-w-44 rounded-2xl bg-amber-500/[0.09] px-3 py-2.5"><p className="text-[10px] font-medium uppercase tracking-[.08em] text-amber-700 dark:text-amber-300">Próxima entrega</p><p className="mt-1.5 truncate text-xs font-semibold">{nextActivity.title}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{deadlineLabel(nextActivity.dueDate)}</p></div> : <span className="flex items-center gap-1.5 self-stretch rounded-2xl bg-primary/[0.07] px-3 text-[11px] font-medium text-primary"><CheckCircle2 className="size-3.5" />Em dia</span>}
      </div>

      <div className="mt-auto flex items-center justify-between border-t pt-3 text-[11px] text-muted-foreground">
        <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          {course.attendancePercent !== undefined && <span className="flex items-center gap-1"><Gauge className="size-3" />{course.attendancePercent.toLocaleString("pt-BR")}%</span>}
          {course.grade !== undefined && <span className="flex items-center gap-1"><GraduationCap className="size-3" />Média {formatGrade(course.grade)}</span>}
          {unread > 0 && <span className="flex items-center gap-1 font-medium text-sky-700 dark:text-sky-300"><Bell className="size-3" />{unread} novo{unread > 1 ? "s" : ""}</span>}
          {healthy && course.attendancePercent === undefined && course.grade === undefined && <span className="flex items-center gap-1"><CheckCircle2 className="size-3" />Sem pendências ou avisos</span>}
        </span>
        <span className="ml-3 flex shrink-0 items-center gap-1 font-semibold text-primary">Abrir painel<ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" /></span>
      </div>
    </Link>
  );
}

function HistoricalCourseCard({ course }: { course: AcademicCourse }) {
  return (
    <Link href={`/app/academico/turmas/${courseRoomId(course)}`} className="group flex min-h-32 items-start gap-4 rounded-3xl border bg-card/75 p-4 transition hover:border-primary/30 hover:bg-card">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><CheckCircle2 className="size-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2"><Badge variant="outline">{course.code}</Badge><span className="text-xs text-muted-foreground">{course.period}</span></span>
        <span className="mt-2 block font-semibold leading-6">{course.name}</span>
        <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>Média {formatGrade(course.grade)}</span>
          {course.hours && <span>{course.hours}h</span>}
          {course.status && <span>{course.statusLabel || course.status}</span>}
        </span>
      </span>
      <ArrowRight className="mt-3 size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
    </Link>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-3xl border border-dashed p-8 text-center">
      <BookOpen className="mx-auto size-7 text-muted-foreground" />
      <h2 className="mt-3 font-semibold">{title}</h2>
      <p className="mx-auto mt-1 max-w-lg text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}

function noticeTimeLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Horário não informado";
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  return new Intl.DateTimeFormat("pt-BR", sameDay
    ? { hour: "2-digit", minute: "2-digit" }
    : { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

function SigaaNoticeRail({ notices, courses }: { notices: AcademicNotice[]; courses: AcademicCourse[] }) {
  const sigaaNotices = notices
    .filter((notice) => !notice.archived)
    .sort((first, second) => new Date(second.publishedAt).getTime() - new Date(first.publishedAt).getTime())
    .slice(0, 12);

  return (
    <>
      <Link href="/app/avisos" className="group flex min-h-16 items-center gap-3 rounded-2xl border bg-card/70 p-3.5 shadow-sm transition hover:border-primary/25 hover:bg-card xl:hidden">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Megaphone className="size-4" /></span>
        <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Avisos das turmas</span><span className="mt-0.5 block truncate text-xs text-muted-foreground">{sigaaNotices.length} comunicados disponíveis</span></span>
        <ArrowRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
      </Link>
      <aside className="hidden min-w-0 xl:block xl:h-full xl:min-h-0" aria-labelledby="sigaa-notices-title">
      <div className="flex overflow-hidden rounded-[1.6rem] border bg-card/70 shadow-sm xl:h-full xl:min-h-0 xl:flex-col">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b bg-gradient-to-br from-primary/[0.09] to-transparent p-4">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-primary"><Megaphone className="size-3.5" />SIGAA</p>
            <h2 id="sigaa-notices-title" className="mt-1 text-base font-semibold">Avisos das turmas</h2>
            <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Comunicados das Turmas Virtuais.</p>
          </div>
          <Badge variant="secondary" className="shrink-0">{sigaaNotices.length}</Badge>
        </div>
        <div className="scrollbar-thin grid gap-1.5 p-2.5 xl:h-0 xl:min-h-0 xl:flex-1 xl:auto-rows-max xl:overflow-y-auto xl:[scrollbar-gutter:stable_both-edges]">
          {sigaaNotices.map((notice) => {
            const course = courses.find((item) => noticeBelongsToCourse(notice, item));
            const courseName = notice.courseName || course?.name || notice.courseCode || "Turma não identificada";
            const accent = course ? courseColor(course) : undefined;
            return (
              <Link key={notice.id} href="/app/avisos" className="group relative overflow-hidden rounded-xl border border-transparent bg-background/55 px-3 py-2.5 transition hover:border-primary/20 hover:bg-background">
                {accent && <span className={`absolute inset-y-2 left-0 w-0.5 rounded-full ${accent.bar}`} aria-hidden="true" />}
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2"><p className="line-clamp-2 flex-1 text-xs font-semibold leading-4.5">{notice.title}</p>{!notice.readAt && <span className="mt-1 size-1.5 shrink-0 rounded-full bg-primary" aria-label="Não lido" />}</div>
                    <p className="mt-1.5 line-clamp-1 text-[10px] font-medium" style={accent ? { color: accent.hex } : undefined}>{notice.courseCode ? `${notice.courseCode} · ` : ""}{displayCourseName(courseName)}</p>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-muted-foreground"><span>Aviso da turma</span><time className="shrink-0" dateTime={notice.publishedAt}>{noticeTimeLabel(notice.publishedAt)}</time></div>
                  </div>
                  <ArrowRight className="mt-5 size-3 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-0.5 group-hover:text-primary" />
                </div>
              </Link>
            );
          })}
          {!sigaaNotices.length && <div className="px-4 py-8 text-center"><Bell className="mx-auto size-6 text-muted-foreground" /><p className="mt-3 text-sm font-medium">Nenhum aviso do SIGAA</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Novos comunicados aparecerão aqui após a sincronização.</p></div>}
        </div>
        <div className="shrink-0 border-t bg-card/85 p-2.5 backdrop-blur"><Button variant="ghost" size="sm" className="w-full justify-between" asChild><Link href="/app/avisos">Ver todos os avisos<ArrowRight className="size-4" /></Link></Button></div>
      </div>
      </aside>
    </>
  );
}

function SummaryStrip({ current, pending, unread }: { current: number; pending: number; unread: number }) {
  const items = [
    { icon: BookOpen, value: String(current), label: "Turmas", detail: "neste período", className: "bg-primary/12 text-primary" },
    pending > 0
      ? { icon: CalendarClock, value: String(pending), label: "Pendências", detail: "atividades abertas", className: "bg-amber-500/12 text-amber-700 dark:text-amber-300" }
      : { icon: CheckCircle2, value: "Em dia", label: "Entregas", detail: "nenhuma pendência", className: "bg-primary/10 text-primary" },
    unread > 0
      ? { icon: Bell, value: String(unread), label: "Avisos", detail: "não lidos", className: "bg-sky-500/12 text-sky-700 dark:text-sky-300" }
      : { icon: Bell, value: "Tudo lido", label: "Avisos", detail: "nenhuma novidade", className: "bg-muted text-muted-foreground" },
  ];
  return <section className="mb-3 grid grid-cols-3 overflow-hidden rounded-2xl border bg-card/65" aria-label="Resumo das turmas">{items.map(({ icon: Icon, value, label, detail, className }, index) => <div key={label} className={`flex min-w-0 flex-col gap-2 px-2.5 py-3 sm:flex-row sm:items-center sm:gap-2.5 sm:px-3 sm:py-2.5 ${index > 0 ? "border-l" : ""}`}><span className={`grid size-7 shrink-0 place-items-center rounded-lg sm:size-8 ${className}`}><Icon className="size-3.5" /></span><div className="min-w-0"><p className="truncate text-[11px] font-semibold leading-none sm:text-sm">{value}</p><p className="mt-1 truncate text-[9px] font-medium text-muted-foreground sm:text-[10px]">{label}</p><p className="mt-0.5 hidden truncate text-[9px] text-muted-foreground/80 sm:block">{detail}</p></div></div>)}</section>;
}

export default function CoursesPage() {
  const { snapshot, loading, error, refresh } = useAcademic();
  const [activeTab, setActiveTab] = useState("current");
  const [period, setPeriod] = useState("all");
  const [query, setQuery] = useState("");
  const courses = useMemo(() => snapshot?.courses || [], [snapshot?.courses]);
  const activePeriod = useMemo(() => snapshot?.period || courses
    .filter((course) => !isCompletedCourse(course))
    .map((course) => course.period)
    .filter(Boolean)
    .sort((a, b) => b.localeCompare(a))[0], [courses, snapshot?.period]);
  const current = useMemo(() => courses.filter((course) => isCurrentCourse(course, activePeriod)), [courses, activePeriod]);
  const history = useMemo(() => courses.filter((course) => !current.includes(course)), [courses, current]);
  const periods = useMemo(() => [...new Set(history.map((course) => course.period).filter(Boolean))].sort((a, b) => b.localeCompare(a)), [history]);
  const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");
  const visibleCurrent = current.filter((course) => !normalizedQuery || `${course.code} ${course.name} ${course.professor || ""}`.toLocaleLowerCase("pt-BR").includes(normalizedQuery));
  const visibleHistory = history.filter((course) => {
    const matchesPeriod = period === "all" || course.period === period;
    const matchesQuery = !normalizedQuery || `${course.code} ${course.name} ${course.professor || ""}`.toLocaleLowerCase("pt-BR").includes(normalizedQuery);
    return matchesPeriod && matchesQuery;
  });
  const pending = snapshot ? current.flatMap((course) => courseActivities(snapshot, course)).filter((activity) => {
    const days = daysUntilAcademicDate(activity.dueDate);
    return days === null || days >= 0;
  }).length : 0;
  const unread = snapshot ? snapshot.notices.filter((notice) => !notice.readAt && current.some((course) => courseNotices(snapshot, course).includes(notice))).length : 0;

  return (
    <div className="xl:flex xl:h-full xl:min-h-0 xl:flex-col xl:[&>header]:mb-4">
      <PageHeading compactOnMobile eyebrow="Ambientes de aprendizagem" title="Minhas turmas" description="Aulas, entregas, materiais, avisos e desempenho organizados por disciplina." action={<CreateCourseDialog defaultPeriod={activePeriod || "2026.1"} />} />
      {loading ? <div className="xl:min-h-0 xl:flex-1 xl:overflow-auto"><LoadingGrid /></div> : error && !snapshot ? (
        <AcademicLoadError message={error} retry={refresh} />
      ) : !snapshot || !courses.length ? (
        <div className="rounded-3xl border border-dashed p-9 text-center">
          <h2 className="font-semibold">Nenhuma disciplina cadastrada</h2>
          <p className="mt-2 mb-5 text-sm text-muted-foreground">Cadastre suas disciplinas do período para organizar horários, notas e anotações.</p>
          <CreateCourseDialog defaultPeriod={activePeriod || "2026.1"} />
        </div>
      ) : (
        <>
          <SummaryStrip current={current.length} pending={pending} unread={unread} />

          <div className="grid min-w-0 gap-4 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,1fr)_21rem] xl:overflow-hidden">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="min-w-0 xl:flex xl:min-h-0 xl:flex-col xl:overflow-hidden">
            <div className="mb-3 flex shrink-0 flex-col gap-2 rounded-[1.15rem] border bg-gradient-to-r from-card/90 to-card/60 p-1.5 shadow-sm sm:rounded-[1.25rem] lg:flex-row lg:items-center lg:justify-between">
              <TabsList className="!grid !h-auto w-full grid-cols-3 gap-1 rounded-xl p-1 lg:w-auto">
                <TabsTrigger value="current" className="!h-10 px-2 text-[11px] sm:!h-9 sm:text-xs"><Sparkles />Atuais ({current.length})</TabsTrigger>
                <TabsTrigger value="history" className="!h-10 px-2 text-[11px] sm:!h-9 sm:text-xs"><GraduationCap />Histórico</TabsTrigger>
                <TabsTrigger value="simulator" className="!h-10 px-2 text-[11px] sm:!h-9 sm:text-xs"><Gauge />Simulador</TabsTrigger>
              </TabsList>
              {activeTab !== "simulator" && <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
                <div className="relative min-w-0 flex-1 lg:w-64">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar disciplina ou docente" className="h-11 rounded-xl border-border/70 bg-background/70 pl-10 text-xs sm:h-9" />
                </div>
                {activeTab === "history" && <Select value={period} onValueChange={(value) => setPeriod(value || "all")}>
                  <SelectTrigger className="h-9 w-full rounded-xl border-border/70 bg-background/70 sm:w-44">
                    <SlidersHorizontal className="size-4" />
                    <SelectValue>{period === "all" ? "Todos os períodos" : period}</SelectValue>
                  </SelectTrigger>
                  <SelectContent align="end">
                    <SelectItem value="all">Todos os períodos</SelectItem>
                    {periods.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}
                  </SelectContent>
                </Select>}
              </div>}
            </div>

            <TabsContent value="current" className="scrollbar-thin xl:-mr-3 xl:h-0 xl:min-h-0 xl:flex-1 xl:overflow-y-auto">
              {visibleCurrent.length ? (
                <div className="grid gap-3 xl:grid-cols-2">{visibleCurrent.map((course) => <CourseRoomCard key={courseRoomId(course)} course={course} />)}</div>
              ) : <EmptyState title={query ? "Nenhuma turma encontrada" : "Nenhuma turma ativa"} description={query ? "Tente buscar pelo código, nome da disciplina ou docente." : "Você pode estar de férias ou a sincronização ainda não retornou as turmas do período."} />}
            </TabsContent>

            <TabsContent value="history" className="scrollbar-thin xl:-mr-3 xl:h-0 xl:min-h-0 xl:flex-1 xl:overflow-y-auto">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div><p className="text-sm font-medium text-primary">Trajetória acadêmica</p><h2 className="mt-1 text-xl font-semibold">Turmas anteriores</h2></div>
                <Badge variant="secondary">{visibleHistory.filter(isCompletedCourse).length} concluídas</Badge>
              </div>
              {visibleHistory.length ? <div className="grid gap-3 lg:grid-cols-2">{visibleHistory.map((course) => <HistoricalCourseCard key={courseRoomId(course)} course={course} />)}</div> : <EmptyState title="Nenhuma turma neste filtro" description="Escolha outro período ou ajuste o texto da busca." />}
            </TabsContent>

            <TabsContent value="simulator" className="scrollbar-thin xl:-mr-3 xl:h-0 xl:min-h-0 xl:flex-1 xl:overflow-y-auto"><GradeSimulator courses={courses} period={activePeriod} /></TabsContent>
          </Tabs>
          <SigaaNoticeRail notices={snapshot.notices} courses={current} />
          </div>

          <div className="mt-6 hidden items-start gap-3 rounded-3xl border border-primary/20 bg-primary/[0.04] p-4 sm:flex xl:hidden">
            <Clock3 className="mt-0.5 size-5 shrink-0 text-primary" />
            <div className="min-w-0"><p className="font-medium">Disciplinas organizadas localmente</p><p className="mt-1 text-sm leading-6 text-muted-foreground">Gerencie suas turmas, horários e avaliações diretamente no aplicativo.</p></div>
          </div>
        </>
      )}
    </div>
  );
}
