"use client";

import { useMemo, useState } from "react";
import { Calculator, Gauge, Sparkles } from "lucide-react";
import type { AcademicCourse } from "@/lib/academic-types";
import { isCurrentCourse } from "@/lib/academic-insights";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

function knownGrades(course?: AcademicCourse) {
  if (!course) return [];
  const values = course.gradeGroups?.flatMap((group) => group.assessments.map((assessment) => assessment.grade).filter((grade): grade is number => grade !== undefined)) || [];
  if (values.length) return values;
  return course.grade === undefined ? [] : [course.grade];
}

export function GradeSimulator({ courses, period }: { courses: AcademicCourse[]; period?: string }) {
  const active = useMemo(() => courses.filter((course) => isCurrentCourse(course, period)), [courses, period]);
  const [courseCode, setCourseCode] = useState("");
  const [target, setTarget] = useState("5");
  const [remaining, setRemaining] = useState("1");
  const course = active.find((item) => `${item.code}-${item.classCode || ""}` === courseCode) || active[0];
  const grades = knownGrades(course);
  const desired = Number(target.replace(",", "."));
  const futureCount = Math.max(1, Number(remaining) || 1);
  const needed = grades.length && Number.isFinite(desired) ? (desired * (grades.length + futureCount) - grades.reduce((sum, grade) => sum + grade, 0)) / futureCount : null;
  const currentAverage = grades.length ? grades.reduce((sum, grade) => sum + grade, 0) / grades.length : course?.grade;

  return <Card id="simulador" className="scroll-mt-24 rounded-3xl border-primary/20 bg-gradient-to-br from-primary/[0.08] to-card">
    <CardHeader><div className="flex items-center gap-2 text-sm font-medium text-primary"><Calculator className="size-4" />Planejamento de desempenho</div><CardTitle className="text-2xl">Simulador de notas</CardTitle><p className="text-sm leading-6 text-muted-foreground">Descubra a média necessária nas próximas avaliações usando pesos iguais. O resultado é uma estimativa e não substitui o plano de ensino.</p></CardHeader>
    <CardContent className="grid gap-5 lg:grid-cols-[1fr_.8fr]">
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
        <div className="grid gap-2 sm:col-span-3 lg:col-span-1 xl:col-span-3"><Label>Disciplina</Label><Select value={course ? `${course.code}-${course.classCode || ""}` : ""} onValueChange={(value) => setCourseCode(value || "")}><SelectTrigger className="h-11 w-full rounded-xl"><SelectValue placeholder="Selecione uma turma" /></SelectTrigger><SelectContent>{active.map((item, index) => <SelectItem key={`${item.code}-${item.classCode}-${index}`} value={`${item.code}-${item.classCode || ""}`}>{item.code} · {item.name}</SelectItem>)}</SelectContent></Select></div>
        <div className="grid gap-2"><Label htmlFor="target-grade">Média desejada</Label><Input id="target-grade" inputMode="decimal" value={target} onChange={(event) => setTarget(event.target.value)} /></div>
        <div className="grid gap-2"><Label htmlFor="remaining-grades">Avaliações restantes</Label><Input id="remaining-grades" type="number" min={1} max={10} value={remaining} onChange={(event) => setRemaining(event.target.value)} /></div>
        <div className="rounded-2xl bg-background/70 p-3"><p className="text-xs text-muted-foreground">Média registrada</p><p className="mt-1 text-xl font-semibold">{currentAverage === undefined ? "—" : currentAverage.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 })}</p></div>
      </div>
      <div className="flex min-h-44 flex-col justify-center rounded-3xl border bg-background/75 p-5">
        {active.length === 0 ? <><Gauge className="size-6 text-muted-foreground" /><p className="mt-3 font-semibold">Nenhuma turma atual com notas</p><p className="mt-1 text-sm text-muted-foreground">O simulador será liberado quando você cadastrar uma turma em andamento.</p></> : needed === null ? <><Sparkles className="size-6 text-primary" /><p className="mt-3 font-semibold">Ainda não há avaliações registradas</p><p className="mt-1 text-sm text-muted-foreground">Assim que você cadastrar uma nota na disciplina, o cálculo será feito automaticamente.</p></> : <><Badge className="w-fit" variant={needed > 10 ? "destructive" : needed <= 0 ? "default" : "secondary"}>{needed > 10 ? "Meta fora do alcance neste modelo" : needed <= 0 ? "Meta já alcançada" : "Estimativa"}</Badge><p className="mt-3 text-4xl font-semibold tracking-tight">{Math.max(0, needed).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 })}</p><p className="mt-1 text-sm leading-6 text-muted-foreground">média necessária em cada uma das {futureCount} próxima(s) avaliação(ões), considerando {grades.length} nota(s) já identificada(s).</p></>}
      </div>
    </CardContent>
  </Card>;
}
