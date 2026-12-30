"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Archive, Bell, BellRing, BookOpen, Building2, Check, CheckCheck, ChevronLeft, ChevronRight, ExternalLink, Filter, LoaderCircle, RefreshCw, SlidersHorizontal, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import type { AcademicNotice, NoticeCategory } from "@/lib/academic-types";
import { useAcademic } from "@/components/academic-provider";
import { LoadingGrid } from "@/components/loading-grid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const categories: Record<NoticeCategory, { label: string; className: string }> = {
  course: { label: "Turma", className: "bg-blue-500/15 text-blue-700 dark:text-blue-300" },
  assessment: { label: "Avaliação", className: "bg-violet-500/15 text-violet-700 dark:text-violet-300" },
  deadline: { label: "Prazo", className: "bg-red-500/15 text-red-700 dark:text-red-300" },
  enrollment: { label: "Matrícula", className: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  coordination: { label: "Coordenação", className: "bg-cyan-500/15 text-cyan-800 dark:text-cyan-300" },
  institutional: { label: "Institucional", className: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300" },
  material: { label: "Material", className: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300" },
  event: { label: "Evento", className: "bg-pink-500/15 text-pink-700 dark:text-pink-300" },
  other: { label: "Outros", className: "bg-muted text-muted-foreground" },
};

const courseCovers: Record<string, string> = {
  AA395: "/images/notice-covers/aa395-applied-informatics.svg",
  AB394: "/images/notice-covers/ab394-web-tools.svg",
  IC242: "/images/notice-covers/ic242-calculus.svg",
  IC593: "/images/notice-covers/ic593-web-systems.svg",
  IC596: "/images/notice-covers/ic596-programming.svg",
  IC597: "/images/notice-covers/ic597-computer-architecture.svg",
  IE277: "/images/notice-covers/ie277-psychology-si.svg",
};

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function compactDate(value: string) {
  const date = new Date(value);
  if (dayKey(date) === dayKey(new Date())) return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(date);
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(date);
}

function dayKey(value: string | Date) {
  const parts = new Intl.DateTimeFormat("en", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(value));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value || "00";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function dayTitle(key?: string) {
  if (!key) return "Sem publicações";
  if (key === dayKey(new Date())) return "Notícias de hoje";
  const [year, month, day] = key.split("-").map(Number);
  return `Destaques de ${new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long" }).format(new Date(year, month - 1, day))}`;
}

function SourceIcon({ notice, className = "size-4" }: { notice: AcademicNotice; className?: string }) {
  if (notice.source === "university") return <Building2 className={className} />;
  if (notice.source === "coordination") return <UserRound className={className} />;
  return <BookOpen className={className} />;
}

function heroDay(notices: AcademicNotice[]) {
  const visible = notices.filter((notice) => !notice.archived).sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  const grouped = new Map<string, AcademicNotice[]>();
  visible.forEach((notice) => {
    const key = dayKey(notice.publishedAt);
    grouped.set(key, [...(grouped.get(key) || []), notice]);
  });
  const today = dayKey(new Date());
  const selectedDay = grouped.has(today) ? today : [...grouped.keys()].filter((key) => key < today).sort((a, b) => b.localeCompare(a))[0] || [...grouped.keys()].sort((a, b) => b.localeCompare(a))[0];
  return { selectedDay, notices: selectedDay ? grouped.get(selectedDay) || [] : [] };
}

function coverFor(notice: AcademicNotice, portalImages: Record<string, string>) {
  if (notice.source === "university") return notice.imageUrl || portalImages[notice.id];
  const code = notice.courseCode?.replace(/\s/g, "").toUpperCase();
  return code ? courseCovers[code] : undefined;
}

export default function NoticesPage() {
  const { snapshot, loading, refresh, syncing, sync } = useAcademic();
  const [category, setCategory] = useState("all");
  const [source, setSource] = useState("all");
  const [view, setView] = useState("all");
  const [activeSlide, setActiveSlide] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [portalImages, setPortalImages] = useState<Record<string, string>>({});
  const filterRef = useRef<HTMLDivElement>(null);
  const notices = useMemo(() => snapshot?.notices || [], [snapshot?.notices]);
  const unread = notices.filter((notice) => !notice.readAt && !notice.archived);
  const feature = useMemo(() => heroDay(notices), [notices]);
  const safeSlide = feature.notices.length ? activeSlide % feature.notices.length : 0;
  const activeNotice = feature.notices[safeSlide];
  const activeFilters = Number(view !== "all") + Number(category !== "all") + Number(source !== "all");
  const filtered = useMemo(() => notices.filter((notice) => {
    if (view === "unread" && (notice.readAt || notice.archived)) return false;
    if (view === "archived" && !notice.archived) return false;
    if (view !== "archived" && notice.archived) return false;
    if (category !== "all" && notice.category !== category) return false;
    if (source !== "all" && notice.source !== source) return false;
    return true;
  }).sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()), [notices, view, category, source]);

  const portalIds = useMemo(() => feature.notices.filter((notice) => notice.source === "university" && !notice.imageUrl).map((notice) => notice.id), [feature.notices]);
  const previousSlide = useCallback(() => setActiveSlide((value) => (value - 1 + feature.notices.length) % feature.notices.length), [feature.notices.length]);
  const nextSlide = useCallback(() => setActiveSlide((value) => (value + 1) % feature.notices.length), [feature.notices.length]);

  useEffect(() => {
    if (!portalIds.length) return;
    const controller = new AbortController();
    void fetch(`/api/notices/media?ids=${encodeURIComponent(portalIds.join(","))}`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() as Promise<{ images?: Record<string, string> }> : undefined)
      .then((payload) => { if (payload?.images) setPortalImages((current) => ({ ...current, ...payload.images })); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [portalIds]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!filterRef.current?.contains(event.target as Node)) setFiltersOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setFiltersOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  async function update(ids: string[], changes: { read?: boolean; archived?: boolean }) {
    if (!ids.length) return;
    const response = await fetch("/api/notices", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids, ...changes }) });
    if (!response.ok) return void toast.error("Não foi possível atualizar os avisos.");
    await refresh();
  }

  if (loading) return <div className="xl:flex xl:h-full xl:min-h-0 xl:flex-col"><EditorialHeading /><div className="xl:min-h-0 xl:flex-1 xl:overflow-auto"><LoadingGrid /></div></div>;

  return <div className="pb-20 lg:pb-8 xl:flex xl:h-full xl:min-h-0 xl:flex-col xl:pb-0">
    <EditorialHeading />
    <div className="grid items-start gap-5 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,1.55fr)_minmax(22rem,.82fr)] xl:items-stretch">
      <section className="xl:h-full xl:min-h-0" aria-label={dayTitle(feature.selectedDay)}>
        {activeNotice ? <HeroCarousel notice={activeNotice} image={coverFor(activeNotice, portalImages)} day={feature.selectedDay} index={safeSlide} total={feature.notices.length} previous={previousSlide} next={nextSlide} select={setActiveSlide} update={update} /> : <div className="grid min-h-[31rem] place-items-center rounded-[2rem] border border-dashed bg-card/40 text-center xl:h-full xl:min-h-0"><div><Bell className="mx-auto size-7 text-muted-foreground" /><h2 className="mt-3 font-semibold">Nenhuma publicação disponível</h2><p className="mt-1 text-sm text-muted-foreground">Sincronize novamente para procurar notícias e avisos.</p></div></div>}
      </section>
      <aside className="flex min-w-0 flex-col xl:h-full xl:min-h-0">
        <CompactStats unread={unread.length} coordination={notices.filter((notice) => notice.source === "coordination").length} university={notices.filter((notice) => notice.source === "university").length} />
        <section className="relative mt-3 flex min-h-0 flex-col overflow-hidden rounded-[1.5rem] border bg-card/55 xl:flex-1">
          <div className="relative z-20 flex items-center justify-between border-b bg-card/85 px-4 py-3 backdrop-blur-sm"><div><h2 className="text-sm font-semibold">Todas as notícias</h2><p className="mt-0.5 text-[11px] text-muted-foreground">{filtered.length} publicações neste filtro</p></div>{activeFilters > 0 && <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] font-semibold text-primary">{activeFilters} {activeFilters === 1 ? "filtro" : "filtros"}</span>}</div>
          <div className="scrollbar-thin grid max-h-[29rem] gap-1.5 overflow-y-auto px-2 pb-14 pt-2 [scrollbar-gutter:stable_both-edges] xl:min-h-0 xl:max-h-none xl:flex-1">
            {filtered.map((notice) => <CompactNotice key={notice.id} notice={notice} update={update} />)}
            {!filtered.length && <div className="px-6 py-14 text-center"><Filter className="mx-auto size-5 text-muted-foreground" /><p className="mt-2 text-sm font-medium">Nenhuma notícia neste filtro</p><button type="button" onClick={() => { setView("all"); setCategory("all"); setSource("all"); }} className="mt-2 text-xs font-medium text-primary">Limpar filtros</button></div>}
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-16 rounded-b-[1.5rem] bg-gradient-to-t from-card via-card/70 to-transparent backdrop-blur-[2px] [mask-image:linear-gradient(to_top,black_20%,rgba(0,0,0,.72)_58%,transparent)]" />
        </section>
      </aside>
    </div>
    <FloatingFilters filterRef={filterRef} open={filtersOpen} setOpen={setFiltersOpen} view={view} setView={setView} category={category} setCategory={setCategory} source={source} setSource={setSource} unread={unread} activeFilters={activeFilters} syncing={syncing} sync={sync} update={update} />
  </div>;
}

function EditorialHeading() {
  return <header className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-[.14em] text-primary">Central de informação</p><h1 className="mt-2 text-3xl font-semibold tracking-[-.045em] sm:text-4xl">Notícias e avisos</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">O que aconteceu na universidade e nas suas turmas, organizado como uma leitura diária.</p></div><p className="text-xs text-muted-foreground">Atualizado com dados do portal institucional</p></header>;
}

function CompactStats({ unread, coordination, university }: { unread: number; coordination: number; university: number }) {
  const items = [{ icon: BellRing, value: unread, label: "não lidos", primary: true }, { icon: BookOpen, value: coordination, label: "Coordenação" }, { icon: Building2, value: university, label: "Universidade" }];
  return <section className="grid grid-cols-3 overflow-hidden rounded-[1.25rem] border bg-card/55" aria-label="Resumo de notícias">{items.map(({ icon: Icon, value, label, primary }, index) => <div key={label} className={cn("flex min-w-0 items-center gap-2.5 px-3 py-3", index > 0 && "border-l")}><span className={cn("grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground", primary && "bg-primary/12 text-primary")}><Icon className="size-4" /></span><div className="min-w-0"><p className="text-sm font-semibold leading-none">{value}</p><p className="mt-1 truncate text-[10px] text-muted-foreground">{label}</p></div></div>)}</section>;
}

function HeroCarousel({ notice, image, day, index, total, previous, next, select, update }: { notice: AcademicNotice; image?: string; day?: string; index: number; total: number; previous: () => void; next: () => void; select: (index: number) => void; update: NoticeUpdate }) {
  const info = categories[notice.category] || categories.other;
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || total <= 1) return;
    const interval = window.setInterval(() => { if (!document.hidden) next(); }, 7_000);
    return () => window.clearInterval(interval);
  }, [index, next, paused, total]);
  return <Dialog onOpenChange={(open) => { setPaused(open); if (open && !notice.readAt) void update([notice.id], { read: true }); }}>
    <article className="group relative h-full min-h-[31rem] overflow-hidden rounded-[2rem] border bg-[#10261d] shadow-[0_24px_70px_-40px_rgba(0,0,0,.65)] sm:min-h-[34rem] xl:min-h-0" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocusCapture={() => setPaused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }} aria-live="polite">
      {image ? <div className="absolute inset-0 scale-[1.01] bg-cover bg-center transition duration-700 group-hover:scale-[1.035]" style={{ backgroundImage: `url("${image.replace(/"/g, "%22")}")` }} /> : <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_25%,rgba(58,178,119,.34),transparent_32%),linear-gradient(135deg,#153d2c,#08140f_70%)]" />}
      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-black/10" />
      <div className="absolute inset-x-0 top-0 flex items-center justify-between p-5 text-white sm:p-6"><div><p className="text-[10px] font-bold uppercase tracking-[.15em] text-white/65">{dayTitle(day)}</p><p className="mt-1 text-xs text-white/85">{notice.source === "coordination" ? "Prioridade acadêmica" : "Seleção editorial"}</p></div><span className="rounded-full border border-white/15 bg-black/20 px-3 py-1.5 text-[10px] font-semibold backdrop-blur-md">{String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}</span></div>
      <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-7">
        <div className="flex flex-wrap items-center gap-2"><Badge className="border-white/10 bg-white/12 text-white backdrop-blur-md">{info.label}</Badge><span className="text-xs text-white/65">{notice.sourceLabel}</span>{!notice.readAt && <span className="size-1.5 rounded-full bg-emerald-400" aria-label="Não lido" />}</div>
        <h2 className="mt-4 max-w-3xl text-2xl font-semibold leading-[1.12] tracking-[-.035em] sm:text-4xl">{notice.title}</h2>
        <p className="mt-3 line-clamp-2 max-w-2xl text-sm leading-6 text-white/70 sm:text-base">{notice.summary}</p>
        <div className="mt-5 flex flex-wrap items-center gap-3"><DialogTrigger render={<button type="button" className="h-10 rounded-xl bg-white px-4 text-xs font-semibold text-black transition hover:bg-white/90" />}>Ler notícia</DialogTrigger>{notice.courseCode && <span className="text-xs font-medium text-emerald-300">{notice.courseCode}{notice.courseName ? ` · ${notice.courseName}` : ""}</span>}<span className="text-xs text-white/55">{compactDate(notice.publishedAt)}</span></div>
        {total > 1 && <div className="mt-6 flex items-center gap-3"><button type="button" onClick={previous} className="grid size-9 place-items-center rounded-full border border-white/15 bg-black/20 backdrop-blur-md transition hover:bg-white/15" aria-label="Notícia anterior"><ChevronLeft className="size-4" /></button><div className="flex min-w-0 flex-1 gap-1.5">{Array.from({ length: total }, (_, itemIndex) => <button key={itemIndex} type="button" onClick={() => select(itemIndex)} aria-label={`Ir para notícia ${itemIndex + 1}`} className={cn("h-1 min-w-1 flex-1 rounded-full bg-white/20 transition", itemIndex === index && "bg-white")} />)}</div><button type="button" onClick={next} className="grid size-9 place-items-center rounded-full border border-white/15 bg-black/20 backdrop-blur-md transition hover:bg-white/15" aria-label="Próxima notícia"><ChevronRight className="size-4" /></button></div>}
      </div>
    </article>
    <NoticeDialog notice={notice} update={update} />
  </Dialog>;
}

