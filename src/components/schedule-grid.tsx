"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Clock3, ExternalLink, MapPin, UserRound } from "lucide-react";
import type { ScheduleMeeting } from "@/lib/academic-types";
import { googleMapsCampusLocationUrl } from "@/lib/campus-locations";
import { courseTitle } from "@/lib/schedule";
import { courseColor } from "@/lib/course-colors";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type ScheduleEntry = {
  code: string;
  period?: string;
  name: string;
  classCode?: string;
  status?: string;
  scheduleCode?: string;
  professor?: string;
  hours?: number;
  meetings: ScheduleMeeting[];
};

const days = ["Seg", "Ter", "Qua", "Qui", "Sex"];
const fullDays = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta"];
const hour = (value: string) => Number(value.split(":")[0]);

export function scheduleColor(entry: Pick<ScheduleEntry, "period" | "code">) {
  const color = courseColor({ period: entry.period || "", code: entry.code });
  return { surface: `${color.card} text-foreground`, dot: color.bar };
}

export function ScheduleGrid({ entries, empty = "Nenhum horário foi encontrado para este período." }: { entries: ScheduleEntry[]; empty?: string }) {
  const currentWeekday = new Date().getDay();
  const initialDayIndex = currentWeekday >= 1 && currentWeekday <= 5 ? currentWeekday - 1 : 0;
  const carouselRef = useRef<HTMLDivElement>(null);
  const [activeDayIndex, setActiveDayIndex] = useState(initialDayIndex);
  const [selectedBlock, setSelectedBlock] = useState<{ entry: ScheduleEntry; meeting: ScheduleMeeting; entryIndex: number } | null>(null);
  const blocks = useMemo(() => entries.flatMap((entry, entryIndex) => {
    const sorted = entry.meetings
      .filter((meeting) => meeting.day >= 1 && meeting.day <= 5)
      .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
    const merged: ScheduleMeeting[] = [];
    sorted.forEach((meeting) => {
      const previous = merged.at(-1);
      if (previous && previous.day === meeting.day && previous.end === meeting.start && previous.location === meeting.location) previous.end = meeting.end;
      else merged.push({ ...meeting });
    });
    return merged.map((meeting) => ({ entry, entryIndex, meeting }));
  }), [entries]);
  const activeDays = days.map((shortDay, dayIndex) => ({
    shortDay,
    dayIndex,
    blocks: blocks.filter(({ meeting }) => meeting.day === dayIndex + 1),
  }));
  const visibleHours = [...new Set([
    12,
    ...blocks.flatMap(({ meeting }) => {
      const start = Math.max(7, hour(meeting.start));
      const end = Math.min(22, Math.max(start + 1, hour(meeting.end)));
      return Array.from({ length: end - start }, (_, index) => start + index);
    }),
  ])].sort((a, b) => a - b);
  const rowForHour = new Map(visibleHours.map((value, index) => [value, index + 2]));

  useEffect(() => {
    const carousel = carouselRef.current;
    if (!carousel) return;
    const frame = window.requestAnimationFrame(() => {
      carousel.scrollTo({ left: carousel.clientWidth * initialDayIndex });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [initialDayIndex, blocks.length]);

  function goToDay(index: number) {
    const carousel = carouselRef.current;
    if (!carousel) return;
    carousel.scrollTo({ left: carousel.clientWidth * index, behavior: "smooth" });
    setActiveDayIndex(index);
  }

  if (!blocks.length) return <div className="rounded-3xl border border-dashed p-8 text-center text-muted-foreground">{empty}</div>;

  return <>
    <div className="md:hidden" data-horizontal-swipe>
      <nav aria-label="Escolher dia da semana" className="mb-3 grid grid-cols-5 gap-1 rounded-2xl border bg-card/80 p-1.5">
        {activeDays.map(({ shortDay, dayIndex, blocks: dayBlocks }) => <button key={shortDay} type="button" onClick={() => goToDay(dayIndex)} aria-current={activeDayIndex === dayIndex ? "date" : undefined} className={cn("grid min-h-10 place-items-center rounded-xl px-1 text-xs font-semibold text-muted-foreground transition", activeDayIndex === dayIndex && "bg-primary text-primary-foreground shadow-sm")}>
          <span>{shortDay}</span>
          <span className="text-[9px] opacity-70">{dayBlocks.length}</span>
        </button>)}
      </nav>
      <div ref={carouselRef} onScroll={(event) => {
        const element = event.currentTarget;
        if (element.clientWidth) setActiveDayIndex(Math.max(0, Math.min(4, Math.round(element.scrollLeft / element.clientWidth))));
      }} className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-3xl">
      {activeDays.map(({ shortDay, dayIndex, blocks: unsortedBlocks }) => {
        const dayBlocks = [...unsortedBlocks].sort((a, b) => a.meeting.start.localeCompare(b.meeting.start));
        return <section key={shortDay} className="min-h-[24rem] w-full shrink-0 snap-center overflow-hidden rounded-3xl border bg-card shadow-sm">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <h2 className="font-semibold">{fullDays[dayIndex]}</h2>
            <span className="text-xs text-muted-foreground">{dayBlocks.length} {dayBlocks.length === 1 ? "aula" : "aulas"}</span>
          </div>
          <div className="grid gap-2 p-3">
            {dayBlocks.length ? dayBlocks.map(({ entry, entryIndex, meeting }) => <button type="button" onClick={() => setSelectedBlock({ entry, entryIndex, meeting })} key={`${entry.code}-${entry.classCode || "sem-turma"}-${meeting.day}-${meeting.start}`} className={cn("grid w-full grid-cols-[4.5rem_1fr] gap-3 rounded-2xl border p-3 text-left transition active:scale-[0.985]", scheduleColor(entry).surface)}>
              <div><p className="text-sm font-semibold">{meeting.start}</p><p className="mt-0.5 text-xs opacity-70">{meeting.end}</p></div>
              <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide">{entry.code}{entry.classCode ? ` · T${entry.classCode}` : ""}</p><p className="mt-1 break-words text-sm font-semibold leading-5">{courseTitle(entry.name)}</p>{meeting.location && <p className="mt-1 line-clamp-2 text-xs leading-4 opacity-75">{meeting.location}</p>}</div>
            </button>) : <div className="grid min-h-64 place-items-center rounded-2xl border border-dashed p-6 text-center"><div><p className="font-semibold">Dia livre</p><p className="mt-1 text-sm text-muted-foreground">Nenhuma aula encontrada para {fullDays[dayIndex].toLocaleLowerCase("pt-BR")}.</p></div></div>}
          </div>
        </section>;
      })}
      </div>
      <div className="mt-3 flex justify-center gap-1.5" aria-hidden="true">
        {days.map((day, index) => <span key={day} className={cn("h-1.5 rounded-full bg-muted-foreground/25 transition-all", activeDayIndex === index ? "w-6 bg-primary" : "w-1.5")} />)}
      </div>
      <Dialog open={Boolean(selectedBlock)} onOpenChange={(open) => { if (!open) setSelectedBlock(null); }}>
        <DialogContent className="top-auto bottom-3 max-h-[85dvh] translate-y-0 overflow-y-auto rounded-[2rem] p-5 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2">
          {selectedBlock && <>
            <DialogHeader>
              <div className="flex flex-wrap gap-2 pr-10"><Badge variant="outline">{selectedBlock.entry.code}</Badge>{selectedBlock.entry.classCode && <Badge variant="secondary">Turma {selectedBlock.entry.classCode}</Badge>}{selectedBlock.entry.status && <Badge>{selectedBlock.entry.status}</Badge>}</div>
              <DialogTitle className="pr-8 text-xl leading-7">{courseTitle(selectedBlock.entry.name)}</DialogTitle>
              <DialogDescription>Informações completas deste encontro.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-2.5">
              <div className="flex gap-3 rounded-2xl bg-muted/55 p-4"><Clock3 className="mt-0.5 size-5 shrink-0 text-primary" /><div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Horário</p><p className="mt-1 font-semibold">{selectedBlock.meeting.dayLabel}, {selectedBlock.meeting.start}–{selectedBlock.meeting.end}</p>{selectedBlock.entry.scheduleCode && <p className="mt-1 text-xs text-muted-foreground">Código: {selectedBlock.entry.scheduleCode}</p>}</div></div>
              {selectedBlock.meeting.location && <div className="flex gap-3 rounded-2xl bg-muted/55 p-4"><MapPin className="mt-0.5 size-5 shrink-0 text-primary" /><div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Sala de aula</p><p className="mt-1 font-semibold leading-6">{selectedBlock.meeting.location}</p></div></div>}
              {selectedBlock.entry.professor && <div className="flex gap-3 rounded-2xl bg-muted/55 p-4"><UserRound className="mt-0.5 size-5 shrink-0 text-primary" /><div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Docente</p><p className="mt-1 font-semibold leading-6">{selectedBlock.entry.professor}</p></div></div>}
              {selectedBlock.entry.hours && <div className="rounded-2xl bg-muted/55 p-4"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Carga horária</p><p className="mt-1 font-semibold">{selectedBlock.entry.hours} horas</p></div>}
            </div>
            {selectedBlock.meeting.location ? <Button asChild className="w-full"><a href={googleMapsCampusLocationUrl(selectedBlock.meeting.location)} target="_blank" rel="noreferrer"><MapPin />Guiar até a sala<ExternalLink /></a></Button> : <Button disabled className="w-full"><MapPin />Local ainda não informado</Button>}
          </>}
        </DialogContent>
      </Dialog>
    </div>
    <div className="hidden overflow-x-auto rounded-3xl border bg-card shadow-sm md:block"><div className="grid min-w-[760px] grid-cols-[76px_repeat(5,minmax(125px,1fr))] auto-rows-[68px] p-3">
      <div className="sticky left-0 z-20 border-b bg-card" />
      {fullDays.map((day, dayIndex) => {
        const count = blocks.filter(({ meeting }) => meeting.day === dayIndex + 1).length;
        return <div key={day} className="grid place-items-center border-b bg-muted/35 px-2 text-center"><span><span className="block text-sm font-semibold text-foreground">{day}</span><span className="mt-0.5 block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{count ? `${count} ${count === 1 ? "aula" : "aulas"}` : "Livre"}</span></span></div>;
      })}
      {visibleHours.map((value, rowIndex) => <div key={value} className="contents"><div style={{ gridRow: rowIndex + 2, gridColumn: 1 }} className={cn("sticky left-0 z-10 border-r bg-card pt-2 text-xs font-medium text-muted-foreground", value === 12 && "bg-amber-500/8 text-amber-700 dark:text-amber-300")}><span>{String(value).padStart(2, "0")}:00</span>{value === 12 && <span className="mt-1 block text-[9px] font-semibold uppercase tracking-wide">Almoço</span>}</div>{days.map((day, dayIndex) => <div key={`${day}-${value}`} style={{ gridRow: rowIndex + 2, gridColumn: dayIndex + 2 }} className={cn("border-b border-r border-dashed border-border/60", value === 12 && "bg-amber-500/[0.045]")} />)}</div>)}
      {blocks.map(({ entry, meeting }) => {
        const start = Math.max(7, hour(meeting.start));
        const end = Math.min(22, Math.max(start + 1, hour(meeting.end)));
        const row = rowForHour.get(start);
        const span = visibleHours.filter((value) => value >= start && value < end).length;
        if (!row) return null;
        return <article title={entry.scheduleCode ? `Código ${entry.scheduleCode} · ${meeting.dayLabel}, ${meeting.start}–${meeting.end}` : `${meeting.dayLabel}, ${meeting.start}–${meeting.end}`} key={`${entry.code}-${entry.classCode || "sem-turma"}-${meeting.day}-${meeting.start}`} style={{ gridColumn: meeting.day + 1, gridRow: `${row} / span ${Math.max(1, span)}` }} className={cn("z-10 m-1 overflow-hidden rounded-xl border p-2 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md", scheduleColor(entry).surface)}><p className="text-[10px] font-semibold uppercase tracking-wide">{entry.code}{entry.classCode ? ` · T${entry.classCode}` : ""}</p><p className="mt-0.5 line-clamp-2 text-xs font-semibold leading-4">{courseTitle(entry.name)}</p><p className="mt-1 text-[10px] opacity-75">{meeting.start}–{meeting.end}</p></article>;
      })}
    </div></div>
  </>;
}
