"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, BookOpen, CalendarRange, CheckCircle2, GraduationCap } from "lucide-react";
import { useAcademic } from "@/components/academic-provider";
import { AcademicOverview } from "@/components/academic-overview";
import { CreateCourseDialog } from "@/components/manual-course-dialog";
import { LoadingGrid } from "@/components/loading-grid";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { isCompletedCourse } from "@/lib/academic-insights";
import { isCurrentCourse } from "@/lib/course-room";

const destinations = [
  { href: "/app/academico/grade", label: "Grade", description: "Aulas, horários e locais da semana", icon: CalendarRange },
  { href: "/app/academico/turmas", label: "Turmas", description: "Materiais, atividades, notas e avisos", icon: BookOpen },
  { href: "/app/academico/progresso", label: "Meu curso", description: "Currículo, integralização e horas complementares", icon: BarChart3 },
] as const;

export function AcademicOverviewPage() {
  const { snapshot, loading, hasSnapshot } = useAcademic();
  const period = snapshot?.period || "Período atual";
  const currentCourses = snapshot?.courses.filter((course) => isCurrentCourse(course, snapshot.period)) || [];
  const completed = snapshot?.courses.filter(isCompletedCourse).length || 0;
  const pending = snapshot?.pendingActivities || snapshot?.activities.length || 0;
  const progress = snapshot?.integralizationPercent ?? (snapshot?.completedHours && snapshot.requiredHours ? Math.round(snapshot.completedHours / snapshot.requiredHours * 100) : 0);

  return <div>
    <PageHeading compactOnMobile eyebrow="Área acadêmica" title="Visão geral" description="Acompanhe o período atual e entre rapidamente nas áreas que fazem parte da sua formação." action={<Badge variant="outline" className="h-8 w-fit rounded-lg px-3 font-medium"><GraduationCap className="size-4" />{period}</Badge>} />
    {loading ? <LoadingGrid /> : !hasSnapshot || !snapshot ? <Card className="border-dashed"><CardContent className="flex min-h-48 items-center justify-center p-8 text-center"><div className="flex flex-col items-center"><GraduationCap className="size-7 text-muted-foreground" /><h2 className="mt-4 font-semibold">Nenhuma disciplina cadastrada ainda</h2><p className="mt-2 mb-4 max-w-md text-sm text-muted-foreground">Cadastre suas disciplinas e horários do período para acompanhar sua visão geral acadêmica.</p><CreateCourseDialog /></div></CardContent></Card> : <>
      <section className="overflow-hidden rounded-2xl border bg-card" aria-label="Resumo do período">
        <div className="grid grid-cols-2 xl:grid-cols-4">
          {[["Turmas atuais", currentCourses.length, "neste período"], ["Atividades", pending, "pendentes"], ["Concluídas", completed, "disciplinas"], ["Integralização", `${progress}%`, `${snapshot.completedHours || 0}h cumpridas`]].map(([label, value, detail], index) => <div key={label} className={`min-w-0 px-3.5 py-4 sm:px-5 sm:py-5 ${index % 2 ? "border-l" : ""} ${index > 1 ? "border-t" : ""} ${index ? "xl:border-l" : "xl:border-l-0"} xl:border-t-0`}><p className="truncate text-[11px] font-medium text-muted-foreground sm:text-xs">{label}</p><p className="mt-1.5 text-xl font-semibold tracking-[-0.04em] sm:mt-2 sm:text-2xl">{value}</p><p className="mt-0.5 truncate text-[10px] text-muted-foreground sm:mt-1 sm:text-xs">{detail}</p>{label === "Integralização" && <Progress value={progress} className="mt-2 h-1.5 sm:mt-3" />}</div>)}
        </div>
      </section>
      <section className="mt-6 grid gap-4 sm:mt-8 sm:gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(19rem,.75fr)]">
        <div>
          <div className="mb-4"><p className="text-sm font-medium text-primary">Navegação acadêmica</p><h2 className="mt-1 text-xl font-semibold tracking-tight">Continue de onde precisar</h2></div>
          <div className="overflow-hidden rounded-2xl border bg-card">
            {destinations.map(({ href, label, description, icon: Icon }, index) => <Link key={href} href={href} className={`group flex min-h-16 items-center gap-3 px-3.5 py-3 transition-colors hover:bg-muted/45 sm:min-h-20 sm:gap-4 sm:px-4 ${index ? "border-t" : ""}`}><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"><Icon className="size-[17px]" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span><span className="mt-0.5 block truncate text-xs text-muted-foreground sm:text-sm">{description}</span></span><ArrowRight className="size-4 shrink-0 text-muted-foreground" /></Link>)}
          </div>
        </div>
        <aside className="rounded-2xl border bg-sidebar p-4 sm:p-5">
          <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><CheckCircle2 className="size-5" /></span>
          <h2 className="mt-5 text-lg font-semibold">Seu período em contexto</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Você está cursando {currentCourses.length} {currentCourses.length === 1 ? "turma" : "turmas"} em {period}. O progresso do curso reúne histórico, currículo e horas complementares sem transformar o histórico em uma seção principal.</p>
          <Link href="/app/academico/progresso" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">Ver meu curso<ArrowRight className="size-4" /></Link>
        </aside>
      </section>
      <AcademicOverview snapshot={snapshot} now={new Date()} />
    </>}
  </div>;
}
