"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, BarChart3, CalendarDays, CheckCircle2, GraduationCap, Settings2, Sparkles, Target, UnlockKeyhole } from "lucide-react";
import type { AcademicSnapshot } from "@/lib/academic-types";
import { academicRisks } from "@/lib/academic-insights";
import { curriculumLeverage, estimateCompletion, performanceByPeriod, weekOverview } from "@/lib/dashboard-intelligence";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";

type SectionKey = "week" | "performance" | "progress" | "actions";
type Preferences = Record<SectionKey, boolean>;

const storageKey = "campus-rural-dashboard-sections-v1";
const defaults: Preferences = { week: true, performance: true, progress: true, actions: true };
const sectionLabels: Record<SectionKey, [string, string]> = {
  week: ["Hoje e esta semana", "Aulas, atividades e eventos dos próximos sete dias."],
  performance: ["Evolução acadêmica", "Médias e componentes concluídos por período."],
  progress: ["Progresso do curso", "Carga horária, categorias e previsão de conclusão."],
  actions: ["Próximas ações", "Riscos, mudanças e recomendações curriculares."],
};

export function IntelligentDashboard({ snapshot, now }: { snapshot: AcademicSnapshot; now: Date }) {
  const [preferences, setPreferences] = useState<Preferences>(defaults);
  const week = useMemo(() => weekOverview(snapshot, now), [snapshot, now]);
  const performance = useMemo(() => performanceByPeriod(snapshot), [snapshot]);
  const completion = useMemo(() => estimateCompletion(snapshot), [snapshot]);
  const leverage = useMemo(() => curriculumLeverage(snapshot), [snapshot]);
  const risks = useMemo(() => academicRisks(snapshot, now).filter((risk) => risk.id !== "all-good"), [snapshot, now]);
  const weekClasses = week.reduce((sum, day) => sum + day.classes.length, 0);
  const weekActivities = week.reduce((sum, day) => sum + day.activities.length, 0);
  const weekEvents = week.reduce((sum, day) => sum + day.events.length, 0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) try { setPreferences({ ...defaults, ...JSON.parse(saved) as Preferences }); } catch { /* mantém o padrão */ }
    }, 0);
    return () => { window.clearTimeout(timer); };
  }, []);

  function updatePreference(key: SectionKey, value: boolean) {
    const next = { ...preferences, [key]: value };
    setPreferences(next);
    window.localStorage.setItem(storageKey, JSON.stringify(next));
  }

  const actions = [
    ...risks.slice(0, 4).map((risk) => ({ id: risk.id, title: risk.title, description: risk.description, href: risk.href, level: risk.level as "critical" | "attention" | "info", icon: AlertTriangle })),
    ...leverage.slice(0, 2).map((component) => ({ id: `leverage-${component.code}`, title: `${component.code} pode destravar seu curso`, description: `${component.name} é pré-requisito para ${component.unlocks} ${component.unlocks === 1 ? "componente" : "componentes"} ainda pendentes.`, href: "/app/academico/progresso", level: "info" as const, icon: UnlockKeyhole })),
  ].slice(0, 6);

  return <section className="mt-8">
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="flex items-center gap-2 text-sm font-medium text-primary"><Sparkles className="size-4" />Inteligência acadêmica</p><h2 className="mt-1 text-3xl font-semibold tracking-tight">Seu período em perspectiva</h2><p className="mt-2 max-w-3xl text-muted-foreground">O que acontece agora, como seu desempenho está evoluindo e quais ações podem melhorar sua progressão.</p></div><Dialog><DialogTrigger render={<Button variant="outline" />}><Settings2 />Personalizar painel</DialogTrigger><DialogContent><DialogHeader><DialogTitle>Escolha o que aparece no início</DialogTitle></DialogHeader><div className="grid gap-3">{(Object.keys(sectionLabels) as SectionKey[]).map((key) => <div key={key} className="flex items-center justify-between gap-5 rounded-2xl border p-4"><div><p className="font-medium">{sectionLabels[key][0]}</p><p className="mt-1 text-sm text-muted-foreground">{sectionLabels[key][1]}</p></div><Switch checked={preferences[key]} onCheckedChange={(checked) => updatePreference(key, checked)} /></div>)}</div></DialogContent></Dialog></div>

    {preferences.week && <Card className="rounded-3xl"><CardHeader className="flex-row items-start justify-between gap-3"><div><p className="text-sm font-medium text-primary">Próximos 7 dias</p><CardTitle className="mt-1 text-2xl">Hoje e esta semana</CardTitle></div><div className="hidden gap-2 sm:flex"><Badge variant="secondary">{weekClasses} aulas</Badge><Badge variant="outline">{weekActivities} atividades</Badge><Badge variant="outline">{weekEvents} eventos</Badge></div></CardHeader><CardContent><div className="flex gap-3 overflow-x-auto pb-2">{week.map((day) => <div key={day.date.toISOString()} className={`w-44 shrink-0 rounded-2xl border p-4 ${day.label === "Hoje" ? "border-primary/30 bg-primary/[0.05]" : ""}`}><div className="flex items-start justify-between gap-2"><div><p className="font-semibold capitalize">{day.label}</p><p className="text-xs text-muted-foreground">{new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(day.date)}</p></div><Badge variant="outline">{day.classes.length + day.activities.length + day.events.length}</Badge></div><div className="mt-4 grid gap-2">{day.classes.slice(0, 3).map((entry) => <div key={`${entry.code}-${entry.meeting.start}`} className="rounded-xl bg-muted/60 p-2.5"><p className="text-xs font-semibold text-primary">{entry.meeting.start} · {entry.code}</p><p className="mt-0.5 truncate text-xs text-muted-foreground">{entry.meeting.location || entry.name}</p></div>)}{day.activities.slice(0, 2).map((title) => <div key={title} className="flex gap-1.5 text-xs"><Target className="mt-0.5 size-3 shrink-0 text-amber-600" /><span className="line-clamp-2">{title}</span></div>)}{day.events.slice(0, 1).map((title) => <div key={title} className="flex gap-1.5 text-xs"><CalendarDays className="mt-0.5 size-3 shrink-0 text-primary" /><span className="line-clamp-2">{title}</span></div>)}{!day.classes.length && !day.activities.length && !day.events.length && <p className="text-xs text-muted-foreground">Sem compromissos identificados.</p>}</div></div>)}</div><div className="mt-4 flex flex-wrap gap-2 sm:hidden"><Badge variant="secondary">{weekClasses} aulas</Badge><Badge variant="outline">{weekActivities} atividades</Badge><Badge variant="outline">{weekEvents} eventos</Badge></div></CardContent></Card>}

    <div className="mt-5 grid gap-5 xl:grid-cols-2">
      {preferences.performance && <Card className="rounded-3xl"><CardHeader className="flex-row items-start justify-between"><div><p className="text-sm font-medium text-primary">Desempenho</p><CardTitle className="mt-1 text-2xl">Evolução por período</CardTitle></div><BarChart3 className="size-5 text-primary" /></CardHeader><CardContent>{performance.length ? <><div className="flex h-52 items-end gap-2 border-b px-1">{performance.map((period) => <div key={period.period} className="flex h-full min-w-0 flex-1 flex-col justify-end"><div className="mb-2 text-center text-xs font-semibold">{period.average?.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) || "—"}</div><div className="mx-auto w-full max-w-12 rounded-t-xl bg-gradient-to-t from-primary to-emerald-400 transition-all" style={{ height: `${period.average === undefined ? 4 : Math.max(8, period.average * 10)}%` }} /><p className="mt-2 truncate text-center text-[11px] text-muted-foreground">{period.period}</p></div>)}</div><div className="mt-4 flex items-center justify-between gap-3 text-sm text-muted-foreground"><span>{performance.reduce((sum, period) => sum + period.completed, 0)} aprovações identificadas</span><Button variant="ghost" size="sm" asChild><Link href="/app/academico/historico">Ver histórico<ArrowRight /></Link></Button></div></> : <p className="rounded-2xl border border-dashed p-6 text-muted-foreground">Ainda não há notas históricas suficientes para mostrar a evolução.</p>}</CardContent></Card>}

      {preferences.progress && <Card className="rounded-3xl"><CardHeader className="flex-row items-start justify-between"><div><p className="text-sm font-medium text-primary">Integralização</p><CardTitle className="mt-1 text-2xl">Progresso e previsão</CardTitle></div><GraduationCap className="size-5 text-primary" /></CardHeader><CardContent><div className="grid gap-3 sm:grid-cols-2"><div className="rounded-2xl bg-primary/[0.07] p-4"><p className="text-sm text-muted-foreground">CH restante</p><p className="mt-2 text-3xl font-semibold">{completion.remainingHours || "—"}h</p><p className="mt-1 text-xs text-muted-foreground">Com base na carga total retornada pelo SIGAA.</p></div><div className="rounded-2xl bg-muted/60 p-4"><p className="text-sm text-muted-foreground">{completion.officialPeriod ? "Prazo padrão no SIGAA" : "Conclusão estimada"}</p><p className="mt-2 text-3xl font-semibold">{completion.officialPeriod || completion.expectedPeriod || "—"}</p><p className="mt-1 text-xs text-muted-foreground">{completion.officialPeriod && completion.expectedPeriod ? `Pelo ritmo registrado até agora, a projeção inicial é ${completion.expectedPeriod}.` : completion.semesters ? `Cerca de ${completion.semesters} período(s), mantendo ${completion.averageHoursPerPeriod}h por período.` : "Dados insuficientes para estimar com segurança."}</p></div></div><div className="mt-4 grid gap-3">{snapshot.workload.length ? snapshot.workload.map((category) => { const percent = category.requiredHours ? Math.min(100, Math.round(category.completedHours / category.requiredHours * 100)) : 0; return <div key={category.name}><div className="mb-1.5 flex justify-between gap-3 text-sm"><span>{category.name}</span><span className="text-muted-foreground">{category.completedHours}h de {category.requiredHours}h</span></div><Progress value={percent} /></div>; }) : <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">O SIGAA ainda não separou sua CH por categoria.</p>}</div><p className="mt-4 text-xs leading-5 text-muted-foreground">A projeção é uma estimativa baseada no ritmo médio dos períodos concluídos; reprovações, ofertas e regras curriculares podem alterá-la.</p></CardContent></Card>}
    </div>

    {preferences.actions && <Card className="mt-5 rounded-3xl"><CardHeader className="flex-row items-start justify-between"><div><p className="text-sm font-medium text-primary">Orientação prática</p><CardTitle className="mt-1 text-2xl">Próximas ações recomendadas</CardTitle></div><Target className="size-5 text-primary" /></CardHeader><CardContent>{actions.length ? <div className="grid gap-3 md:grid-cols-2">{actions.map((action, index) => { const Icon = action.icon; return <Link href={action.href} key={action.id} className={`flex gap-3 rounded-2xl border p-4 transition hover:border-primary/30 ${index === 0 ? "border-primary/25 bg-primary/[0.05] md:col-span-2" : ""}`}><span className={`grid size-10 shrink-0 place-items-center rounded-xl ${action.level === "critical" ? "bg-destructive/10 text-destructive" : action.level === "attention" ? "bg-amber-500/10 text-amber-600" : "bg-primary/10 text-primary"}`}><Icon className="size-5" /></span><div><div className="flex items-center gap-2"><p className="font-medium">{action.title}</p>{index === 0 && <Badge variant="secondary">Prioridade agora</Badge>}</div><p className="mt-1 text-sm leading-6 text-muted-foreground">{action.description}</p></div></Link>; })}</div> : <div className="flex gap-3 rounded-2xl border border-primary/20 bg-primary/[0.05] p-5"><CheckCircle2 className="size-6 shrink-0 text-primary" /><div><p className="font-semibold">Nenhuma ação urgente identificada</p><p className="mt-1 text-sm text-muted-foreground">Notas, frequência, prazos e matrícula estão sem alertas com os dados disponíveis.</p></div></div>}</CardContent></Card>}
  </section>;
}
