"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileText,
  Gauge,
  GraduationCap,
  Layers3,
  ListChecks,
  MapPin,
  MessagesSquare,
  NotebookPen,
  RefreshCw,
  Sparkles,
  Trash2,
  UserRound,
  UsersRound,
} from "lucide-react";
import { toast } from "sonner";
import type { AcademicActivity, AcademicNotice, CourseGradeGroup, CourseMaterial } from "@/lib/academic-types";
import {
  courseActivities,
  courseNotices,
  courseParticipantRole,
  daysUntilAcademicDate,
  effectiveCoursePlan,
  findCourseByRoomId,
  nextCourseActivity,
  sortedCourseActivities,
} from "@/lib/course-room";
import { courseColor } from "@/lib/course-colors";
import { useAcademic } from "@/components/academic-provider";
import { AddAssessmentDialog, AddMeetingDialog, DeleteCourseButton } from "@/components/manual-course-dialog";
import { AcademicLoadError } from "@/components/academic-load-error";
import { CoursePersonalWorkspace } from "@/components/course-personal-workspace";
import { CourseLocationDialog } from "@/components/course-location-dialog";
import { CourseRoomLoading } from "@/components/course-room-loading";
import { GradeSimulator } from "@/components/grade-simulator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const roomTabTriggerClass = "h-10 rounded-xl px-3 after:hidden data-active:border-primary/20 data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm dark:data-active:border-primary/30 dark:data-active:bg-primary dark:data-active:text-primary-foreground";