type NoticeUpdate = (ids: string[], changes: { read?: boolean; archived?: boolean }) => Promise<void>;

function CompactNotice({ notice, update }: { notice: AcademicNotice; update: NoticeUpdate }) {
  const info = categories[notice.category] || categories.other;
  return <Dialog onOpenChange={(open) => { if (open && !notice.readAt) void update([notice.id], { read: true }); }}>
    <DialogTrigger render={<button type="button" className={cn("group flex w-full min-w-0 gap-3 rounded-xl border border-border/55 bg-background/35 px-3 py-3 text-left transition hover:border-primary/20 hover:bg-muted/70", !notice.readAt && !notice.archived && "border-primary/10 bg-primary/[0.045]")} />}>
      <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground", notice.source === "coordination" && "bg-primary/10 text-primary")}><SourceIcon notice={notice} /></span>
      <span className="min-w-0 flex-1"><span className="flex min-w-0 items-center gap-2"><span className="min-w-0 flex-1 truncate text-xs font-semibold">{notice.title}</span>{!notice.readAt && !notice.archived && <span className="size-1.5 shrink-0 rounded-full bg-primary" />}</span><span className="mt-1 flex min-w-0 items-center gap-1.5 text-[10px] text-muted-foreground"><span className={cn("max-w-28 truncate", notice.source === "coordination" && "font-semibold text-primary")}>{notice.sourceLabel}</span><span>·</span><span className="shrink-0">{compactDate(notice.publishedAt)}</span><Badge className={cn("ml-auto hidden h-5 shrink-0 px-1.5 text-[9px] sm:inline-flex", info.className)}>{info.label}</Badge></span></span>
    </DialogTrigger>
    <NoticeDialog notice={notice} update={update} />
  </Dialog>;
}

