"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CircleCheck, CircleDashed, Clock3, GitBranch, GraduationCap, LockKeyhole, Search, Sparkles } from "lucide-react";
import type { CurriculumComponent, WorkloadCategory } from "@/lib/academic-types";
import { useAcademic } from "@/components/academic-provider";
import { LoadingGrid } from "@/components/loading-grid";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { isCurrentCourse } from "@/lib/course-room";

type ComponentState = "completed" | "current" | "available" | "requested" | "locked";

const periodNumber = (value: string) => Number(value.match(/\d+/)?.[0]) || 99;

function stateFor(component: CurriculumComponent, completedCodes: Set<string>, currentCodes: Set<string>, requestedCodes: Set<string>): ComponentState {
  if (component.completed) return "completed";
  if (currentCodes.has(component.code)) return "current";
  if (requestedCodes.has(component.code)) return "requested";
  if ((component.prerequisites || []).every((code) => completedCodes.has(code))) return "available";
  return "locked";
}

const stateConfig: Record<ComponentState, { label: string; className: string }> = {
  completed: { label: "Concluída", className: "border-emerald-500/30 bg-emerald-500/10" },
  current: { label: "Cursando", className: "border-primary/30 bg-primary/10" },
  available: { label: "Disponível", className: "border-sky-500/30 bg-sky-500/10" },
  requested: { label: "Solicitada", className: "border-violet-500/30 bg-violet-500/10" },
  locked: { label: "Pré-requisito", className: "border-border bg-muted/35 opacity-75" },
};

function WorkloadCard({ category }: { category: WorkloadCategory }) {
  const percent = category.requiredHours ? Math.min(100, Math.round(category.completedHours / category.requiredHours * 100)) : 0;
  const isComplementary = category.name.toLocaleLowerCase("pt-BR").includes("complement");
  const card = (
    <Card className={cn("h-full rounded-2xl transition-colors sm:rounded-3xl", isComplementary && "group-hover:border-primary/30 group-hover:bg-primary/5")}>
      <CardHeader className="p-3 pb-2 sm:p-4 sm:pb-2">
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="text-sm leading-5 sm:text-base">CH {category.name}</CardTitle>
          {isComplementary && <ArrowUpRight className="size-4 text-primary" />}
        </div>
      </CardHeader>
      <CardContent className="px-3 pb-3 sm:px-4 sm:pb-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
          <p className="text-xl font-semibold sm:text-2xl">{category.completedHours}h</p>
          <p className="text-xs text-muted-foreground">de {category.requiredHours}h</p>
        </div>
        <Progress value={percent} className="mt-4" />
        {isComplementary && <p className="mt-3 text-xs font-medium text-primary sm:text-sm">Abrir monitor</p>}
      </CardContent>
    </Card>
  );
  return isComplementary ? <Link href="/app/academico/progresso/horas-complementares" className="group rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{card}</Link> : card;
}

type CurriculumEdge = { id: string; path: string };

