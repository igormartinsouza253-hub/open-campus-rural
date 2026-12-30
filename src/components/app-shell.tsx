"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, Bell, BookOpen, BookOpenText, CalendarDays, CalendarRange, GraduationCap, Home, LayoutDashboard, MapPinned, Menu, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { StudentProfileDialog } from "@/components/student-profile-dialog";
import { DesktopGlobalSearch } from "@/components/desktop-global-search";
import { DesktopNotificationsPopover } from "@/components/desktop-notifications-popover";
import { useAcademic } from "@/components/academic-provider";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { courseColor } from "@/lib/course-colors";
import { courseRoomId, isCurrentCourse } from "@/lib/course-room";

const areas = [
  { id: "inicio", href: "/app", label: "Início" },
  { id: "academico", href: "/app/academico", label: "Acadêmico" },
  { id: "universidade", href: "/app/busca", label: "Universidade" },
  { id: "notes", href: "/app/notas", label: "Notes" },
] as const;

const areaNavigation = {
  inicio: {
    title: "Início",
    description: "Sua rotina em um só lugar",
    items: [
      { href: "/app", label: "Visão geral", icon: Home },
      { href: "/app/calendario", label: "Calendário", icon: CalendarDays },
      { href: "/app/avisos", label: "Avisos", icon: Bell },
    ],
  },
  academico: {
    title: "Acadêmico",
    description: "Período, turmas e formação",
    items: [
      { href: "/app/academico", label: "Visão geral", icon: LayoutDashboard },
      { href: "/app/academico/grade", label: "Grade", icon: CalendarRange },
      { href: "/app/academico/turmas", label: "Turmas", icon: BookOpen },
      { href: "/app/academico/progresso", label: "Meu curso", icon: BarChart3 },
    ],
  },
  universidade: {
    title: "Universidade",
    description: "Serviços e espaços da UFRRJ",
    items: [
      { href: "/app/busca", label: "Busca Rural", icon: Search },
      { href: "/app/campus", label: "Campus", icon: MapPinned },
    ],
  },
} as const;

const mobileNavigation = [
  { href: "/app", label: "Início", icon: Home },
  { href: "/app/academico", label: "Acadêmico", icon: GraduationCap },
  { href: "/app/calendario", label: "Calendário", icon: CalendarDays },
  { href: "/app/notas", label: "Notes", icon: BookOpenText },
] as const;

const moreNavigation = [
  { href: "/app/avisos", label: "Avisos", icon: Bell },
  { href: "/app/campus", label: "Campus", icon: MapPinned },
  { href: "/app/academico/grade", label: "Grade", icon: CalendarRange },
  { href: "/app/academico/turmas", label: "Turmas", icon: BookOpen },
  { href: "/app/academico/progresso", label: "Meu curso", icon: BarChart3 },
  { href: "/app/busca", label: "Busca Rural", icon: Search },
] as const;

function activeArea(pathname: string) {
  if (pathname.startsWith("/app/notas")) return "notes";
  if (pathname.startsWith("/app/busca") || pathname.startsWith("/app/campus")) return "universidade";
  if (pathname.startsWith("/app/academico") || pathname.startsWith("/app/horarios") || pathname.startsWith("/app/turmas") || pathname.startsWith("/app/curso")) return "academico";
  return "inicio";
}

function isItemActive(pathname: string, href: string) {
  if (href === "/app" || href === "/app/academico") return pathname === href;
  return pathname.startsWith(href);
}