function NoticeDialog({ notice, update }: { notice: AcademicNotice; update: NoticeUpdate }) {
  const info = categories[notice.category] || categories.other;
  return <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl p-6 sm:max-w-xl"><DialogHeader><div className="mb-2 flex flex-wrap gap-2"><Badge className={info.className}>{info.label}</Badge><Badge variant="outline">{notice.sourceLabel}</Badge></div><DialogTitle className="pr-8 text-xl leading-7">{notice.title}</DialogTitle><DialogDescription>{dateLabel(notice.publishedAt)}</DialogDescription></DialogHeader><p className="leading-7 text-muted-foreground">{notice.summary}</p>{notice.courseName && <div className="rounded-2xl bg-muted/60 p-4"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Disciplina</p><p className="mt-1 font-semibold">{notice.courseCode} · {notice.courseName}</p>{notice.author && <p className="mt-1 text-sm text-muted-foreground">{notice.author}</p>}</div>}<div className="flex flex-wrap gap-2">{notice.link && <Button asChild><a href={notice.link} target="_blank" rel="noreferrer">Abrir publicação <ExternalLink /></a></Button>}<Button variant="outline" onClick={() => void update([notice.id], { archived: !notice.archived })}><Archive />{notice.archived ? "Restaurar" : "Arquivar"}</Button><Button variant="ghost" onClick={() => void update([notice.id], { read: !notice.readAt })}>{notice.readAt ? "Marcar como não lido" : "Marcar como lido"}</Button></div></DialogContent>;
}

