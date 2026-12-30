"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, CalendarDays, Clock3, FileText, GraduationCap, LoaderCircle, Search, X } from "lucide-react";
import type { UniversitySearchResult } from "@/lib/university-search-types";
import { cn } from "@/lib/utils";

const RECENT_KEY = "campus-rural-search-recent-v1";
const quickLinks = [
  { id: "quick-calendar", title: "Calendário acadêmico", summary: "Prazos, eventos e feriados", href: "/app/calendario", icon: CalendarDays },
  { id: "quick-classes", title: "Minhas turmas", summary: "Disciplinas, atividades e materiais", href: "/app/academico/turmas", icon: GraduationCap },
  { id: "quick-notes", title: "Notes Campus", summary: "Cadernos e anotações", href: "/app/notas", icon: FileText },
] as const;

function readRecent() {
  try {
    const value = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, 5) : [];
  } catch {
    return [];
  }
}

function resultIcon(result: UniversitySearchResult) {
  if (result.kind === "note") return FileText;
  if (result.kind === "event") return CalendarDays;
  if (["course", "offering", "professor", "curriculum"].includes(result.kind)) return GraduationCap;
  return BookOpen;
}

export function DesktopGlobalSearch() {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState<string[]>(() => typeof window === "undefined" ? [] : readRecent());
  const [results, setResults] = useState<UniversitySearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onShortcut);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onShortcut);
    };
  }, []);

  useEffect(() => {
    const clean = query.trim();
    if (clean.length < 2) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/search?quick=1&q=${encodeURIComponent(clean)}`, { cache: "no-store", signal: controller.signal });
        const payload = await response.json() as { results?: UniversitySearchResult[] };
        if (response.ok) setResults(payload.results || []);
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) setResults([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 180);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  const selectableCount = query.trim().length >= 2 ? results.length + 1 : recent.length + quickLinks.length;
  const statusLabel = useMemo(() => loading ? "Buscando…" : results.length ? `${results.length} sugestões encontradas` : "", [loading, results.length]);

  function remember(value: string) {
    const clean = value.trim();
    if (!clean) return;
    const next = [clean, ...readRecent().filter((item) => item.toLocaleLowerCase("pt-BR") !== clean.toLocaleLowerCase("pt-BR"))].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    setRecent(next);
  }

  function openFullSearch(value = query) {
    const clean = value.trim();
    if (!clean) return;
    remember(clean);
    setOpen(false);
    router.push(`/app/busca?q=${encodeURIComponent(clean)}`);
  }

  function chooseResult(result: UniversitySearchResult) {
    remember(query || result.title);
    setOpen(false);
    if (result.external) window.open(result.href, "_blank", "noopener,noreferrer");
    else router.push(result.href);
  }

  function chooseByIndex(index: number) {
    if (query.trim().length >= 2) {
      if (index < results.length) chooseResult(results[index]);
      else openFullSearch();
      return;
    }
    if (index < recent.length) {
      setQuery(recent[index]);
      requestAnimationFrame(() => inputRef.current?.focus());
      return;
    }
    const link = quickLinks[index - recent.length];
    if (link) {
      setOpen(false);
      router.push(link.href);
    }
  }

  return <div ref={rootRef} className="relative">
    <div className={cn("flex h-11 w-44 items-center rounded-[1rem] border border-border/70 bg-muted/35 transition-[border-color,background-color,box-shadow,width] focus-within:border-primary/45 focus-within:bg-background focus-within:shadow-[0_0_0_3px_hsl(var(--primary)/.08)] xl:w-48 2xl:w-64", open && "border-primary/35 bg-background")}>
      <Search className="ml-3 size-4 shrink-0 text-muted-foreground" />
      <input
        ref={inputRef}
        value={query}
        onChange={(event) => { const value = event.target.value; setQuery(value); setOpen(true); setActiveIndex(-1); setResults([]); setLoading(value.trim().length >= 2); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") { event.preventDefault(); setActiveIndex((value) => Math.min(selectableCount - 1, value + 1)); }
          else if (event.key === "ArrowUp") { event.preventDefault(); setActiveIndex((value) => Math.max(-1, value - 1)); }
          else if (event.key === "Enter") { event.preventDefault(); if (activeIndex >= 0) chooseByIndex(activeIndex); else openFullSearch(); }
          else if (event.key === "Escape") { setOpen(false); inputRef.current?.blur(); }
        }}
        className="h-full min-w-0 flex-1 bg-transparent px-2 text-xs text-foreground outline-none placeholder:text-muted-foreground"
        placeholder="Buscar no Campus"
        role="combobox"
        aria-label="Pesquisar em todo o Campus Rural"
        aria-expanded={open}
        aria-controls="desktop-global-search-results"
        aria-autocomplete="list"
      />
      {query ? <button type="button" onClick={() => { setQuery(""); setResults([]); setLoading(false); setActiveIndex(-1); inputRef.current?.focus(); }} className="mr-1 grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Limpar pesquisa"><X className="size-3.5" /></button> : <kbd className="mr-2 hidden shrink-0 rounded-md border border-border/70 bg-background/70 px-1.5 py-0.5 font-sans text-[9px] text-muted-foreground 2xl:block">⌘ K</kbd>}
    </div>

    {open && <div id="desktop-global-search-results" role="listbox" className="absolute right-[-6.9rem] top-[calc(100%+.8rem)] w-[27rem] overflow-hidden rounded-[1.5rem] border border-border/80 bg-popover/96 text-popover-foreground shadow-[0_24px_70px_-24px_rgba(0,0,0,.55)] backdrop-blur-2xl">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div><p className="text-xs font-semibold">Busca rápida</p><p className="mt-0.5 text-[11px] text-muted-foreground">Disciplinas, páginas, avisos e Notes Campus</p></div>
        {statusLabel && <span className="text-[10px] text-muted-foreground" aria-live="polite">{statusLabel}</span>}
      </div>

      <div className="max-h-[25rem] overflow-y-auto p-2">
        {query.trim().length < 2 ? <>
          {recent.length > 0 && <section>
            <div className="flex items-center justify-between px-2 pb-1 pt-1"><p className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted-foreground">Pesquisas recentes</p><button type="button" onClick={() => { localStorage.removeItem(RECENT_KEY); setRecent([]); }} className="text-[10px] text-muted-foreground hover:text-foreground">Limpar</button></div>
            {recent.map((item, index) => <button key={item} type="button" role="option" aria-selected={activeIndex === index} onMouseEnter={() => setActiveIndex(index)} onClick={() => { setQuery(item); inputRef.current?.focus(); }} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-muted/70", activeIndex === index && "bg-muted/70")}><Clock3 className="size-4 shrink-0 text-muted-foreground" /><span className="truncate">{item}</span></button>)}
          </section>}
          <section className={cn(recent.length && "mt-2 border-t pt-2")}>
            <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[.12em] text-muted-foreground">Acessos rápidos</p>
            {quickLinks.map((item, index) => { const itemIndex = recent.length + index; const Icon = item.icon; return <button key={item.id} type="button" role="option" aria-selected={activeIndex === itemIndex} onMouseEnter={() => setActiveIndex(itemIndex)} onClick={() => { setOpen(false); router.push(item.href); }} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-muted/70", activeIndex === itemIndex && "bg-muted/70")}><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Icon className="size-4" /></span><span className="min-w-0"><span className="block text-sm font-medium">{item.title}</span><span className="block truncate text-[11px] text-muted-foreground">{item.summary}</span></span></button>; })}
          </section>
        </> : <>
          {loading && !results.length && <div className="flex items-center justify-center gap-2 px-4 py-10 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Procurando no seu conteúdo…</div>}
          {!loading && !results.length && <div className="px-5 py-8 text-center"><Search className="mx-auto size-5 text-muted-foreground" /><p className="mt-2 text-sm font-medium">Nenhuma sugestão imediata</p><p className="mt-1 text-xs text-muted-foreground">Abra a pesquisa completa para consultar páginas oficiais.</p></div>}
          {results.map((result, index) => { const Icon = resultIcon(result); return <button key={result.id} type="button" role="option" aria-selected={activeIndex === index} onMouseEnter={() => setActiveIndex(index)} onClick={() => chooseResult(result)} className={cn("flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-muted/70", activeIndex === index && "bg-muted/70")}><span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground", result.source.toLocaleLowerCase("pt-BR").includes("disciplinas") && "bg-primary/12 text-primary")}><Icon className="size-4" /></span><span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="truncate text-sm font-medium">{result.title}</span></span><span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{result.summary}</span></span><ArrowRight className="mt-2 size-3.5 shrink-0 text-muted-foreground" /></button>; })}
          <button type="button" role="option" aria-selected={activeIndex === results.length} onMouseEnter={() => setActiveIndex(results.length)} onClick={() => openFullSearch()} className={cn("mt-1 flex w-full items-center justify-between rounded-xl border border-primary/15 bg-primary/[0.05] px-3 py-2.5 text-left text-xs font-medium text-primary hover:bg-primary/[0.09]", activeIndex === results.length && "bg-primary/[0.09]")}><span>Ver todos os resultados para “{query.trim()}”</span><ArrowRight className="size-3.5" /></button>
        </>}
      </div>
      <div className="flex items-center gap-3 border-t bg-muted/25 px-4 py-2 text-[10px] text-muted-foreground"><span><kbd className="font-sans">↑ ↓</kbd> navegar</span><span><kbd className="font-sans">Enter</kbd> abrir</span><span><kbd className="font-sans">Esc</kbd> fechar</span></div>
    </div>}
  </div>;
}
