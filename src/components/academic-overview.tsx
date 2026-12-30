"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarDays, CheckCircle2, Sparkles, UnlockKeyhole } from "lucide-react";
import type { AcademicSnapshot } from "@/lib/academic-types";
import { academicRisks } from "@/lib/academic-insights";
import { curriculumLeverage, weekOverview } from "@/lib/dashboard-intelligence";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AcademicOverview({ snapshot, now }: { snapshot: AcademicSnapshot; now: Date }) {
  const week = weekOverview(snapshot, now);
  const classes = week.reduce((total, day) => total + day.classes.length, 0);
  const activities = week.reduce((total, day) => total + day.activities.length, 0);
  const events = week.reduce((total, day) => total + day.events.length, 0);
  const risks = academicRisks(snapshot, now).filter((risk) => risk.id !== "all-good").slice(0, 2);
  const leverage = curriculumLeverage(snapshot).slice(0, Math.max(0, 3 - risks.length));
  const actions = [
    ...risks.map((risk) => ({ id: risk.id, title: risk.title, description: risk.description, href: risk.href, icon: AlertTriangle, urgent: risk.level !== "info" })),
    ...leverage.map((component) => ({
      id: `leverage-${component.code}`,
      title: `${component.code} pode destravar seu curso`,
      description: `${component.name} libera ${component.unlocks} ${component.unlocks === 1 ? "componente" : "componentes"} ainda pendentes.`,
      href: "/app/academico/progresso",
      icon: UnlockKeyhole,
      urgent: false,
    })),
  ].slice(0, 3);

  return <section className="mt-8">
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="flex items-center gap-2 text-sm font-medium text-primary"><Sparkles className="size-4" />Resumo inteligente</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">O que merece sua atenção</h2>
      </div>
      <Button variant="outline" size="sm" asChild><Link href="/app/academico/progresso">Ver meu curso<ArrowRight /></Link></Button>
    </div>
    <div className="grid gap-4 xl:grid-cols-[.8fr_1.2fr]">
      <Card className="rounded-3xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><CalendarDays className="size-5 text-primary" />Próximos 7 dias</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-2">
            {[["Aulas", classes], ["Atividades", activities], ["Eventos", events]].map(([label, value]) => <div key={label} className="rounded-2xl bg-muted/55 p-3 text-center"><p className="text-2xl font-semibold">{value}</p><p className="mt-1 text-xs text-muted-foreground">{label}</p></div>)}
          </div>
          <Button variant="ghost" className="mt-4 w-full" asChild><Link href="/app/calendario">Abrir calendário<ArrowRight /></Link></Button>
        </CardContent>
      </Card>
      <Card className="rounded-3xl">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Próximas ações</CardTitle>
          <Badge variant="outline">{actions.length}</Badge>
        </CardHeader>
        <CardContent className="grid gap-2">
          {actions.length ? actions.map(({ id, title, description, href, icon: Icon, urgent }) => <Link key={id} href={href} className="group flex min-h-16 items-start gap-3 rounded-2xl border p-3.5 transition hover:border-primary/30 hover:bg-primary/[0.035]">
            <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl ${urgent ? "bg-amber-500/12 text-amber-600" : "bg-primary/10 text-primary"}`}><Icon className="size-4" /></span>
            <span className="min-w-0 flex-1"><span className="block font-medium">{title}</span><span className="mt-0.5 line-clamp-2 block text-sm leading-5 text-muted-foreground">{description}</span></span>
            <ArrowRight className="mt-2 size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>) : <div className="flex items-center gap-3 rounded-2xl border border-dashed p-5 text-muted-foreground"><CheckCircle2 className="size-5 text-primary" /><p>Nenhuma ação urgente identificada.</p></div>}
        </CardContent>
      </Card>
    </div>
  </section>;
}
