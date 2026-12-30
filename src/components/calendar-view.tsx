"use client";

import { useMemo, useRef, useState } from "react";
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, parse, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import { ptBR } from "date-fns/locale";
import { BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, Pencil, Plus, SlidersHorizontal, Tags, Trash2 } from "lucide-react";
import { useAcademic } from "@/components/academic-provider";
import type { AcademicEvent, AcademicEventCategory } from "@/lib/academic-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type NormalizedEvent = AcademicEvent & { id: string; userCreated: boolean; start: Date; end: Date };
type CalendarCourse = { id?: string; code: string; name: string; classCode?: string };
type EditorDraft = { title: string; category: AcademicEventCategory; courseKey: string; startDate: string; endDate: string; description: string };

function parseAcademicDate(value: string) {
  const date = parse(value.split(/\s+/)[0] || value, "dd/MM/yyyy", new Date());
  return Number.isNaN(date.getTime()) ? null : date;
}

function eventKey(event: AcademicEvent) {
  return [event.source, event.title, event.startDate, event.endDate].join("|");
}

const categories: Record<AcademicEventCategory, { label: string; dot: string; chip: string }> = {
  enrollment: { label: "Matrícula", dot: "bg-sky-500", chip: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
  academic: { label: "Acadêmico", dot: "bg-violet-500", chip: "bg-violet-500/15 text-violet-700 dark:text-violet-300" },
  deadline: { label: "Prazos", dot: "bg-amber-500", chip: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  holiday: { label: "Feriados", dot: "bg-rose-500", chip: "bg-rose-500/15 text-rose-700 dark:text-rose-300" },
  exam: { label: "Provas", dot: "bg-fuchsia-500", chip: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300" },
  recess: { label: "Recessos", dot: "bg-teal-500", chip: "bg-teal-500/15 text-teal-700 dark:text-teal-300" },
  activity: { label: "Atividades", dot: "bg-emerald-500", chip: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  assignment: { label: "Trabalhos", dot: "bg-orange-500", chip: "bg-orange-500/15 text-orange-800 dark:text-orange-300" },
};

const categoryKeys = Object.keys(categories) as AcademicEventCategory[];
const weekDays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const emptyDraft = (day = new Date()): EditorDraft => ({
  title: "",
  category: "activity",
  courseKey: "none",
  startDate: format(day, "yyyy-MM-dd"),
  endDate: format(day, "yyyy-MM-dd"),
  description: "",
});

export function CalendarView({ events, courses }: { events: AcademicEvent[]; courses: CalendarCourse[] }) {
  const { createEvent, deleteEvent } = useAcademic();
  const [visibleMonth, setVisibleMonth] = useState(startOfMonth(new Date()));
  const [selectedDay, setSelectedDay] = useState(new Date());
  const [dayDetailsOpen, setDayDetailsOpen] = useState(false);
  const [filters, setFilters] = useState<Set<AcademicEventCategory>>(() => new Set(categoryKeys));
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<NormalizedEvent | null>(null);
  const [draft, setDraft] = useState<EditorDraft>(() => emptyDraft());
  const swipeStartX = useRef<number | null>(null);

  const days = useMemo(() => eachDayOfInterval({
    start: startOfWeek(startOfMonth(visibleMonth), { weekStartsOn: 0 }),
    end: endOfWeek(endOfMonth(visibleMonth), { weekStartsOn: 0 }),
  }), [visibleMonth]);

  const allNormalized = useMemo(() => {
    return events.flatMap((event): NormalizedEvent[] => {
      const start = parseAcademicDate(event.startDate);
      const end = parseAcademicDate(event.endDate) || start;
      if (!start || !end) return [];
      const userCreated = Boolean(event.id && event.source === "Cadastro manual");
      return [{
        ...event,
        id: event.id || `base:${eventKey(event)}`,
        userCreated,
        start,
        end,
      }];
    });
  }, [events]);

  const normalized = useMemo(() => allNormalized.filter((event) => filters.has(event.category)), [allNormalized, filters]);

  function eventsForDay(day: Date) {
    const target = startOfDay(day);
    return normalized.filter((event) => target >= startOfDay(event.start) && target <= startOfDay(event.end));
  }

  const selectedEvents = eventsForDay(selectedDay);
  const monthEvents = useMemo(() => {
    const monthStart = startOfMonth(visibleMonth);
    const monthEnd = endOfMonth(visibleMonth);
    return normalized.filter((event) => event.start <= monthEnd && event.end >= monthStart).sort((first, second) => first.start.getTime() - second.start.getTime());
  }, [normalized, visibleMonth]);

  const upcomingEvents = useMemo(() => {
    const today = startOfDay(new Date());
    return normalized.filter((event) => event.end >= today).sort((first, second) => first.start.getTime() - second.start.getTime());
  }, [normalized]);

  function changeMonth(offset: number) { setVisibleMonth((current) => startOfMonth(addMonths(current, offset))); }
  function goToToday() { const today = new Date(); setVisibleMonth(startOfMonth(today)); setSelectedDay(today); }
  function selectDay(day: Date, showDetails = false) { setSelectedDay(day); if (!isSameMonth(day, visibleMonth)) setVisibleMonth(startOfMonth(day)); if (showDetails) setDayDetailsOpen(true); }
  function toggleFilter(category: AcademicEventCategory) { setFilters((current) => { const next = new Set(current); if (next.has(category)) next.delete(category); else next.add(category); return next; }); }

  function openCreate(day = selectedDay) {
    setEditingEvent(null);
    setDraft(emptyDraft(day));
    setEditorOpen(true);
  }

  function openEdit(event: NormalizedEvent) {
    setEditingEvent(event);
    const linkedCourse = courses.find((course) => course.code === event.courseCode);
    setDraft({ title: event.title, category: event.category, courseKey: linkedCourse ? `${linkedCourse.code}|${linkedCourse.classCode || ""}` : "none", startDate: format(event.start, "yyyy-MM-dd"), endDate: format(event.end, "yyyy-MM-dd"), description: event.description || "" });
    setDayDetailsOpen(false);
    setEditorOpen(true);
  }

  async function saveEvent() {
    if (!draft.title.trim() || !draft.startDate) return;
    const start = parse(draft.startDate, "yyyy-MM-dd", new Date());
    const requestedEnd = parse(draft.endDate || draft.startDate, "yyyy-MM-dd", new Date());
    const end = requestedEnd < start ? start : requestedEnd;
    const linkedCourse = courses.find((course) => `${course.code}|${course.classCode || ""}` === draft.courseKey);
    if (editingEvent?.userCreated) {
      await deleteEvent(editingEvent.id);
    }
    const ok = await createEvent({
      courseId: linkedCourse?.id ?? null,
      title: draft.title.trim(),
      description: draft.description.trim(),
      startDate: format(start, "dd/MM/yyyy"),
      endDate: format(end, "dd/MM/yyyy"),
      category: draft.category,
      courseCode: linkedCourse?.code ?? null,
    });
    if (ok) {
      setSelectedDay(start);
      setVisibleMonth(startOfMonth(start));
      setEditorOpen(false);
    }
  }

  function handleSwipeEnd(clientX: number) {
    if (swipeStartX.current === null) return;
    const distance = clientX - swipeStartX.current;
    swipeStartX.current = null;
    if (Math.abs(distance) >= 48) changeMonth(distance < 0 ? 1 : -1);
  }

  return <div className="min-h-0 flex-1">
    <div className="grid gap-3 md:hidden">
      <div className="grid grid-cols-[1fr_auto] gap-2"><MobileFilters filters={filters} onToggle={toggleFilter} onSelectAll={() => setFilters(new Set(categoryKeys))} onClear={() => setFilters(new Set())} /><Button className="h-full min-h-12 rounded-2xl px-3" onClick={() => openCreate()}><Plus />Adicionar</Button></div>
      <section className="shrink-0 overflow-hidden rounded-3xl border bg-card shadow-sm">
        <MobileCalendarHeader visibleMonth={visibleMonth} count={monthEvents.length} onToday={goToToday} onPrevious={() => changeMonth(-1)} onNext={() => changeMonth(1)} />
        <div className="grid grid-cols-7 border-y bg-muted/30 px-2 text-center text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{weekDays.map((day) => <div key={day} className="py-2">{day}</div>)}</div>
        <div className="touch-pan-y grid grid-cols-7 gap-y-0.5 px-2 py-2" onPointerDown={(event) => { swipeStartX.current = event.clientX; }} onPointerUp={(event) => handleSwipeEnd(event.clientX)} onPointerCancel={() => { swipeStartX.current = null; }}>
          {days.map((day) => {
            const dayEvents = eventsForDay(day);
            const eventCategories = [...new Set(dayEvents.map((event) => event.category))];
            const selected = isSameDay(day, selectedDay);
            return <button key={day.toISOString()} type="button" aria-label={`${format(day, "d 'de' MMMM", { locale: ptBR })}, ${dayEvents.length} eventos`} aria-pressed={selected} onClick={() => selectDay(day, true)} className={cn("relative flex h-11 flex-col items-center justify-center rounded-xl text-xs transition-colors", !isSameMonth(day, visibleMonth) && "text-muted-foreground/45", selected && "bg-primary/12 text-foreground ring-1 ring-primary/35", !selected && "hover:bg-muted/60")}><span className={cn("grid size-7 place-items-center rounded-full", isSameDay(day, new Date()) && "bg-primary font-semibold text-primary-foreground")}>{format(day, "d")}</span><span className="absolute bottom-1 flex h-1 items-center gap-0.5">{eventCategories.slice(0, 3).map((category) => <span key={category} className={cn("size-1 rounded-full", categories[category].dot)} />)}</span></button>;
          })}
        </div>
      </section>
      <UpcomingEvents events={upcomingEvents} onEdit={openEdit} onDelete={(id) => void deleteEvent(id)} mobile />
      <MobileDaySheet open={dayDetailsOpen} onOpenChange={setDayDetailsOpen} day={selectedDay} events={selectedEvents} onEdit={openEdit} onDelete={(id) => void deleteEvent(id)} onAdd={() => { setDayDetailsOpen(false); openCreate(selectedDay); }} />
    </div>

    <div className="hidden min-h-0 gap-4 md:grid md:grid-cols-[minmax(0,1fr)_19rem] lg:h-full xl:grid-cols-[minmax(0,1fr)_21rem]">
      <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-sm">
        <CalendarHeader visibleMonth={visibleMonth} count={monthEvents.length} onAdd={() => openCreate()} onToday={goToToday} onPrevious={() => changeMonth(-1)} onNext={() => changeMonth(1)} />
        <div className="grid shrink-0 grid-cols-7 border-b bg-muted/35 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{weekDays.map((day) => <div key={day} className="py-2">{day}</div>)}</div>
        <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-7 overflow-hidden">
          {days.map((day) => {
            const dayEvents = eventsForDay(day);
            const selected = isSameDay(day, selectedDay);
            return <button key={day.toISOString()} type="button" onClick={() => selectDay(day)} onDoubleClick={() => openCreate(day)} className={cn("group relative min-h-20 overflow-hidden border-b border-r p-1.5 text-left transition hover:bg-muted/50 lg:min-h-0", !isSameMonth(day, visibleMonth) && "bg-muted/25 text-muted-foreground", selected && "bg-primary/[0.06] ring-2 ring-inset ring-primary/40")}><span className={cn("inline-grid size-6 place-items-center rounded-full text-xs", isSameDay(day, new Date()) && "bg-primary font-semibold text-primary-foreground")}>{format(day, "d")}</span><div className="mt-1 grid gap-0.5">{dayEvents.slice(0, 3).map((event) => <span key={event.id} className={cn("block truncate rounded px-1 py-0.5 text-[9px] font-semibold xl:text-[10px]", categories[event.category].chip)}>{!isSameDay(day, event.start) ? "↳ " : ""}{event.title}</span>)}{dayEvents.length > 3 && <span className="px-1 text-[9px] font-semibold text-muted-foreground">+{dayEvents.length - 3} eventos</span>}</div></button>;
          })}
        </div>
      </section>
      <aside className="flex min-h-0 flex-col gap-3 overflow-hidden"><FilterCard filters={filters} onToggle={toggleFilter} onSelectAll={() => setFilters(new Set(categoryKeys))} onClear={() => setFilters(new Set())} /><UpcomingEvents events={upcomingEvents} onEdit={openEdit} onDelete={(id) => void deleteEvent(id)} /></aside>
    </div>
    <EventEditorDialog open={editorOpen} onOpenChange={setEditorOpen} editing={Boolean(editingEvent)} draft={draft} courses={courses} onDraftChange={setDraft} onSave={() => void saveEvent()} />
  </div>;
}

function FilterCard({ filters, onToggle, onSelectAll, onClear }: { filters: Set<AcademicEventCategory>; onToggle: (category: AcademicEventCategory) => void; onSelectAll: () => void; onClear: () => void }) {
  return <section className="shrink-0 rounded-2xl border bg-card p-3 shadow-sm"><div className="mb-2 flex items-center justify-between gap-2"><div><p className="text-xs font-semibold text-primary">Filtros</p><h2 className="text-sm font-semibold">Tipos de evento</h2></div><SlidersHorizontal className="size-4 text-muted-foreground" /></div><div className="grid grid-cols-2 gap-1.5">{categoryKeys.map((category) => { const selected = filters.has(category); return <button key={category} type="button" aria-pressed={selected} onClick={() => onToggle(category)} className={cn("flex min-w-0 items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-[11px] font-semibold transition", selected ? "border-foreground/10 bg-muted/65 text-foreground" : "border-transparent bg-muted/20 text-muted-foreground")}><span className={cn("grid size-4 shrink-0 place-items-center rounded-full", categories[category].dot)}>{selected && <Check className="size-2.5 text-white" strokeWidth={3} />}</span><span className="truncate">{categories[category].label}</span></button>; })}</div><div className="mt-2 flex justify-between gap-2"><Button variant="ghost" size="xs" onClick={onClear} disabled={!filters.size}>Limpar</Button><Button variant="ghost" size="xs" onClick={onSelectAll} disabled={filters.size === categoryKeys.length}>Selecionar todos</Button></div></section>;
}

function UpcomingEvents({ events, onEdit, onDelete, mobile = false }: { events: NormalizedEvent[]; onEdit: (event: NormalizedEvent) => void; onDelete: (id: string) => void; mobile?: boolean }) {
  return <section className={cn("min-h-0 rounded-2xl border bg-card shadow-sm", !mobile && "flex flex-1 flex-col overflow-hidden")}><header className="flex shrink-0 items-center justify-between gap-3 border-b px-3 py-2.5"><div><p className="text-xs font-semibold text-primary">Agenda</p><h2 className="text-sm font-semibold">Próximos eventos</h2></div><Badge variant="outline">{events.length}</Badge></header><div className={cn("grid gap-1.5 p-2.5", !mobile && "min-h-0 overflow-y-auto")}>{events.length ? events.map((event) => <article key={event.id} className="group flex items-start gap-2.5 rounded-xl border bg-muted/20 p-2.5 transition hover:border-primary/25 hover:bg-muted/40"><div className="grid w-9 shrink-0 place-items-center rounded-lg bg-background py-1 text-center shadow-sm"><span className="text-[9px] font-bold uppercase text-muted-foreground">{format(event.start, "MMM", { locale: ptBR })}</span><strong className="text-sm leading-4">{format(event.start, "dd")}</strong></div><div className="min-w-0 flex-1"><div className="flex items-center gap-1.5"><span className={cn("size-1.5 shrink-0 rounded-full", categories[event.category].dot)} /><span className="truncate text-[10px] font-semibold text-muted-foreground">{categories[event.category].label}</span></div><h3 className="mt-0.5 line-clamp-2 text-xs font-semibold leading-4">{event.title}</h3><p className="mt-1 truncate text-[10px] text-muted-foreground">{event.source}</p></div><div className="flex items-center gap-0.5"><Button variant="ghost" size="icon-xs" aria-label={`Editar ${event.title}`} onClick={() => onEdit(event)}><Pencil /></Button>{event.userCreated && <Button variant="ghost" size="icon-xs" aria-label={`Remover ${event.title}`} className="text-muted-foreground hover:text-destructive" onClick={() => onDelete(event.id)}><Trash2 /></Button>}</div></article>) : <p className="rounded-xl border border-dashed p-4 text-center text-xs leading-5 text-muted-foreground">Nenhum próximo evento com os filtros selecionados.</p>}</div></section>;
}

function EventEditorDialog({ open, onOpenChange, editing, draft, courses, onDraftChange, onSave }: { open: boolean; onOpenChange: (open: boolean) => void; editing: boolean; draft: EditorDraft; courses: CalendarCourse[]; onDraftChange: (draft: EditorDraft) => void; onSave: () => void }) {
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl border bg-popover p-5 shadow-2xl sm:max-w-xl sm:p-6"><DialogHeader><div className="mb-1 grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary"><CalendarDays className="size-5" /></div><DialogTitle className="text-xl">{editing ? "Editar evento" : "Adicionar evento"}</DialogTitle><DialogDescription>{editing ? "Sua edição fica salva na sua conta." : "Organize um compromisso e, se quiser, vincule-o a uma disciplina do período."}</DialogDescription></DialogHeader><form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); onSave(); }}><div className="grid gap-1.5"><Label htmlFor="calendar-event-title">Título</Label><Input id="calendar-event-title" className="!h-11 rounded-xl bg-muted/25 px-3" autoFocus value={draft.title} onChange={(event) => onDraftChange({ ...draft, title: event.target.value })} placeholder="Ex.: Prova 1 de Cálculo" required /></div><div className="grid gap-3 rounded-2xl border bg-muted/20 p-3 sm:grid-cols-2"><div className="grid min-w-0 gap-1.5"><Label><Tags className="size-3.5 text-primary" />Tipo de evento</Label><Select value={draft.category} onValueChange={(value) => onDraftChange({ ...draft, category: (value || "activity") as AcademicEventCategory })}><SelectTrigger className="!h-11 w-full rounded-xl border-border/80 bg-background px-3"><span className={cn("size-2 rounded-full", categories[draft.category].dot)} /><SelectValue>{categories[draft.category].label}</SelectValue></SelectTrigger><SelectContent align="start">{categoryKeys.map((category) => <SelectItem key={category} value={category}><span className={cn("size-2 rounded-full", categories[category].dot)} />{categories[category].label}</SelectItem>)}</SelectContent></Select></div><div className="grid min-w-0 gap-1.5"><Label><BookOpen className="size-3.5 text-primary" />Disciplina</Label><Select value={draft.courseKey} onValueChange={(value) => onDraftChange({ ...draft, courseKey: value || "none" })}><SelectTrigger className="!h-11 w-full rounded-xl border-border/80 bg-background px-3"><SelectValue>{draft.courseKey === "none" ? "Sem disciplina" : (() => { const course = courses.find((item) => `${item.code}|${item.classCode || ""}` === draft.courseKey); return course ? `${course.code} · ${course.name}` : "Sem disciplina"; })()}</SelectValue></SelectTrigger><SelectContent align="end"><SelectItem value="none">Sem disciplina vinculada</SelectItem>{courses.map((course) => <SelectItem key={`${course.code}-${course.classCode || ""}`} value={`${course.code}|${course.classCode || ""}`}><BookOpen className="size-3.5 text-primary" /><span className="max-w-72 truncate">{course.code} · {course.name}</span></SelectItem>)}</SelectContent></Select></div></div><div className="grid grid-cols-2 gap-3"><div className="grid gap-1.5"><Label htmlFor="calendar-event-start">Início</Label><Input id="calendar-event-start" className="!h-11 rounded-xl bg-muted/25 px-3" type="date" value={draft.startDate} onChange={(event) => onDraftChange({ ...draft, startDate: event.target.value })} required /></div><div className="grid gap-1.5"><Label htmlFor="calendar-event-end">Término</Label><Input id="calendar-event-end" className="!h-11 rounded-xl bg-muted/25 px-3" type="date" value={draft.endDate} onChange={(event) => onDraftChange({ ...draft, endDate: event.target.value })} /></div></div><div className="grid gap-1.5"><Label htmlFor="calendar-event-description">Descrição</Label><textarea id="calendar-event-description" value={draft.description} onChange={(event) => onDraftChange({ ...draft, description: event.target.value })} placeholder="Detalhes, sala, conteúdo ou observações…" className="min-h-24 resize-y rounded-xl border border-input bg-muted/25 px-3 py-2.5 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/30" /></div><DialogFooter className="mt-1 rounded-b-3xl"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button><Button type="submit" disabled={!draft.title.trim() || !draft.startDate}>{editing ? "Salvar alterações" : "Adicionar evento"}</Button></DialogFooter></form></DialogContent></Dialog>;
}

function MobileDaySheet({ open, onOpenChange, day, events, onEdit, onDelete, onAdd }: { open: boolean; onOpenChange: (open: boolean) => void; day: Date; events: NormalizedEvent[]; onEdit: (event: NormalizedEvent) => void; onDelete: (id: string) => void; onAdd: () => void }) {
  return <Sheet open={open} onOpenChange={onOpenChange}><SheetContent side="bottom" className="max-h-[82dvh] rounded-t-3xl px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"><SheetHeader className="px-0"><div className="mb-1 flex items-center gap-2 text-primary"><CalendarDays className="size-4" /><span className="text-xs font-medium capitalize">{format(day, "EEEE", { locale: ptBR })}</span></div><SheetTitle className="text-lg">{format(day, "d 'de' MMMM", { locale: ptBR })}</SheetTitle><SheetDescription>{events.length ? `${events.length} ${events.length === 1 ? "evento" : "eventos"} nesta data.` : "Nenhum evento com os filtros selecionados."}</SheetDescription></SheetHeader><div className="grid min-h-0 gap-2 overflow-y-auto pb-2">{events.map((event) => <article key={event.id} className="flex items-start gap-3 rounded-2xl border p-3"><span className={cn("mt-1 size-2 shrink-0 rounded-full", categories[event.category].dot)} /><div className="min-w-0 flex-1"><Badge variant="outline">{categories[event.category].label}</Badge><h3 className="mt-2 font-semibold">{event.title}</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">{event.description || event.source}</p></div><Button variant="ghost" size="icon-sm" onClick={() => onEdit(event)} aria-label={`Editar ${event.title}`}><Pencil /></Button>{event.userCreated && <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-destructive" onClick={() => onDelete(event.id)} aria-label={`Remover ${event.title}`}><Trash2 /></Button>}</article>)}</div><SheetFooter className="px-0"><Button onClick={onAdd}><Plus />Adicionar nesta data</Button><SheetClose render={<Button variant="outline" />}>Fechar</SheetClose></SheetFooter></SheetContent></Sheet>;
}

function MobileFilters({ filters, onToggle, onSelectAll, onClear }: { filters: Set<AcademicEventCategory>; onToggle: (category: AcademicEventCategory) => void; onSelectAll: () => void; onClear: () => void }) {
  return <div className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border bg-card/80 px-3 py-2 shadow-sm"><div className="min-w-0"><p className="text-[11px] font-medium text-muted-foreground">Categorias</p><p className="truncate text-xs font-semibold">{filters.size} de {categoryKeys.length} visíveis</p></div><Sheet><SheetTrigger render={<Button variant="outline" size="sm" className="min-h-10 shrink-0" />}><SlidersHorizontal />Filtros</SheetTrigger><SheetContent side="bottom" className="rounded-t-3xl px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"><SheetHeader className="px-0"><SheetTitle>Filtrar calendário</SheetTitle><SheetDescription>Selecione os tipos que devem aparecer.</SheetDescription></SheetHeader><div className="grid grid-cols-2 gap-2 py-4">{categoryKeys.map((category) => { const selected = filters.has(category); return <button key={category} type="button" aria-pressed={selected} onClick={() => onToggle(category)} className={cn("flex min-h-12 items-center gap-2 rounded-2xl border px-3 text-left text-sm font-medium", selected ? "bg-muted/65" : "bg-muted/20 text-muted-foreground")}><span className={cn("grid size-5 place-items-center rounded-full", categories[category].dot)}>{selected && <Check className="size-3 text-white" />}</span>{categories[category].label}</button>; })}</div><SheetFooter className="px-0"><div className="grid grid-cols-2 gap-2"><Button variant="outline" onClick={onClear}>Limpar</Button><Button variant="outline" onClick={onSelectAll}>Todos</Button></div><SheetClose render={<Button />}>Concluir</SheetClose></SheetFooter></SheetContent></Sheet></div>;
}

function MobileCalendarHeader({ visibleMonth, count, onToday, onPrevious, onNext }: { visibleMonth: Date; count: number; onToday: () => void; onPrevious: () => void; onNext: () => void }) {
  return <div className="flex items-center justify-between gap-2 px-3 py-2"><Button className="size-11" variant="ghost" size="icon" aria-label="Mês anterior" onClick={onPrevious}><ChevronLeft /></Button><div className="min-w-0 text-center"><h2 className="truncate text-base font-semibold capitalize">{format(visibleMonth, "MMMM 'de' yyyy", { locale: ptBR })}</h2><p className="text-[11px] text-muted-foreground">{count} eventos · <button type="button" onClick={onToday} className="font-semibold text-primary">Hoje</button></p></div><Button className="size-11" variant="ghost" size="icon" aria-label="Próximo mês" onClick={onNext}><ChevronRight /></Button></div>;
}

function CalendarHeader({ visibleMonth, count, onAdd, onToday, onPrevious, onNext }: { visibleMonth: Date; count: number; onAdd: () => void; onToday: () => void; onPrevious: () => void; onNext: () => void }) {
  return <div className="flex shrink-0 items-center justify-between gap-3 border-b px-3 py-2.5"><div><h2 className="text-lg font-semibold capitalize">{format(visibleMonth, "MMMM 'de' yyyy", { locale: ptBR })}</h2><p className="text-xs text-muted-foreground">{count} eventos neste mês</p></div><div className="flex items-center gap-1"><Button onClick={onAdd}><Plus />Adicionar evento</Button><Button variant="outline" size="sm" onClick={onToday}>Hoje</Button><Button variant="ghost" size="icon" aria-label="Mês anterior" onClick={onPrevious}><ChevronLeft /></Button><Button variant="ghost" size="icon" aria-label="Próximo mês" onClick={onNext}><ChevronRight /></Button></div></div>;
}