function CurriculumMap({ curriculum }: { curriculum: CurriculumComponent[] }) {
  const mandatory = useMemo(() => curriculum.filter((component) => /Obrigatória/i.test(component.type) && /\d/.test(component.period)), [curriculum]);
  const completedCodes = new Set(curriculum.filter((component) => component.completed).map((component) => component.code));
  const { snapshot } = useAcademic();
  const currentCodes = new Set((snapshot?.courses || []).filter((course) => isCurrentCourse(course, snapshot?.period)).map((course) => course.code));
  const requestedCodes = new Set((snapshot?.enrollmentRequests || []).map((request) => request.code));
  const periods = [...new Set(mandatory.map((component) => component.period))].sort((a, b) => periodNumber(a) - periodNumber(b));
  const [open, setOpen] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef(new Map<string, HTMLElement>());
  const [edges, setEdges] = useState<CurriculumEdge[]>([]);

  const updateEdges = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const canvasRect = canvas.getBoundingClientRect();
    const nextEdges = mandatory.flatMap((component) => {
      const target = cardRefs.current.get(component.code);
      if (!target) return [];
      return (component.prerequisites || []).flatMap((prerequisite) => {
        const source = cardRefs.current.get(prerequisite);
        if (!source) return [];
        const sourceRect = source.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        const startX = sourceRect.right - canvasRect.left;
        const startY = sourceRect.top + sourceRect.height / 2 - canvasRect.top;
        const endX = targetRect.left - canvasRect.left;
        const endY = targetRect.top + targetRect.height / 2 - canvasRect.top;
        const bend = Math.max(24, (endX - startX) * 0.45);
        return [{
          id: `${prerequisite}-${component.code}`,
          path: `M ${startX} ${startY} C ${startX + bend} ${startY}, ${endX - bend} ${endY}, ${endX - 7} ${endY}`,
        }];
      });
    });
    setEdges(nextEdges);
  }, [mandatory]);

  useLayoutEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(updateEdges);
    const observer = new ResizeObserver(updateEdges);
    if (canvasRef.current) observer.observe(canvasRef.current);
    window.addEventListener("resize", updateEdges);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", updateEdges);
    };
  }, [open, updateEdges]);

  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger render={<Button />}><GitBranch />Abrir mapa curricular</DialogTrigger>
    <DialogContent className="grid h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-none grid-rows-[auto_auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-none">
      <DialogHeader className="px-6 pb-4 pt-6">
        <DialogTitle className="text-2xl">Mapa de progressão do curso</DialogTitle>
        <DialogDescription>As setas conectam cada pré-requisito às disciplinas que ele libera. Role horizontalmente para percorrer todos os períodos.</DialogDescription>
      </DialogHeader>
      <div className="flex flex-wrap gap-2 border-t px-6 py-3">{Object.entries(stateConfig).map(([key, value]) => <Badge key={key} variant="outline" className={value.className}>{value.label}</Badge>)}</div>
      <div className="overflow-auto border-y bg-muted/15 p-3">
        <div ref={canvasRef} style={{ width: Math.max(1500, periods.length * 210) }} className="relative grid min-h-full grid-flow-col auto-cols-[180px] gap-8 p-2">
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 size-full overflow-visible">
            <defs>
              <marker id="curriculum-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" className="fill-primary/65" />
              </marker>
            </defs>
            {edges.map((edge) => <path key={edge.id} d={edge.path} fill="none" className="stroke-primary/55" strokeWidth="2" markerEnd="url(#curriculum-arrow)" />)}
          </svg>
          {periods.map((period) => <section key={period} className="relative z-10 rounded-3xl border bg-card/90 p-3 shadow-sm">
            <h3 className="sticky top-0 z-40 mb-3 rounded-xl border bg-card/95 p-2 text-center text-sm font-semibold shadow-sm backdrop-blur">{period}</h3>
            <div className="grid gap-3">{mandatory.filter((component) => component.period === period).map((component) => {
              const state = stateFor(component, completedCodes, currentCodes, requestedCodes);
              const prerequisites = component.prerequisites || [];
              return <article ref={(node) => { if (node) cardRefs.current.set(component.code, node); else cardRefs.current.delete(component.code); }} key={component.code} className={cn("relative z-30 rounded-2xl border p-3 shadow-sm", stateConfig[state].className)}>
                <div className="flex items-start justify-between gap-2"><p className="text-xs font-semibold text-primary">{component.code}</p>{state === "completed" ? <CircleCheck className="size-4 text-emerald-600" /> : state === "current" ? <GraduationCap className="size-4 text-primary" /> : state === "available" ? <Sparkles className="size-4 text-sky-600" /> : state === "requested" ? <CircleDashed className="size-4 text-violet-600" /> : <LockKeyhole className="size-4 text-muted-foreground" />}</div>
                <h4 className="mt-1 text-xs font-semibold leading-4">{component.name}</h4>
                <p className="mt-2 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{stateConfig[state].label}</p>
                {prerequisites.length > 0 && <div className="mt-2 border-t pt-2"><p className="text-[10px] text-muted-foreground">Depende de</p><div className="mt-1 flex flex-wrap items-center gap-1">{prerequisites.map((code, index) => <span key={code} className="contents">{index > 0 && <span className="text-[9px]">+</span>}<Badge variant="outline" className={cn("px-1 py-0 text-[9px]", completedCodes.has(code) && "border-emerald-500/30 text-emerald-600")}>{code}</Badge></span>)}</div></div>}
              </article>;
            })}</div>
          </section>)}
        </div>
      </div>
      <div className="flex items-center gap-2 px-6 py-4 text-sm text-muted-foreground"><ArrowRight className="size-4 shrink-0 text-primary" />Uma disciplina fica disponível quando todos os pré-requisitos conectados a ela foram concluídos.</div>
    </DialogContent>
  </Dialog>;
}