function formatGrade(value?: number) {
  return value === undefined ? "—" : value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

function formatPublishedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function deadlineMeta(activity: AcademicActivity) {
  const days = daysUntilAcademicDate(activity.dueDate);
  if (days === null) return { label: activity.dueDate || "Prazo não informado", tone: "text-muted-foreground", urgent: false };
  if (days < 0) return { label: "Prazo encerrado", tone: "text-muted-foreground", urgent: false };
  if (days === 0) return { label: "Vence hoje", tone: "text-rose-600 dark:text-rose-400", urgent: true };
  if (days === 1) return { label: "Vence amanhã", tone: "text-amber-700 dark:text-amber-400", urgent: true };
  return { label: `Vence em ${days} dias`, tone: days <= 3 ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground", urgent: days <= 3 };
}

function EmptyModule({ icon: Icon, title, description }: { icon: typeof BookOpen; title: string; description: string }) {
  return (
    <div className="rounded-3xl border border-dashed p-7 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground"><Icon className="size-5" /></span>
      <h3 className="mt-4 font-semibold">{title}</h3>
      <p className="mx-auto mt-1 max-w-xl text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}

function ActivityCard({ activity }: { activity: AcademicActivity }) {
  const meta = deadlineMeta(activity);
  return (
    <article className="rounded-3xl border bg-card p-4">
      <div className="flex items-start gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-2xl ${meta.urgent ? "bg-amber-500/12 text-amber-700 dark:text-amber-300" : "bg-primary/10 text-primary"}`}>
          <CalendarCheck className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="font-semibold leading-6">{activity.title}</h3>
            <div className="flex flex-wrap gap-2">
              {activity.status && <Badge variant="outline">{activity.status}</Badge>}
              <Badge variant={meta.urgent ? "secondary" : "outline"}>{meta.label}</Badge>
            </div>
          </div>
          <p className={`mt-2 text-sm ${meta.tone}`}>{activity.dueDate ? `Prazo informado: ${activity.dueDate}` : "Data completa não informada."}</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{activity.description || "Consulte a Turma Virtual para instruções e anexos desta atividade."}</p>
        </div>
      </div>
    </article>
  );
}

const materialLabels: Record<CourseMaterial["kind"], string> = {
  file: "Arquivo",
  reference: "Referência",
  video: "Vídeo",
  web: "Página",
  other: "Material",
};

function MaterialCard({
  material,
}: {
  material: CourseMaterial;
}) {
  return (
    <article className="rounded-3xl border bg-card p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
          <FileText className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{materialLabels[material.kind]}</Badge>
            {material.publishedAt && <span className="text-xs text-muted-foreground">{material.publishedAt}</span>}
          </div>
          <h3 className="mt-3 font-semibold leading-6">{material.title}</h3>
          {material.description && <p className="mt-2 text-sm leading-6 text-muted-foreground">{material.description}</p>}
          {material.url && (
            <Button variant="ghost" size="sm" className="mt-2 -ml-3" asChild>
              <a href={material.url} target="_blank" rel="noreferrer">
                Abrir material
                <ExternalLink />
              </a>
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

function NoticeCard({
  notice,
  compact = false,
  onRead,
  updating = false,
}: {
  notice: AcademicNotice;
  compact?: boolean;
  onRead?: (notice: AcademicNotice) => void;
  updating?: boolean;
}) {
  return (
    <article className="rounded-3xl border bg-card p-4">
      <div className="flex items-start gap-3">
        <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{notice.sourceLabel}</Badge>
            {!notice.readAt && <Badge>Novo</Badge>}
          </div>
          <h3 className="mt-3 font-semibold leading-6">{notice.title}</h3>
          {!compact && <p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">{notice.summary}</p>}
          <p className="mt-3 text-xs text-muted-foreground">{formatPublishedAt(notice.publishedAt)}{notice.author ? ` · ${notice.author}` : ""}</p>
          <div className="mt-2 flex flex-wrap gap-1">
            {notice.link && <Button variant="ghost" size="sm" className="-ml-3" asChild><a href={notice.link} target="_blank" rel="noreferrer">Abrir publicação<ExternalLink /></a></Button>}
            {!notice.readAt && onRead && <Button variant="ghost" size="sm" type="button" onClick={() => onRead(notice)} disabled={updating}>{updating ? "Salvando…" : "Marcar como lido"}<CheckCircle2 /></Button>}
          </div>
        </div>
      </div>
    </article>
  );
}

function GradeGroup({ group, onDeleteAssessment }: { group: CourseGradeGroup; onDeleteAssessment?: (id: string) => void }) {
  return (
    <Card className="rounded-3xl">
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle className="text-base">{group.label}</CardTitle>
        {group.status && <Badge variant="secondary">{group.status}</Badge>}
      </CardHeader>
      <CardContent>
        {group.assessments.length ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {group.assessments.map((assessment, index) => (
              <div key={assessment.id || `${assessment.label}-${index}`} className="flex items-center justify-between gap-3 rounded-2xl bg-muted/55 p-3">
                <span className="text-sm text-muted-foreground">{assessment.label}</span>
                <div className="flex items-center gap-2">
                  <strong>{formatGrade(assessment.grade)}</strong>
                  {assessment.id && onDeleteAssessment && (
                    <button type="button" onClick={() => onDeleteAssessment(assessment.id!)} aria-label={`Remover ${assessment.label}`} className="text-muted-foreground transition hover:text-destructive">
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : <p className="text-sm text-muted-foreground">Nenhuma avaliação cadastrada.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge>Média {formatGrade(group.finalGrade)}</Badge>
          {group.absences !== undefined && <Badge variant="outline">{group.absences} faltas</Badge>}
        </div>
      </CardContent>
    </Card>
  );
}

export default function CourseRoomPage() {
  const params = useParams<{ roomId: string }>();
  const router = useRouter();
  const { snapshot, loading, syncing, syncedAt, syncMeta, error, syncCourse, refresh, deleteMeeting, deleteAssessment } = useAcademic();
  const [updatingNoticeId, setUpdatingNoticeId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("overview");
  const course = snapshot ? findCourseByRoomId(snapshot.courses, params.roomId) : undefined;

  if (loading) return <CourseRoomLoading />;
  if (error && !snapshot) {
    return (
      <AcademicLoadError
        message={error}
        retry={refresh}
        backHref="/app/academico/turmas"
        backLabel="Minhas turmas"
      />
    );
  }
  if (!snapshot || !course) {
    return (
      <div className="mx-auto max-w-2xl py-12 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-3xl bg-muted text-muted-foreground"><BookOpen className="size-6" /></span>
        <h1 className="mt-5 text-2xl font-semibold">Turma não encontrada</h1>
        <p className="mt-2 leading-7 text-muted-foreground">Ela pode pertencer a outra sincronização ou o endereço acessado não corresponde às suas turmas.</p>
        <Button className="mt-6" asChild><Link href="/app/academico/turmas"><ArrowLeft />Voltar para Minhas turmas</Link></Button>
      </div>
    );
  }

  const activities = sortedCourseActivities(courseActivities(snapshot, course));
  const courseSyncState = syncMeta.classrooms?.[`${course.period}|${course.code}|${course.classCode || ""}`];
  const courseSyncedAt = courseSyncState?.syncedAt || syncedAt;
  const notices = courseNotices(snapshot, course);
  const activeNotices = notices.filter((notice) => !notice.archived);
  const materials = course.materials || [];
  const participants = course.participants || [];
  const forums = course.forums || [];
  const plan = effectiveCoursePlan(course);
  const planFromProgram = plan?.source === "class-program";
  const syllabusOverview = plan?.syllabus || plan?.content;
  const materialNotices = activeNotices.filter((notice) => notice.category === "material");
  const nextActivity = nextCourseActivity(activities);
  const recentNotices = activeNotices.slice(0, 3);
  const attendance = course.attendancePercent;
  const attendanceRisk = attendance !== undefined && attendance < 75;
  const accent = courseColor(course).hero;

  async function markNoticeRead(notice: AcademicNotice) {
    setUpdatingNoticeId(notice.id);
    try {
      const response = await fetch("/api/notices", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids: [notice.id], read: true }),
      });
      if (!response.ok) throw new Error("Não foi possível atualizar o aviso.");
      await refresh();
      toast.success("Aviso marcado como lido.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível atualizar o aviso.");
    } finally {
      setUpdatingNoticeId(null);
    }
  }

  return (
    <div className="pb-4">
      <Link href="/app/academico/turmas" className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-xl pr-3 text-sm font-medium text-muted-foreground transition hover:text-foreground">
        <ArrowLeft className="size-4" />Minhas turmas
      </Link>

      <header className={`relative overflow-hidden rounded-[1.5rem] border ${accent} p-4 shadow-sm sm:rounded-[2rem] sm:p-7`}>
        <div className="relative">
          <div className="flex flex-col gap-4 sm:gap-6 xl:flex-row xl:items-start xl:justify-between">
            <div className="min-w-0 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="border-primary/20 bg-primary/10 text-primary hover:bg-primary/10">{course.code}</Badge>
                {course.classCode && <Badge className="border-primary/20 bg-primary/[0.07] text-primary hover:bg-primary/[0.07]">Turma {course.classCode}</Badge>}
                {course.period && <span className="text-xs text-muted-foreground sm:text-sm">{course.period}</span>}
              </div>
              <h1 className="mt-3 text-xl font-semibold tracking-tight sm:mt-4 sm:text-4xl">{course.name}</h1>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground sm:mt-4 sm:gap-x-5 sm:gap-y-2 sm:text-sm">
                <span className="flex items-center gap-1.5 sm:gap-2"><UserRound className="size-3.5 sm:size-4" />{course.professor || "Docente não informado"}</span>
                {course.hours && <span className="flex items-center gap-1.5 sm:gap-2"><Clock3 className="size-3.5 sm:size-4" />{course.hours} horas</span>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" type="button" className="h-9 text-xs sm:h-10 sm:text-sm" asChild><Link href={{ pathname: "/app/notas", query: { course: course.code, period: course.period } }}><NotebookPen />Abrir Notes</Link></Button>
              <Button variant="outline" type="button" className="h-9 bg-background/50 text-xs sm:h-10 sm:text-sm" onClick={() => void syncCourse(course)} disabled={syncing}><RefreshCw className={syncing ? "animate-spin" : ""} />{syncing ? "Atualizando" : "Atualizar"}</Button>
              {course.id && <DeleteCourseButton courseId={course.id} onDeleted={() => router.push("/app/academico/turmas")} />}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:mt-7 sm:grid-cols-2 xl:grid-cols-4">
            <div title={course.schedule ? `Código ${course.schedule} · ${course.meetings?.map((meeting) => `${meeting.dayLabel}, ${meeting.start}–${meeting.end}`).join(" · ")}` : undefined} className="min-w-0 rounded-xl border bg-background/45 p-2.5 backdrop-blur-sm transition hover:border-primary/35 hover:bg-background/70 sm:rounded-2xl sm:p-3"><p className="text-[10px] text-muted-foreground sm:text-xs">Horário</p><p className="mt-1 truncate text-xs font-semibold sm:text-sm">{course.schedule || course.meetings?.map((meeting) => `${meeting.dayLabel} ${meeting.start}`).join(" · ") || "Não informado"}</p></div>
            <CourseLocationDialog meetings={course.meetings} />
            <div className="min-w-0 rounded-xl border bg-background/45 p-2.5 backdrop-blur-sm sm:rounded-2xl sm:p-3"><p className="text-[10px] text-muted-foreground sm:text-xs">Média registrada</p><p className="mt-1 text-xs font-semibold sm:text-sm">{formatGrade(course.grade)}</p></div>
            <div className="min-w-0 rounded-xl border bg-background/45 p-2.5 backdrop-blur-sm sm:rounded-2xl sm:p-3"><p className="text-[10px] text-muted-foreground sm:text-xs">Frequência</p><p className="mt-1 text-xs font-semibold sm:text-sm">{attendance === undefined ? "Não informada" : `${attendance.toLocaleString("pt-BR")}%`}</p></div>
          </div>
        </div>
      </header>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-5">
        <div data-horizontal-swipe className="scrollbar-none overflow-x-auto rounded-2xl border bg-muted/45 p-1.5 shadow-sm">
          <TabsList className="!h-10 min-w-max gap-1 bg-transparent p-0">
            <TabsTrigger value="overview" className={roomTabTriggerClass}><Sparkles />Visão geral</TabsTrigger>
            <TabsTrigger value="content" className={roomTabTriggerClass}><Layers3 />Planejamento</TabsTrigger>
            <TabsTrigger value="activities" className={roomTabTriggerClass}><CalendarCheck />Atividades{activities.length ? <Badge variant="secondary" className="ml-1">{activities.length}</Badge> : null}</TabsTrigger>
            <TabsTrigger value="materials" className={roomTabTriggerClass}><FileText />Materiais</TabsTrigger>
            <TabsTrigger value="grades" className={roomTabTriggerClass}><GraduationCap />Notas</TabsTrigger>
            <TabsTrigger value="notices" className={roomTabTriggerClass}><Bell />Avisos{activeNotices.filter((notice) => !notice.readAt).length ? <span className="size-2 rounded-full bg-current" /> : null}</TabsTrigger>
            <TabsTrigger value="forums" className={roomTabTriggerClass}><MessagesSquare />Fóruns{forums.length ? <Badge variant="secondary" className="ml-1">{forums.length}</Badge> : null}</TabsTrigger>
            <TabsTrigger value="participants" className={roomTabTriggerClass}><UsersRound />Participantes{participants.length ? <Badge variant="secondary" className="ml-1">{participants.length}</Badge> : null}</TabsTrigger>
            <TabsTrigger value="workspace" className={roomTabTriggerClass}><ListChecks />Meu espaço</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="mt-4">
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,.65fr)]">
            <div className="grid gap-4">
              <Card className="rounded-3xl border-primary/20 bg-gradient-to-br from-primary/[0.08] to-card">
                <CardContent className="p-5 sm:p-6">
                  <p className="flex items-center gap-2 text-sm font-medium text-primary"><Sparkles className="size-4" />Sua próxima ação</p>
                  {nextActivity ? (
                    <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div><h2 className="text-xl font-semibold">{nextActivity.title}</h2><p className="mt-1 text-sm text-muted-foreground">{nextActivity.dueDate || "Prazo não informado"} · {deadlineMeta(nextActivity).label}</p></div>
                      <Button onClick={() => setActiveTab("activities")}>Ver atividades<ArrowRight /></Button>
                    </div>
                  ) : (
                    <div className="mt-4 flex items-center gap-3"><CheckCircle2 className="size-6 text-primary" /><div><h2 className="font-semibold">Nenhuma entrega pendente identificada</h2><p className="mt-1 text-sm text-muted-foreground">Continue acompanhando os avisos e a próxima sincronização.</p></div></div>
                  )}
                </CardContent>
              </Card>

              {syllabusOverview && (
                <Card className="rounded-3xl">
                  <CardContent className="p-4 sm:p-6">
                    <div className="flex items-start gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary sm:size-11"><BookOpen className="size-5" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-primary">O que você vai estudar</p>
                        <h2 className="mt-1 text-lg font-semibold sm:text-xl">{plan?.syllabus ? "Ementa da disciplina" : "Conteúdos do programa"}</h2>
                        <p className="mt-2 line-clamp-5 text-sm leading-6 text-muted-foreground">{syllabusOverview}</p>
                        <Button variant="ghost" size="sm" type="button" className="mt-2 -ml-3" onClick={() => setActiveTab("content")}>Ver planejamento completo<ArrowRight /></Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              <section>
                <div className="mb-3 flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-medium text-primary">Agenda da disciplina</p><h2 className="mt-1 text-xl font-semibold">Encontros semanais</h2></div><div className="flex items-center gap-2">{course.id && <AddMeetingDialog courseId={course.id} />}<Button variant="ghost" size="sm" asChild><Link href="/app/academico/grade">Ver grade<ArrowRight /></Link></Button></div></div>
                {course.meetings?.length ? <div className="grid gap-3 sm:grid-cols-2">{course.meetings.map((meeting, index) => <Card key={meeting.id || `${meeting.day}-${meeting.start}-${index}`} className="rounded-3xl"><CardContent className="flex items-start justify-between gap-3 p-4"><div className="flex gap-4"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><Clock3 className="size-5" /></span><div><p className="font-semibold">{meeting.dayLabel}</p><p className="mt-1 text-sm text-muted-foreground">{meeting.start}–{meeting.end}</p><p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin className="size-3.5" />{meeting.location || "Local não informado"}</p></div></div>{meeting.id && <button type="button" onClick={() => void deleteMeeting(meeting.id!)} aria-label="Remover horário" className="text-muted-foreground transition hover:text-destructive"><Trash2 className="size-4" /></button>}</CardContent></Card>)}</div> : <EmptyModule icon={Clock3} title="Horários não encontrados" description="Os encontros semanais aparecerão aqui quando forem cadastrados na disciplina." />}
              </section>

              <section>
                <div className="mb-3 flex items-end justify-between gap-3"><div><p className="text-sm font-medium text-primary">Atualizações</p><h2 className="mt-1 text-xl font-semibold">Avisos recentes</h2></div>{activeNotices.length > 3 && <Button variant="ghost" size="sm" onClick={() => setActiveTab("notices")}>Ver todos<ArrowRight /></Button>}</div>
                {recentNotices.length ? <div className="grid gap-3">{recentNotices.map((notice) => <NoticeCard key={notice.id} notice={notice} compact onRead={(item) => void markNoticeRead(item)} updating={updatingNoticeId === notice.id} />)}</div> : <EmptyModule icon={Bell} title="Nenhum aviso nesta turma" description="Quando houver avisos vinculados a esta disciplina, eles serão exibidos aqui." />}
              </section>

              <Card className="rounded-3xl border-primary/20 bg-primary/[0.035]">
                <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><ListChecks className="size-5" /></span>
                    <div>
                      <p className="font-semibold">Seu espaço de estudo</p>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">Crie anotações e um checklist privado para esta disciplina.</p>
                    </div>
                  </div>
                  <Button variant="outline" type="button" onClick={() => setActiveTab("workspace")} className="shrink-0">
                    Organizar estudos
                    <ArrowRight />
                  </Button>
                </CardContent>
              </Card>
            </div>

            <aside className="grid content-start gap-4 xl:sticky xl:top-20">
              <Card className="rounded-3xl">
                <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Gauge className="size-5 text-primary" />Desempenho atual</CardTitle></CardHeader>
                <CardContent className="grid gap-4">
                  <div><div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">Frequência</span><strong>{attendance === undefined ? "—" : `${attendance.toLocaleString("pt-BR")}%`}</strong></div><Progress value={attendance || 0} className="mt-2" />{attendanceRisk && <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-amber-700 dark:text-amber-400"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" />Abaixo do mínimo usual de 75%. Confirme a regra desta disciplina.</p>}</div>
                  <div className="grid grid-cols-2 gap-2"><div className="rounded-2xl bg-muted/55 p-3"><p className="text-xs text-muted-foreground">Média</p><p className="mt-1 text-xl font-semibold">{formatGrade(course.grade)}</p></div><div className="rounded-2xl bg-muted/55 p-3"><p className="text-xs text-muted-foreground">Unidades</p><p className="mt-1 text-xl font-semibold">{course.gradeGroups?.length || 0}</p></div></div>
                </CardContent>
              </Card>
              <Card className="rounded-3xl">
                <CardHeader><CardTitle className="text-base">Sincronização</CardTitle></CardHeader>
                <CardContent><p className="text-sm leading-6 text-muted-foreground">{courseSyncedAt ? `Turma atualizada em ${formatPublishedAt(courseSyncedAt)}.` : "Esta turma ainda não possui uma data de sincronização."}{courseSyncState?.warning ? ` ${courseSyncState.warning}` : ""}</p><Button variant="outline" className="mt-4 w-full" onClick={() => void syncCourse(course)} disabled={syncing}><RefreshCw className={syncing ? "animate-spin" : ""} />Atualizar dados</Button></CardContent>
              </Card>
            </aside>
          </div>
        </TabsContent>

        <TabsContent value="content" className="mt-4">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-medium text-primary">Planejamento oficial</p>
              <h2 className="mt-1 text-2xl font-semibold">Plano e cronograma da disciplina</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">Consulte a ementa, os objetivos, a metodologia, as avaliações e os conteúdos que o professor pretende abordar durante o período.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {course.startDate && course.endDate && <Badge variant="outline">{course.startDate} – {course.endDate}</Badge>}
              {plan && <Badge variant="outline">Fonte: {planFromProgram ? "Programa da Turma" : "Plano de Curso"}</Badge>}
              <Badge variant="secondary">{course.topics?.length || 0} tópicos planejados</Badge>
            </div>
          </div>
          <div className="grid gap-4 xl:grid-cols-[.8fr_1.2fr]">
            <Card className="rounded-3xl">
              <CardHeader><p className="text-sm font-medium text-primary">{planFromProgram ? "Programa da turma" : "Plano de curso"}</p><CardTitle>{planFromProgram ? "Conteúdos planejados" : "Organização pedagógica"}</CardTitle></CardHeader>
              <CardContent>
                {plan ? (
                  <div className="grid gap-5">
                    {plan.syllabus && <div><h3 className="text-sm font-semibold">Ementa</h3><p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">{plan.syllabus}</p></div>}
                    {plan.objectives && <div><h3 className="text-sm font-semibold">Objetivos</h3><p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">{plan.objectives}</p></div>}
                    {plan.content && <div><h3 className="text-sm font-semibold">{planFromProgram ? "Conteúdos do programa" : "Conteúdo programático"}</h3><p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">{plan.content}</p></div>}
                    {plan.methodology && <div><h3 className="text-sm font-semibold">Metodologia</h3><p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">{plan.methodology}</p></div>}
                    {plan.assessment && <div><h3 className="text-sm font-semibold">Avaliação</h3><p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">{plan.assessment}</p></div>}
                    {plan.references?.length ? <div><h3 className="text-sm font-semibold">Referências</h3><ul className="mt-2 grid gap-2 text-sm leading-6 text-muted-foreground">{plan.references.map((reference, index) => <li key={`${reference}-${index}`} className="rounded-2xl bg-muted/50 p-3">{reference}</li>)}</ul></div> : null}
                  </div>
                ) : <EmptyModule icon={BookOpen} title="Plano ainda não publicado" description="Quando o plano da disciplina for adicionado, ementa, objetivos e metodologia aparecerão aqui." />}
              </CardContent>
            </Card>
            <Card className="rounded-3xl">
              <CardHeader><p className="text-sm font-medium text-primary">Programa de aulas</p><CardTitle>Conteúdos previstos</CardTitle></CardHeader>
              <CardContent>
                {course.topics?.length ? <div className="grid gap-3">{course.topics.map((topic, index) => (
                  <div key={topic.id} className="flex gap-3 rounded-2xl border p-4">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-sm font-semibold text-primary">{index + 1}</span>
                    <div><p className="font-medium">{topic.title}</p>{(topic.startDate || topic.endDate) && <p className="mt-1 text-xs text-primary">{topic.startDate}{topic.endDate && topic.endDate !== topic.startDate ? ` – ${topic.endDate}` : ""}</p>}{topic.description && <p className="mt-2 text-sm leading-6 text-muted-foreground">{topic.description}</p>}</div>
                  </div>
                ))}</div> : <EmptyModule icon={Layers3} title="Cronograma ainda não publicado" description="Os conteúdos de cada aula aparecerão aqui quando o professor preencher o programa da disciplina na Turma Virtual." />}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="activities" className="mt-4">
          <div className="mb-4"><p className="text-sm font-medium text-primary">Entregas da turma</p><h2 className="mt-1 text-2xl font-semibold">Atividades</h2><p className="mt-1 text-sm text-muted-foreground">Prazos oficiais identificados na Turma Virtual.</p></div>
          {activities.length ? <div className="grid gap-3 lg:grid-cols-2">{activities.map((activity, index) => <ActivityCard key={`${activity.title}-${activity.dueDate}-${index}`} activity={activity} />)}</div> : <EmptyModule icon={CalendarCheck} title="Nenhuma atividade identificada" description="As entregas cadastradas para esta turma aparecerão aqui e também no Calendário." />}
        </TabsContent>

        <TabsContent value="materials" className="mt-4">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-sm font-medium text-primary">Biblioteca da turma</p><h2 className="mt-1 text-2xl font-semibold">Materiais</h2><p className="mt-1 text-sm text-muted-foreground">Arquivos, vídeos e referências da turma.</p></div></div>
          {materials.length ? <div className="grid gap-3 lg:grid-cols-2">{materials.map((material) => <MaterialCard key={material.id} material={material} />)}</div>
            : materialNotices.length ? <div className="grid gap-3 lg:grid-cols-2">{materialNotices.map((notice) => <NoticeCard key={notice.id} notice={notice} onRead={(item) => void markNoticeRead(item)} updating={updatingNoticeId === notice.id} />)}</div>
              : <EmptyModule icon={FileText} title="Nenhum material publicado" description="Arquivos, referências e vídeos aparecerão aqui assim que forem adicionados." />}
        </TabsContent>

        <TabsContent value="grades" className="mt-4">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-sm font-medium text-primary">Desempenho</p><h2 className="mt-1 text-2xl font-semibold">Notas e frequência</h2><p className="mt-1 text-sm text-muted-foreground">Valores registrados e estimativas claramente separadas.</p></div>
            {course.id && <AddAssessmentDialog courseId={course.id} />}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="rounded-3xl"><CardContent className="p-5"><p className="text-sm text-muted-foreground">Média registrada</p><p className="mt-2 text-4xl font-semibold">{formatGrade(course.grade)}</p></CardContent></Card>
            <Card className="rounded-3xl"><CardContent className="p-5"><div className="flex items-center justify-between"><p className="text-sm text-muted-foreground">Frequência</p><strong>{attendance === undefined ? "—" : `${attendance.toLocaleString("pt-BR")}%`}</strong></div><Progress value={attendance || 0} className="mt-4" /></CardContent></Card>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">{course.gradeGroups?.length ? course.gradeGroups.map((group, index) => <GradeGroup key={`${group.label}-${index}`} group={group} onDeleteAssessment={(id) => void deleteAssessment(id)} />) : <EmptyModule icon={GraduationCap} title="Avaliações ainda não detalhadas" description="A média geral será mantida acima; adicione avaliações para acompanhar cada unidade." />}</div>
          <div className="mt-5"><GradeSimulator courses={[course]} period={course.period} /></div>
        </TabsContent>

        <TabsContent value="notices" className="mt-4">
          <div className="mb-4"><p className="text-sm font-medium text-primary">Comunicação da turma</p><h2 className="mt-1 text-2xl font-semibold">Avisos</h2><p className="mt-1 text-sm text-muted-foreground">Publicações organizadas em um único feed.</p></div>
          {activeNotices.length ? <div className="grid gap-3 lg:grid-cols-2">{activeNotices.map((notice) => <NoticeCard key={notice.id} notice={notice} onRead={(item) => void markNoticeRead(item)} updating={updatingNoticeId === notice.id} />)}</div> : <EmptyModule icon={Bell} title="Nenhum aviso publicado" description="Quando houver avisos vinculados a esta turma, eles aparecerão nesta linha do tempo." />}
        </TabsContent>

        <TabsContent value="forums" className="mt-4">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div><p className="text-sm font-medium text-primary">Discussões da disciplina</p><h2 className="mt-1 text-2xl font-semibold">Fóruns</h2><p className="mt-1 text-sm text-muted-foreground">Tópicos e anotações de discussão da disciplina.</p></div>
          </div>
          {forums.length ? <div className="grid gap-3 lg:grid-cols-2">{forums.map((forum) => (
            <Card key={forum.id} className="rounded-3xl">
              <CardContent className="flex gap-4 p-5">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><MessagesSquare className="size-5" /></span>
                <div className="min-w-0"><h3 className="font-semibold leading-6">{forum.title}</h3>{forum.description && <p className="mt-2 text-sm leading-6 text-muted-foreground">{forum.description}</p>}<div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">{forum.author && <span>{forum.author}</span>}{forum.lastPostAt && <span>Atualizado em {forum.lastPostAt}</span>}{forum.replies !== undefined && <Badge variant="outline">{forum.replies} respostas</Badge>}</div></div>
              </CardContent>
            </Card>
          ))}</div> : <EmptyModule icon={MessagesSquare} title="Nenhum fórum disponível" description="Nenhum tópico de discussão registrado para esta disciplina." />}
        </TabsContent>

        <TabsContent value="participants" className="mt-4">
          <div className="mb-4"><p className="text-sm font-medium text-primary">Comunidade da turma</p><h2 className="mt-1 text-2xl font-semibold">Participantes</h2><p className="mt-1 text-sm text-muted-foreground">Docentes cadastrados na disciplina.</p></div>
          {participants.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{participants.map((participant) => {
            const participantRole = courseParticipantRole(participant, course);
            return (
              <Card key={participant.id} className={`rounded-3xl ${participantRole === "Docente" ? "border-primary/30 bg-primary/[0.04]" : ""}`}>
                <CardContent className="flex items-center gap-3 p-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 font-semibold text-primary">{participant.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("")}</span>
                  <div className="min-w-0"><h3 className="truncate font-medium">{participant.name}</h3><p className="mt-1 text-xs text-muted-foreground">{participantRole}</p></div>
                </CardContent>
              </Card>
            );
          })}</div> : <EmptyModule icon={UsersRound} title="Lista de participantes indisponível" description="Nenhum participante cadastrado para esta disciplina." />}
        </TabsContent>

        <TabsContent value="workspace" className="mt-4">
          <div className="mb-4">
            <p className="text-sm font-medium text-primary">Ferramentas pessoais</p>
            <h2 className="mt-1 text-2xl font-semibold">Meu espaço</h2>
            <p className="mt-1 text-sm text-muted-foreground">Um ambiente privado para organizar seus estudos nesta turma.</p>
          </div>
          <CoursePersonalWorkspace
            roomId={params.roomId}
            courseCode={course.code}
            courseName={course.name}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
