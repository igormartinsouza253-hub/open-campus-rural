"use client";

import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { ArrowRight, Bell, BookOpen, CalendarClock, CheckCircle2, ChevronDown, Clock3, CloudOff, ExternalLink, Sparkles, UserRound } from "lucide-react";
import { useAcademic } from "@/components/academic-provider";
import { AcademicOverview } from "@/components/academic-overview";
import { CreateCourseDialog } from "@/components/manual-course-dialog";
import { LoadingGrid } from "@/components/loading-grid";
import { TodayClassesSummary } from "@/components/today-classes-summary";
import { classesOnDay, isCompletedCourse, upcomingActivities, upcomingClasses } from "@/lib/academic-insights";
import type { AcademicNotice } from "@/lib/academic-types";
import { courseRoomId, isCurrentCourse, nextCourseMeeting, upcomingMeetingLabel } from "@/lib/course-room";
import { courseColor } from "@/lib/course-colors";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";

function dateLabel(value: string | null) {
  if (!value) return "Ainda não sincronizado";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

function DashboardNoticeCard({ notice }: { notice: AcademicNotice }) {
  return <Dialog>
    <DialogTrigger render={<button type="button" className="min-w-0 rounded-2xl border p-4 text-left outline-none transition hover:border-primary/30 hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" />}>
      <span className="flex items-start justify-between gap-3">
        <span className="line-clamp-3 min-w-0 font-medium leading-6">{notice.title}</span>
        {!notice.readAt && <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" aria-label="Não lido" />}
      </span>
      <span className="mt-2 block truncate text-sm text-muted-foreground">{notice.sourceLabel}{notice.courseCode ? ` · ${notice.courseCode}` : ""}</span>
    </DialogTrigger>
    <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl p-6 sm:max-w-xl">
      <DialogHeader>
        <div className="mb-1 flex flex-wrap gap-2">
          <Badge variant="secondary">{notice.sourceLabel}</Badge>
          {notice.courseCode && <Badge variant="outline">{notice.courseCode}</Badge>}
        </div>
        <DialogTitle className="pr-8 text-xl leading-7">{notice.title}</DialogTitle>
        <DialogDescription>{dateLabel(notice.publishedAt)}</DialogDescription>
      </DialogHeader>
      <p className="whitespace-pre-line leading-7 text-muted-foreground">{notice.summary}</p>
      {(notice.courseName || notice.author) && <div className="rounded-2xl bg-muted/60 p-4">
        {notice.courseName && <><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Disciplina</p><p className="mt-1 font-semibold">{notice.courseCode ? `${notice.courseCode} · ` : ""}{notice.courseName}</p></>}
        {notice.author && <p className="mt-2 text-sm text-muted-foreground">{notice.author}</p>}
      </div>}
      {notice.link && <Button asChild className="w-full sm:w-fit"><a href={notice.link} target="_blank" rel="noreferrer">Abrir publicação <ExternalLink /></a></Button>}
    </DialogContent>
  </Dialog>;
}

export default function DashboardPage() {
  const { user } = useUser();
  const { snapshot, loading, syncing, hasSnapshot, sourceStatus, syncedAt, syncMessage } = useAcademic();
  const coreSyncedAt = syncedAt;
  const now = new Date();
  const firstName = snapshot?.student.name?.split(" ")[0] || user?.firstName || "estudante";
  const classes = snapshot ? upcomingClasses(snapshot, now) : [];
  const todayClasses = snapshot ? classesOnDay(snapshot, now) : [];
  const isWeekend = now.getDay() === 0 || now.getDay() === 6;
  const nextWeekendClass = isWeekend ? classes.find((item) => item.dayOffset > 0) : undefined;
  const summaryClasses = nextWeekendClass
    ? classes.filter((item) => item.dayOffset === nextWeekendClass.dayOffset)
    : todayClasses;
  const nextClassDay = nextWeekendClass
    ? new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" })
      .format(nextWeekendClass.startsAt)
      .replace(/^./, (letter) => letter.toLocaleUpperCase("pt-BR"))
    : undefined;
  const activities = snapshot ? upcomingActivities(snapshot, now) : [];
  const completedCourses = snapshot?.courses.filter(isCompletedCourse) || [];
  const grades = completedCourses.map((course) => course.grade).filter((grade): grade is number => grade !== undefined);
  const average = grades.length ? grades.reduce((total, grade) => total + grade, 0) / grades.length : undefined;
  const integration = snapshot?.integralizationPercent ?? (snapshot?.completedHours && snapshot?.requiredHours ? Math.min(100, Math.round(snapshot.completedHours / snapshot.requiredHours * 100)) : 0);
  const recentNotices = (snapshot?.notices || []).filter((notice) => !notice.archived).slice(0, 3);
  const unreadNotices = (snapshot?.notices || []).filter((notice) => !notice.readAt && !notice.archived).length;
  const activeCoursePeriod = snapshot?.period || (snapshot?.courses || [])
    .filter((course) => !isCompletedCourse(course))
    .map((course) => course.period)
    .filter(Boolean)
    .sort((first, second) => second.localeCompare(first))[0];
  const currentCourses = (snapshot?.courses || [])
    .filter((course) => course.period === activeCoursePeriod && isCurrentCourse(course, activeCoursePeriod))
    .sort((first, second) => first.code.localeCompare(second.code, "pt-BR"));

  return <div>
    <header className="mb-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(22rem,32rem)] xl:items-end">
      <div><p className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-primary"><Sparkles className="size-4" />{new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(now)}</p><h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl sm:tracking-[-0.045em]">Olá, {firstName}.</h1><p className="mt-1.5 text-sm text-muted-foreground">{activeCoursePeriod ? `Período ${activeCoursePeriod}` : "Central acadêmica"} · {snapshot?.student.course || "Sua rotina acadêmica em um só lugar"}</p></div>
      <div className={`flex min-h-16 flex-col gap-2 rounded-2xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${sourceStatus === "offline" || sourceStatus === "partial" || sourceStatus === "cached" ? "border-amber-500/30 bg-amber-500/10" : "bg-card/80"}`}>
      <div className="flex items-center gap-3">{sourceStatus === "offline" || sourceStatus === "cached" ? <CloudOff className="size-5 text-amber-600" /> : <CheckCircle2 className={`size-5 ${sourceStatus === "partial" ? "text-amber-600" : "text-primary"}`} />}<div><p className="text-sm font-medium">{syncing ? syncMessage : sourceStatus === "offline" ? "Exibindo a última cópia" : sourceStatus === "cached" ? "Usando a cópia salva neste aparelho" : hasSnapshot ? "Seus dados estão disponíveis" : "Calendário público carregado"}</p><p className="text-xs text-muted-foreground">Atualizado em {dateLabel(coreSyncedAt)}</p></div></div>
      {(sourceStatus === "offline" || sourceStatus === "partial" || sourceStatus === "cached") && <Badge variant="outline">{sourceStatus === "cached" ? "Offline neste aparelho" : "Dados locais"}</Badge>}
      </div>
    </header>

    {loading ? <LoadingGrid /> : !hasSnapshot ? <Card className="overflow-hidden rounded-3xl border-primary/20 bg-primary/[0.04] py-0"><CardContent className="grid gap-7 p-7 sm:grid-cols-[1fr_auto] sm:items-center"><div><h2 className="text-2xl font-semibold tracking-tight">Comece cadastrando suas disciplinas</h2><p className="mt-2 max-w-2xl leading-7 text-muted-foreground">Adicione suas turmas, horários e avaliações para acompanhar sua rotina, grade semanal e progresso acadêmico em um só lugar.</p></div><CreateCourseDialog /></CardContent></Card> : snapshot && <>
      <section className="grid gap-4 xl:grid-cols-2">
        <TodayClassesSummary classes={summaryClasses} nextClassDay={nextClassDay} isWeekend={isWeekend} />
        <Card className="h-full rounded-[1.5rem] bg-card/80 py-0 shadow-sm">
          <CardHeader className="flex-row items-center justify-between gap-3 px-5 pb-3 pt-5"><div><p className="text-sm font-semibold text-primary">Próximos eventos e prazos</p><CardTitle className="mt-0.5 text-xl">O que vem pela frente</CardTitle></div><Button variant="ghost" size="sm" asChild><Link href="/app/calendario">Ver todos<ArrowRight /></Link></Button></CardHeader>
          <CardContent className="grid gap-2 px-5 pb-5">{activities.length ? activities.slice(0, 4).map((activity, index) => <div key={`${activity.title}-${activity.dueDate}-${index}`} className="flex min-w-0 items-center gap-3 rounded-xl border bg-muted/25 px-3 py-2.5"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/[0.09] text-primary"><CalendarClock className="size-4" /></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{activity.title}</span><span className="block truncate text-xs text-muted-foreground">{activity.courseCode || activity.course}{activity.dueDate ? ` · ${activity.dueDate}` : ""}</span></span><Badge variant="outline" className="shrink-0">{activity.kind === "assessment" ? "Avaliação" : "Prazo"}</Badge></div>) : <div className="rounded-2xl border border-dashed p-5 text-center text-sm text-muted-foreground">Nenhum prazo próximo identificado.</div>}</CardContent>
        </Card>
      </section>

      <section className="mt-4 rounded-[1.5rem] border bg-gradient-to-br from-primary/[0.06] via-card to-card p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-primary">Acesso rápido</p>
            <h2 className="mt-0.5 text-xl font-semibold">Turmas do período atual</h2>
            <p className="mt-1 text-sm text-muted-foreground">Entre diretamente no ambiente virtual de cada disciplina{activeCoursePeriod ? ` de ${activeCoursePeriod}` : ""}.</p>
          </div>
          <Button variant="ghost" size="sm" className="shrink-0" asChild><Link href="/app/academico/turmas">Ver todas<ArrowRight /></Link></Button>
        </div>
        {currentCourses.length ? (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {currentCourses.slice(0, 6).map((course) => {
              const upcoming = nextCourseMeeting(course, now);
              const accent = courseColor(course);
              return (
                <Link
                  key={courseRoomId(course)}
                  href={`/app/academico/turmas/${courseRoomId(course)}`}
                  className={`group relative min-w-0 overflow-hidden rounded-2xl border p-3 outline-none transition hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${accent.card}`}
                >
                  <span className={`absolute inset-y-0 left-0 w-1 ${accent.icon}`} />
                  <div className="flex items-start justify-between gap-3">
                    <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${accent.icon}`}><BookOpen className="size-4" /></span>
                    <Badge variant="outline" className={`px-2 text-[10px] sm:text-xs ${accent.badge}`}>{course.code}{course.classCode ? ` · ${course.classCode}` : ""}</Badge>
                  </div>
                  <h3 className="mt-2.5 line-clamp-2 text-sm font-semibold leading-5 sm:min-h-10">{course.name}</h3>
                  <p className="mt-1.5 hidden min-w-0 items-center gap-2 truncate text-xs text-muted-foreground sm:flex"><UserRound className="size-3.5 shrink-0" /><span className="truncate">{course.professor || "Docente não informado"}</span></p>
                  <div className="mt-2.5 flex items-center justify-between gap-3 border-t pt-2.5 text-xs">
                    <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground sm:gap-2"><Clock3 className="size-3.5 shrink-0 sm:size-4" /><span className="truncate">{upcomingMeetingLabel(upcoming)}</span></span>
                    <ArrowRight className="size-4 shrink-0 text-primary transition group-hover:translate-x-1" />
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <Card className="rounded-3xl border-dashed"><CardContent className="flex items-center gap-3 p-5"><BookOpen className="size-5 text-muted-foreground" /><p className="text-sm text-muted-foreground">Nenhuma turma em andamento foi identificada para este período.</p></CardContent></Card>
        )}
      </section>

      <section className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Card className="min-w-0 rounded-2xl"><CardContent className="min-w-0 p-3.5"><p className="text-xs text-muted-foreground">Atividades pendentes</p><p className="mt-1 text-2xl font-semibold">{snapshot.pendingActivities || activities.length}</p><p className="mt-1 truncate text-xs text-muted-foreground">{activities[0]?.dueDate ? `Próxima: ${activities[0].dueDate}` : "Nenhum prazo próximo"}</p></CardContent></Card>
        <Card className="min-w-0 rounded-2xl"><CardContent className="min-w-0 p-3.5"><p className="text-xs text-muted-foreground">Avisos não lidos</p><p className="mt-1 text-2xl font-semibold">{unreadNotices}</p><Button variant="link" className="mt-0.5 h-auto max-w-full justify-start p-0 text-xs" asChild><Link href="/app/avisos" className="truncate">Abrir central</Link></Button></CardContent></Card>
        <Card className="min-w-0 rounded-2xl"><CardContent className="min-w-0 p-3.5"><p className="text-xs text-muted-foreground">Média geral</p><p className="mt-1 text-2xl font-semibold">{average === undefined ? "—" : average.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 })}</p><p className="mt-1 truncate text-xs text-muted-foreground">{completedCourses.length} componentes concluídos</p></CardContent></Card>
        <Card className="min-w-0 rounded-2xl"><CardContent className="min-w-0 p-3.5"><p className="text-xs text-muted-foreground">Integralização</p><div className="mt-1 flex items-end justify-between gap-2"><p className="text-2xl font-semibold">{integration}%</p><p className="truncate text-xs text-muted-foreground">{snapshot.completedHours ?? 0}h de {snapshot.requiredHours ?? "—"}h</p></div><Progress value={integration} className="mt-2 max-w-full" /></CardContent></Card>
      </section>

      <details className="group mt-4 rounded-2xl border bg-card/70">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold marker:hidden">Ver inteligência acadêmica e avisos recentes<ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" /></summary>
        <div className="border-t px-4 pb-4"><AcademicOverview snapshot={snapshot} now={now} /><section className="mt-6"><Card className="rounded-3xl"><CardHeader className="flex-row items-center justify-between gap-3"><div className="min-w-0"><CardTitle className="flex items-center gap-2"><Bell className="size-5 text-primary" />Avisos recentes</CardTitle><p className="mt-1 text-sm text-muted-foreground">Comunicados de turmas, coordenação e UFRRJ</p></div><Button variant="ghost" size="sm" className="shrink-0" asChild><Link href="/app/avisos">Ver todos</Link></Button></CardHeader><CardContent className="grid gap-3 md:grid-cols-3">{recentNotices.length ? recentNotices.map((notice) => <DashboardNoticeCard key={notice.id} notice={notice} />) : <p className="rounded-2xl border border-dashed p-6 text-muted-foreground md:col-span-3">Sincronize para buscar comunicados recentes.</p>}</CardContent></Card></section></div>
      </details>
    </>}
  </div>;
}