export default function CurriculumPage() {
  const { snapshot, loading } = useAcademic();
  const [period, setPeriod] = useState("all");
  const [query, setQuery] = useState("");
  const curriculum = snapshot?.curriculum || [];
  const periods = useMemo(() => [...new Set((snapshot?.curriculum || []).map((component) => component.period))].sort((a, b) => periodNumber(a) - periodNumber(b)), [snapshot?.curriculum]);
  const filtered = curriculum.filter((component) => (period === "all" || component.period === period) && (!query.trim() || `${component.code} ${component.name}`.toLocaleLowerCase("pt-BR").includes(query.trim().toLocaleLowerCase("pt-BR"))));
  const groups = Object.groupBy(filtered, (component) => component.period || "Outros componentes");
  const completed = curriculum.filter((component) => component.completed).length;
  const completedCodes = new Set(curriculum.filter((component) => component.completed).map((component) => component.code));
  const requestedCodes = new Set((snapshot?.enrollmentRequests || []).map((request) => request.code));
  const currentCodes = new Set((snapshot?.courses || []).filter((course) => isCurrentCourse(course, snapshot?.period)).map((course) => course.code));
  return <div><PageHeading compactOnMobile eyebrow="Integralização" title="Meu curso" description={snapshot?.student.course || "Estrutura curricular, carga horária e progresso até a conclusão."} action={<Badge variant="outline" className="gap-2"><GraduationCap className="size-4" />{completed}/{curriculum.length} componentes</Badge>} />{loading ? <LoadingGrid /> : <>
    <section className="grid grid-cols-2 gap-3 xl:grid-cols-4"><Card className="rounded-2xl sm:rounded-3xl"><CardHeader className="p-3 pb-2 sm:p-4 sm:pb-2"><CardTitle className="text-sm leading-5 sm:text-base">Progresso geral</CardTitle></CardHeader><CardContent className="px-3 pb-3 sm:px-4 sm:pb-4"><p className="text-xl font-semibold sm:text-2xl">{snapshot?.integralizationPercent ?? 0}%</p><Progress value={snapshot?.integralizationPercent ?? 0} className="mt-4" /><p className="mt-3 text-xs text-muted-foreground">{snapshot?.completedHours ?? 0}h de {snapshot?.requiredHours ?? "—"}h</p></CardContent></Card>{(snapshot?.workload || []).map((category) => <WorkloadCard key={category.name} category={category} />)}</section>
    <section className="mt-8"><div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between"><div><h2 className="text-2xl font-semibold tracking-tight">Estrutura curricular</h2><p className="mt-1 text-muted-foreground">Pesquise disciplinas, escolha períodos e visualize as dependências do curso.</p></div><CurriculumMap curriculum={curriculum} /></div><div className="mb-6 flex flex-col items-stretch gap-3 rounded-3xl border bg-card/70 p-3 sm:flex-row"><label className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Pesquisar por código ou nome da disciplina" className="!h-12 w-full rounded-xl pl-9" /></label><Select value={period} onValueChange={(value) => setPeriod(value || "all")}><SelectTrigger className="!h-12 w-full rounded-xl px-4 sm:w-60"><SelectValue>{period === "all" ? "Todos os períodos" : period}</SelectValue></SelectTrigger><SelectContent align="end"><SelectItem value="all">Todos os períodos</SelectItem>{periods.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select></div>{filtered.length ? <div className="grid gap-7">{Object.entries(groups).sort(([a], [b]) => periodNumber(a) - periodNumber(b)).map(([groupPeriod, components]) => <div key={groupPeriod}><h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">{groupPeriod}</h3><div className="grid gap-3 lg:grid-cols-2">{components?.map((component) => { const state = stateFor(component, completedCodes, currentCodes, requestedCodes); return <Card key={component.code} className={cn("rounded-3xl", stateConfig[state].className)}><CardContent className="flex gap-4 p-5">{state === "completed" ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" /> : state === "current" ? <GraduationCap className="mt-0.5 size-5 shrink-0 text-primary" /> : state === "available" ? <Sparkles className="mt-0.5 size-5 shrink-0 text-sky-600" /> : state === "requested" ? <CircleDashed className="mt-0.5 size-5 shrink-0 text-violet-600" /> : <LockKeyhole className="mt-0.5 size-5 shrink-0 text-muted-foreground" />}<div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-medium text-primary">{component.code}</p><h4 className="mt-1 font-semibold">{component.name}</h4></div><Badge variant={state === "completed" ? "default" : "secondary"}>{stateConfig[state].label}</Badge></div><p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground"><Clock3 className="size-4" />{component.hours}h · {component.type}</p>{component.prerequisites?.length ? <p className="mt-2 text-xs text-muted-foreground">Pré-requisitos: {component.prerequisites.join(" + ")}</p> : null}</div></CardContent></Card>; })}</div></div>)}</div> : <div className="rounded-3xl border border-dashed p-8 text-center text-muted-foreground">Nenhuma disciplina corresponde aos filtros escolhidos.</div>}</section>
  </>}</div>;
}