type FilterOption = { value: string; label: string };

function FilterSelect({ label, value, options, icon: Icon, open, setOpen, onChange, align = "left" }: { label: string; value: string; options: FilterOption[]; icon: typeof SlidersHorizontal; open: boolean; setOpen: (open: boolean) => void; onChange: (value: string) => void; align?: "left" | "right" }) {
  const selected = options.find((option) => option.value === value) || options[0];
  return <div className="relative min-w-0">
    <button type="button" onClick={() => setOpen(!open)} aria-label={label} aria-haspopup="listbox" aria-expanded={open} className={cn("flex h-9 w-full min-w-0 items-center gap-2 rounded-xl border border-input bg-background/55 px-2.5 text-left text-[11px] font-medium outline-none transition hover:border-primary/30 hover:bg-muted/45 focus-visible:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/15", open && "border-primary/45 bg-primary/[0.055] ring-2 ring-primary/10")}>
      <span className={cn("grid size-5 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground transition", open && "bg-primary/12 text-primary")}><Icon className="size-3" /></span>
      <span className="min-w-0 flex-1 truncate">{selected.label}</span>
      <ChevronRight className={cn("size-3 shrink-0 rotate-90 text-muted-foreground transition-transform", open && "-rotate-90 text-primary")} />
    </button>
    {open && <div role="listbox" aria-label={label} className={cn("absolute bottom-[calc(100%+.45rem)] z-30 w-max min-w-full max-w-[13rem] rounded-xl border border-border/85 bg-popover/98 p-1.5 shadow-[0_18px_45px_-18px_rgba(0,0,0,.7)] backdrop-blur-xl", align === "right" ? "right-0" : "left-0")}>
      {options.map((option) => {
        const active = option.value === value;
        return <button key={option.value} type="button" role="option" aria-selected={active} onClick={() => { onChange(option.value); setOpen(false); }} className={cn("flex min-h-8 w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground", active && "bg-primary/10 text-primary")}><span className={cn("grid size-4 shrink-0 place-items-center rounded-full border border-border/80", active && "border-primary bg-primary text-primary-foreground")}>{active && <Check className="size-2.5" />}</span><span className="whitespace-nowrap">{option.label}</span></button>;
      })}
    </div>}
  </div>;
}

