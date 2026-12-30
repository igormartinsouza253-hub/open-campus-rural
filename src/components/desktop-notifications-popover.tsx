"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Bell, Building2, ChevronRight, LoaderCircle } from "lucide-react";
import type { AcademicNotice } from "@/lib/academic-types";
import { useAcademic } from "@/components/academic-provider";
import { cn } from "@/lib/utils";

function timeLabel(value: string) {
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) return "Data não informada";
  const delta = Date.now() - time;
  const days = Math.floor(delta / 86_400_000);
  if (days <= 0) return "Hoje";
  if (days === 1) return "Ontem";
  if (days < 7) return `Há ${days} dias`;
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(time));
}

function latestNotices(notices: AcademicNotice[]) {
  const available = notices
    .filter((notice) => !notice.archived)
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  return { featured: available[0], remaining: available.slice(1, 5) };
}

export function DesktopNotificationsPopover() {
  const { snapshot, loading } = useAcademic();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const notices = useMemo(() => snapshot?.notices || [], [snapshot?.notices]);
  const unreadCount = notices.filter((notice) => !notice.archived && !notice.readAt).length;
  const { featured, remaining } = useMemo(() => latestNotices(notices), [notices]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return <div ref={rootRef} className="relative">
    <button type="button" onClick={() => setOpen((value) => !value)} aria-label={unreadCount ? `Abrir avisos, ${unreadCount} não lidos` : "Abrir avisos"} aria-expanded={open} className={cn("relative grid size-11 place-items-center rounded-[1rem] text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground", open && "bg-muted/70 text-foreground")}>
      <Bell className="size-[18px]" />
      {unreadCount > 0 && <span className="absolute right-2 top-2 grid min-w-3.5 place-items-center rounded-full border-2 border-background bg-primary px-0.5 text-[8px] font-bold leading-[10px] text-primary-foreground">{Math.min(unreadCount, 9)}{unreadCount > 9 ? "+" : ""}</span>}
    </button>

    {open && <div className="absolute right-[-3.6rem] top-[calc(100%+.8rem)] w-[24rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[1.5rem] border border-border/80 bg-popover/96 text-popover-foreground shadow-[0_24px_70px_-24px_rgba(0,0,0,.55)] backdrop-blur-2xl">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div><p className="text-sm font-semibold">Últimos avisos</p><p className="mt-0.5 text-[11px] text-muted-foreground">Resumo da sua vida acadêmica</p></div>
        {unreadCount > 0 && <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] font-semibold text-primary">{unreadCount} não {unreadCount === 1 ? "lido" : "lidos"}</span>}
      </div>

      <div className="max-h-[28rem] overflow-y-auto p-2">
        {loading && <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Carregando avisos…</div>}
        {!loading && !featured && !remaining.length && <div className="px-5 py-9 text-center"><Bell className="mx-auto size-5 text-muted-foreground" /><p className="mt-2 text-sm font-medium">Tudo tranquilo por aqui</p><p className="mt-1 text-xs text-muted-foreground">Novos avisos aparecerão neste painel.</p></div>}

        {featured && <Link href="/app/avisos" onClick={() => setOpen(false)} className="group block rounded-2xl border border-primary/20 bg-primary/[0.07] p-3.5 transition hover:bg-primary/[0.11]">
          <div className="flex items-center gap-2"><span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground"><Building2 className="size-3.5" /></span><span className="rounded-full bg-primary/12 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[.1em] text-primary">{featured.sourceLabel || "Destaque"}</span><span className="ml-auto text-[10px] text-muted-foreground">{timeLabel(featured.publishedAt)}</span></div>
          <p className="mt-3 line-clamp-2 text-sm font-semibold leading-5">{featured.title}</p>
          <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{featured.summary}</p>
          {(featured.courseCode || featured.courseName) && <p className="mt-2 truncate text-[10px] font-medium text-primary">{[featured.courseCode, featured.courseName].filter(Boolean).join(" · ")}</p>}
        </Link>}

        {remaining.length > 0 && <div className={cn("grid gap-0.5", featured && "mt-2")}>
          {remaining.map((notice) => <Link key={notice.id} href="/app/avisos" onClick={() => setOpen(false)} className="group flex min-w-0 gap-3 overflow-hidden rounded-xl px-2.5 py-2.5 transition hover:bg-muted/70"><span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"><Building2 className="size-4" /></span><span className="min-w-0 flex-1 overflow-hidden"><span className="flex min-w-0 items-center gap-2"><span className="min-w-0 flex-1 truncate text-xs font-medium">{notice.title}</span>{!notice.readAt && <span className="size-1.5 shrink-0 rounded-full bg-primary" />}</span><span className="mt-1 flex min-w-0 items-center gap-2 overflow-hidden text-[10px] text-muted-foreground"><span className="max-w-[11rem] truncate">{notice.sourceLabel}</span><span className="shrink-0">·</span><span className="shrink-0">{timeLabel(notice.publishedAt)}</span></span></span><ChevronRight className="mt-2 size-3.5 shrink-0 text-muted-foreground opacity-0 transition group-hover:opacity-100" /></Link>)}
        </div>}
      </div>

      <div className="border-t p-2"><Link href="/app/avisos" onClick={() => setOpen(false)} className="flex h-9 items-center justify-center gap-2 rounded-xl text-xs font-medium text-primary hover:bg-primary/[0.07]">Ver central de avisos <ChevronRight className="size-3.5" /></Link></div>
    </div>}
  </div>;
}