function Brand() {
  return <Link href="/app" className="group flex min-w-0 items-center gap-3" aria-label="Campus Rural — Início">
    <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[#176b45] text-white shadow-[0_1px_2px_rgba(0,0,0,.18)] transition-transform group-hover:scale-[1.03]"><GraduationCap className="size-[17px]" strokeWidth={2} /></span>
    <span className="truncate text-[15px] font-semibold tracking-[-0.025em]">Campus Rural</span>
  </Link>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { snapshot } = useAcademic();
  const currentArea = activeArea(pathname);
  const isNotes = currentArea === "notes";
  const isCalendar = pathname.startsWith("/app/calendario");
  const isNotices = pathname.startsWith("/app/avisos");
  const isCoursesOverview = pathname === "/app/academico/turmas" || pathname === "/app/turmas";
  const contextualNavigation = currentArea === "notes" ? null : areaNavigation[currentArea];
  const currentCourses = currentArea === "academico"
    ? [...new Map((snapshot?.courses || []).filter((course) => isCurrentCourse(course, snapshot?.period)).map((course) => [courseRoomId(course), course])).values()]
      .sort((first, second) => first.name.localeCompare(second.name, "pt-BR"))
    : [];

  useEffect(() => {
    [...areas, ...mobileNavigation, ...moreNavigation].forEach(({ href }) => router.prefetch(href));
  }, [router]);

  return <div className="min-h-dvh w-full bg-background">
    <header className="hidden lg:block">
      <div className="fixed left-4 top-4 z-50 flex h-14 w-56 items-center rounded-[1.4rem] border border-border bg-card/95 px-4 shadow-[0_14px_38px_-18px_rgba(0,0,0,.42)] backdrop-blur-xl supports-[backdrop-filter]:bg-card/88">
        <Brand />
      </div>

      <nav className="fixed left-1/2 top-4 z-50 flex h-14 -translate-x-1/2 items-center gap-1 rounded-[1.4rem] border border-border bg-card/95 p-1.5 shadow-[0_14px_38px_-18px_rgba(0,0,0,.42)] backdrop-blur-xl supports-[backdrop-filter]:bg-card/88" aria-label="Áreas do Campus Rural">
        {areas.map((area) => {
          const active = currentArea === area.id;
          return <Link key={area.id} href={area.href} aria-current={active ? "page" : undefined} className={cn("flex h-11 items-center rounded-[1rem] px-3 text-[13px] font-semibold text-foreground/75 transition-[color,background-color,box-shadow] hover:bg-muted hover:text-foreground xl:px-4", active && "bg-primary/[0.14] text-primary shadow-[inset_0_0_0_1px_hsl(var(--primary)/.14)] hover:bg-primary/[0.18] hover:text-primary")}>{area.label}</Link>;
        })}
      </nav>

      <div className="fixed right-4 top-4 z-50 flex h-14 items-center gap-1 rounded-[1.4rem] border border-border bg-card/95 p-1.5 shadow-[0_14px_38px_-18px_rgba(0,0,0,.42)] backdrop-blur-xl supports-[backdrop-filter]:bg-card/88">
        <DesktopGlobalSearch />
        <DesktopNotificationsPopover />
        <div className="ml-0.5 border-l border-border/70 pl-1.5"><StudentProfileDialog /></div>
      </div>
    </header>

    {contextualNavigation && <aside className="fixed bottom-4 left-4 top-[5.5rem] z-40 hidden w-56 overflow-hidden rounded-[1.75rem] border border-sidebar-border bg-card/95 shadow-[0_18px_48px_-24px_rgba(0,0,0,.44)] backdrop-blur-xl supports-[backdrop-filter]:bg-card/88 lg:block">
      <div className="flex h-full min-h-0 flex-col px-3 pb-4 pt-6">
        <div className="px-3"><h2 className="text-[15px] font-semibold tracking-[-0.02em]">{contextualNavigation.title}</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">{contextualNavigation.description}</p></div>
        <nav className="mt-6 grid gap-0.5" aria-label={`Navegação de ${contextualNavigation.title}`}>
          {contextualNavigation.items.map(({ href, label, icon: Icon }) => {
            const active = isItemActive(pathname, href);
            return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("group flex h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-semibold text-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground", active && "bg-primary/[0.1] text-foreground shadow-[inset_0_0_0_1px_hsl(var(--primary)/.12)]")}><Icon className={cn("size-[17px] opacity-80 transition-opacity group-hover:opacity-100", active && "text-primary opacity-100")} strokeWidth={1.9} /><span>{label}</span>{active && <span className="ml-auto size-1.5 rounded-full bg-primary" aria-hidden="true" />}</Link>;
          })}
        </nav>
        {currentArea === "academico" && currentCourses.length > 0 && <section className="mt-5 min-h-0 border-t border-border/70 pt-4">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-[.13em] text-muted-foreground">Turmas virtuais</p>
          <nav className="scrollbar-thin mt-2 grid max-h-[15rem] gap-1 overflow-y-auto pr-1" aria-label="Atalhos para turmas virtuais">
            {currentCourses.map((course) => {
              const href = `/app/academico/turmas/${courseRoomId(course)}`;
              const active = pathname === href;
              const color = courseColor(course).hex;
              return <Link key={href} href={href} title={course.name} aria-current={active ? "page" : undefined} className={cn("group flex h-8 min-w-0 items-center gap-2.5 rounded-lg px-3 text-[11px] font-semibold text-foreground/70 transition hover:bg-muted/75 hover:text-foreground", active && "bg-muted text-foreground")}>
                <span className="h-4 w-1 shrink-0 rounded-full transition-transform group-hover:scale-y-110" style={{ backgroundColor: color, boxShadow: `0 0 12px ${color}66` }} aria-hidden="true" />
                <span className="truncate">{course.name}</span>
              </Link>;
            })}
          </nav>
        </section>}
        <div className="mt-auto border-t px-3 pt-4"><p className="text-[11px] leading-5 text-muted-foreground">Campus Rural · UFRRJ</p></div>
      </div>
    </aside>}

    <div className={cn("min-w-0 pb-28 lg:pb-0 lg:pt-[5.5rem]", !isNotes && "lg:ml-64")}>
      <header className="glass-panel sticky top-0 z-30 flex items-center justify-between border-b px-5 py-3 lg:hidden"><Brand /><div className="flex items-center gap-1"><Link href="/app/busca" aria-label="Abrir Busca Rural" className="grid size-11 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"><Search className="size-4" /></Link><StudentProfileDialog /></div></header>
      <main className={cn("min-w-0", isNotes ? "lg:h-[calc(100dvh-5.5rem)] lg:overflow-hidden" : "app-main px-5 py-6 sm:px-8 lg:px-7 lg:py-6 2xl:px-9 2xl:py-7", isCalendar && "lg:h-[calc(100dvh-5.5rem)] lg:overflow-hidden", (isNotices || isCoursesOverview) && "xl:h-[calc(100dvh-5.5rem)] xl:overflow-hidden")}>{children}</main>
    </div>

    {!isNotes && <nav className="glass-panel fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 grid grid-cols-5 rounded-[1.4rem] border p-1.5 shadow-2xl shadow-black/15 lg:hidden" aria-label="Navegação móvel">
      {mobileNavigation.map(({ href, label, icon: Icon }) => {
        const active = isItemActive(pathname, href);
        return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-medium text-muted-foreground transition", active && "bg-primary text-primary-foreground shadow-sm")}><Icon className="size-5" /><span className="truncate">{label}</span></Link>;
      })}
      <Sheet>
        <SheetTrigger render={<button type="button" className={cn("flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-medium text-muted-foreground transition", moreNavigation.some(({ href }) => pathname.startsWith(href)) && "bg-primary text-primary-foreground shadow-sm")} aria-label="Abrir mais páginas" />}><Menu className="size-5" /><span>Mais</span></SheetTrigger>
        <SheetContent side="bottom" className="max-h-[82dvh] rounded-t-[2rem] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <SheetHeader className="px-5 pt-5"><SheetTitle className="text-lg">Todas as páginas</SheetTitle><SheetDescription>Acesse recursos acadêmicos, serviços da universidade e sua conta.</SheetDescription></SheetHeader>
          <div className="grid grid-cols-2 gap-2 overflow-y-auto px-4 pb-2">
            {moreNavigation.map(({ href, label, icon: Icon }) => {
              const active = pathname.startsWith(href);
              return <SheetClose key={href} nativeButton={false} render={<Link href={href} aria-current={active ? "page" : undefined} className={cn("flex min-h-16 items-center gap-3 rounded-2xl border bg-card/70 p-4 font-medium text-muted-foreground transition hover:border-primary/30 hover:text-foreground", active && "border-primary/30 bg-primary/[0.08] text-primary")} />}><Icon className="size-5 shrink-0" />{label}</SheetClose>;
            })}
          </div>
        </SheetContent>
      </Sheet>
    </nav>}
  </div>;
}