function FloatingFilters({ filterRef, open, setOpen, view, setView, category, setCategory, source, setSource, unread, activeFilters, syncing, sync, update }: { filterRef: React.RefObject<HTMLDivElement | null>; open: boolean; setOpen: (open: boolean | ((value: boolean) => boolean)) => void; view: string; setView: (value: string) => void; category: string; setCategory: (value: string) => void; source: string; setSource: (value: string) => void; unread: AcademicNotice[]; activeFilters: number; syncing: boolean; sync: (force?: boolean) => Promise<unknown>; update: NoticeUpdate }) {
  const [openSelector, setOpenSelector] = useState<"category" | "source" | null>(null);
  const categoryOptions = [{ value: "all", label: "Todas as categorias" }, ...Object.entries(categories).map(([value, item]) => ({ value, label: item.label }))];
  const sourceOptions = [{ value: "all", label: "Todas as fontes" }, { value: "sigaa", label: "Turmas no SIGAA" }, { value: "coordination", label: "Coordenação" }, { value: "university", label: "Portal institucional" }];
  return <div ref={filterRef} className="fixed bottom-24 right-5 z-50 lg:bottom-6 lg:right-6">
    {open && <div className="absolute bottom-[calc(100%+.75rem)] right-0 w-[20rem] max-w-[calc(100vw-2rem)] rounded-[1.4rem] border border-border/80 bg-popover/96 shadow-[0_24px_70px_-24px_rgba(0,0,0,.55)] backdrop-blur-2xl">
      <div className="flex items-center justify-between border-b px-3.5 py-2.5"><div><p className="text-sm font-semibold">Filtrar notícias</p><p className="mt-0.5 text-[10px] text-muted-foreground">Os destaques permanecem visíveis</p></div><button type="button" onClick={() => { setOpenSelector(null); setOpen(false); }} className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Fechar filtros"><X className="size-4" /></button></div>
      <div className="grid gap-3 p-3">
        <div><p className="mb-1.5 text-[9px] font-semibold uppercase tracking-[.12em] text-muted-foreground">Status</p><div className="grid grid-cols-3 gap-1 rounded-xl bg-muted/65 p-1">{[{ value: "all", label: "Todos" }, { value: "unread", label: `Não lidos · ${unread.length}` }, { value: "archived", label: "Arquivados" }].map((item) => <button key={item.value} type="button" onClick={() => setView(item.value)} className={cn("h-8 rounded-lg px-1.5 text-[10px] font-medium text-muted-foreground transition", view === item.value && "bg-background text-foreground shadow-sm")}>{item.label}</button>)}</div></div>
        <div className="grid grid-cols-2 gap-2">
          <FilterSelect label="Filtrar por categoria" value={category} options={categoryOptions} icon={SlidersHorizontal} open={openSelector === "category"} setOpen={(next) => setOpenSelector(next ? "category" : null)} onChange={setCategory} />
          <FilterSelect label="Filtrar por fonte" value={source} options={sourceOptions} icon={BookOpen} open={openSelector === "source"} setOpen={(next) => setOpenSelector(next ? "source" : null)} onChange={setSource} align="right" />
        </div>
        <div className={cn("grid gap-1.5 border-t pt-2.5", unread.length > 0 ? "grid-cols-3" : "grid-cols-2")}><Button variant="ghost" size="sm" className="min-w-0 px-2 text-[10px]" onClick={() => { setView("all"); setCategory("all"); setSource("all"); }}>Limpar</Button><Button variant="ghost" size="sm" className="min-w-0 px-2 text-[10px]" onClick={() => void sync(true)} disabled={syncing}>{syncing ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}Atualizar</Button>{unread.length > 0 && <Button variant="outline" size="sm" className="min-w-0 px-2 text-[10px]" onClick={() => void update(unread.map((notice) => notice.id), { read: true })}><CheckCheck />Ler todos</Button>}</div>
      </div>
    </div>}
    <button type="button" onClick={() => { if (!open) setOpenSelector(null); setOpen(!open); }} aria-label="Abrir filtros de notícias" aria-expanded={open} className="relative grid size-14 place-items-center rounded-[1.15rem] bg-primary text-primary-foreground shadow-[0_18px_45px_-14px_hsl(var(--primary)/.75)] transition hover:-translate-y-0.5"><SlidersHorizontal className="size-5" />{activeFilters > 0 && <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full border-2 border-background bg-foreground text-[9px] font-bold text-background">{activeFilters}</span>}</button>
  </div>;
}
