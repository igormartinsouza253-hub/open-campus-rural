"use client";

import Link from "next/link";
import {
  ArrowLeft, Bell, BookOpenText, CalendarDays, CheckCircle2, ChevronRight, Circle, Cloud,
  CloudOff, ExternalLink, FileText, FolderOpen, Headphones, Layers3, Link2, Mic, Plus, RefreshCw,
  Search, Sparkles, X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { NotesLectureRecorder } from "@/components/notes-lecture-recorder";
import { NotesMaterialLibrary } from "@/components/notes-material-library";
import type { Note, Notebook, NotebookReminder } from "@/components/notes-campus";
import type { AcademicCourse, AcademicSnapshot } from "@/lib/academic-types";
import { cn } from "@/lib/utils";

type MobileSection = "home" | "materials" | "notes" | "audio" | "record";

type Props = {
  notebooks: Notebook[];
  allNotebooks: Notebook[];
  currentPeriod: string;
  snapshot?: AcademicSnapshot | null;
  online: boolean;
  syncing: boolean;
  activeNotebookId: string | null;
  activeModuleId: string | null;
  activeNoteId: string | null;
  onSelectNotebook: (book: Notebook) => void;
  onSelectModule: (moduleId: string) => void;
  onSelectNote: (noteId: string) => void;
  onBackToLibrary: () => void;
  onBackToNotebook: () => void;
  onBackToModule: () => void;
  onSync: () => void;
  onUpdateReminders: (reminders: NotebookReminder[]) => void;
};

function sameCourse(value: string | undefined, notebook: Notebook) {
  const normalized = value?.trim().toLocaleLowerCase("pt-BR");
  return Boolean(normalized && [notebook.code, notebook.name].some((item) => item.trim().toLocaleLowerCase("pt-BR") === normalized));
}

function relativeDate(value: string) {
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86400000);
  if (days <= 0) return "Hoje";
  if (days === 1) return "Ontem";
  return `${days} dias atrás`;
}

function safeNoteHtml(html: string) {
  if (typeof window === "undefined") return html;
  const document = new DOMParser().parseFromString(html, "text/html");
  document.querySelectorAll("script, iframe, object, embed").forEach((node) => node.remove());
  document.querySelectorAll("*").forEach((node) => {
    for (const attribute of [...node.attributes]) {
      if (attribute.name.toLowerCase().startsWith("on")) node.removeAttribute(attribute.name);
      if (["href", "src"].includes(attribute.name.toLowerCase()) && /^\s*javascript:/i.test(attribute.value)) node.removeAttribute(attribute.name);
    }
  });
  return document.body.innerHTML;
}

export function NotesCampusMobile(props: Props) {
  const {
    notebooks, allNotebooks, currentPeriod, snapshot, online, syncing, activeNotebookId, activeModuleId,
    activeNoteId, onSelectNotebook, onSelectModule, onSelectNote, onBackToLibrary, onBackToNotebook,
    onBackToModule, onSync, onUpdateReminders,
  } = props;
  const [section, setSection] = useState<MobileSection>("home");
  const [query, setQuery] = useState("");
  const [materialRevision, setMaterialRevision] = useState(0);
  const [recordingActive, setRecordingActive] = useState(false);
  const activeNotebook = notebooks.find((book) => book.id === activeNotebookId) || allNotebooks.find((book) => book.id === activeNotebookId);
  const activeModule = activeNotebook?.modules.find((module) => module.id === activeModuleId);
  const activeNote = activeModule?.notes.find((note) => note.id === activeNoteId)
    || activeNotebook?.modules.flatMap((module) => module.notes).find((note) => note.id === activeNoteId);
  const course = snapshot?.courses.find((item) => item.period === activeNotebook?.period && (item.code === activeNotebook?.code || item.name === activeNotebook?.name));

  if (!activeNotebook) {
    const normalized = query.trim().toLocaleLowerCase("pt-BR");
    const visible = notebooks.filter((book) => `${book.name} ${book.code} ${book.professor}`.toLocaleLowerCase("pt-BR").includes(normalized));
    return <div className="notes-mobile min-h-dvh bg-[#f4f6f1] pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-[#20231f] dark:bg-[#111411] dark:text-[#f3f5f1]">
      <header className="sticky top-0 z-20 border-b border-black/7 bg-[#f4f6f1]/95 px-4 pb-3 pt-[calc(.8rem+env(safe-area-inset-top))] backdrop-blur-xl dark:border-white/8 dark:bg-[#111411]/95">
        <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-2xl bg-[#195f42] text-white"><BookOpenText className="size-5"/></span><div className="min-w-0 flex-1"><h1 className="font-semibold">Notes Campus</h1><p className="text-xs text-black/45 dark:text-white/45">Seus estudos de {currentPeriod}</p></div><Link href="/app" aria-label="Fechar Notes Campus" className="grid size-10 place-items-center rounded-xl bg-white text-black/55 shadow-sm dark:bg-white/7 dark:text-white/60"><X className="size-4"/></Link></div>
        <div className="mt-4 flex items-center gap-2"><label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-2xl bg-white px-3 shadow-sm dark:bg-white/7"><Search className="size-4 text-black/35 dark:text-white/35"/><input value={query} onChange={(event) => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="Buscar caderno"/></label><button onClick={onSync} disabled={syncing || !online} aria-label="Sincronizar com o SIGAA" className="grid size-11 place-items-center rounded-2xl bg-white text-[#195f42] shadow-sm disabled:opacity-50 dark:bg-white/7"><RefreshCw className={cn("size-4", syncing && "animate-spin")}/></button></div>
      </header>
      <main className="px-4 py-5">
        <div className="mb-4 flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#267753]">Período atual</p><h2 className="mt-1 text-xl font-semibold">Meus cadernos</h2></div><span className="flex items-center gap-1.5 text-[11px] text-black/40 dark:text-white/40">{online ? <Cloud className="size-3.5 text-[#267753]"/> : <CloudOff className="size-3.5 text-amber-600"/>}{online ? "Online" : "Offline"}</span></div>
        <section className="grid gap-3">{visible.map((book) => { const notes = book.modules.reduce((total, module) => total + module.notes.length, 0); const materials = courseMaterialCount(snapshot, book); const synced = Boolean(!book.custom || book.sourceKey); return <button key={book.id} onClick={() => onSelectNotebook(book)} className="overflow-hidden rounded-[1.25rem] border border-black/7 bg-white text-left shadow-[0_4px_18px_rgba(20,30,20,.05)] dark:border-white/8 dark:bg-[#1d211d]"><div className="h-1.5" style={{ backgroundColor: book.color }}/><div className="flex items-center gap-3 p-4"><span className="grid size-11 shrink-0 place-items-center rounded-2xl text-white" style={{ backgroundColor: book.color }}><BookOpenText className="size-5"/></span><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><h3 className="truncate font-semibold">{book.name}</h3>{synced && <span className="shrink-0 rounded-full bg-[#e7f1e9] px-2 py-0.5 text-[9px] font-bold text-[#195f42] dark:bg-[#244333] dark:text-[#a5ddb9]">SIGAA</span>}</div><p className="mt-1 truncate text-xs text-black/42 dark:text-white/42">{book.code} · {book.professor}</p><p className="mt-2 text-[11px] text-black/35 dark:text-white/35">{book.modules.length} {book.modules.length === 1 ? "módulo" : "módulos"} · {notes} {notes === 1 ? "nota" : "notas"} · {materials} {materials === 1 ? "material" : "materiais"}</p></div><ChevronRight className="size-4 shrink-0 text-black/25 dark:text-white/25"/></div></button>; })}</section>
        {!visible.length && <div className="mt-12 rounded-3xl border border-dashed border-black/12 p-8 text-center dark:border-white/12"><BookOpenText className="mx-auto size-7 text-[#267753]"/><h2 className="mt-3 font-semibold">Nenhum caderno encontrado</h2><p className="mt-1 text-sm text-black/45 dark:text-white/45">Sincronize o SIGAA ou ajuste sua busca.</p></div>}
      </main>
    </div>;
  }

  const goBack = recordingActive ? () => setSection("record") : activeNote ? onBackToModule : activeModule ? onBackToNotebook : onBackToLibrary;
  return <div className="notes-mobile min-h-dvh bg-[#f4f6f1] pb-[calc(5.25rem+env(safe-area-inset-bottom))] text-[#20231f] dark:bg-[#111411] dark:text-[#f3f5f1]">
    <header className="sticky top-0 z-20 border-b border-black/7 bg-[#f4f6f1]/95 px-3 pb-3 pt-[calc(.7rem+env(safe-area-inset-top))] backdrop-blur-xl dark:border-white/8 dark:bg-[#111411]/95"><div className="flex items-center gap-2"><button onClick={goBack} aria-label="Voltar" className="grid size-10 place-items-center rounded-xl bg-white shadow-sm dark:bg-white/7"><ArrowLeft className="size-4"/></button><span className="ml-1 size-2.5 rounded-full" style={{ backgroundColor: activeNotebook.color }}/><div className="min-w-0 flex-1"><h1 className="truncate text-sm font-semibold">{activeNote?.title || activeModule?.name || activeNotebook.name}</h1><p className="truncate text-[11px] text-black/42 dark:text-white/42">{activeNote ? `${activeNotebook.name} · somente leitura` : activeModule ? activeNotebook.name : `${activeNotebook.code} · ${activeNotebook.professor}`}</p></div></div></header>

    <main className="px-4 py-5">
      {activeNote ? <MobileNoteReader note={activeNote}/> : activeModule ? <MobileModule module={activeModule} color={activeNotebook.color} onOpen={onSelectNote}/> : section === "materials" ? <NotesMaterialLibrary key={`${activeNotebook.id}-${materialRevision}`} notebook={activeNotebook} notebooks={allNotebooks} course={course} readOnly={false} compact/> : section === "notes" ? <MobileModules notebook={activeNotebook} onOpen={onSelectModule}/> : !["record", "audio"].includes(section) ? <MobileNotebookHome notebook={activeNotebook} snapshot={snapshot} course={course} onMaterials={() => setSection("materials")} onNotes={() => setSection("notes")} onRecord={() => setSection("record")} onUpdateReminders={onUpdateReminders}/> : null}
      <NotesLectureRecorder noteId={`notebook:${activeNotebook.id}`} course={course} notebook={activeNotebook} onSaved={() => setMaterialRevision((value) => value + 1)} onRecordingChange={setRecordingActive} compact view={activeNote || activeModule ? "hidden" : section === "record" ? "capture" : section === "audio" ? "library" : "hidden"}/>
    </main>

    {!activeNote && !activeModule && <nav aria-label="Navegação do caderno" className="fixed inset-x-3 bottom-[calc(.65rem+env(safe-area-inset-bottom))] z-30 grid grid-cols-5 rounded-[1.35rem] border border-black/8 bg-white/95 p-1.5 shadow-[0_12px_40px_rgba(20,30,20,.18)] backdrop-blur-xl dark:border-white/10 dark:bg-[#202420]/95">{([
      ["home", BookOpenText, "Início"], ["materials", FolderOpen, "Materiais"], ["notes", FileText, "Notas"], ["audio", Headphones, "Áudios"], ["record", Mic, "Gravar"],
    ] as const).map(([id, Icon, label]) => <button key={id} onClick={() => setSection(id)} className={cn("flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl text-[9px] font-semibold text-black/42 dark:text-white/42", section === id && "bg-[#e7f1e9] text-[#195f42] dark:bg-[#244333] dark:text-[#b8dec6]", id === "record" && section !== id && "text-[#b23b35]")}><Icon className="size-[18px]"/>{label}</button>)}</nav>}
  </div>;
}

function courseMaterialCount(snapshot: AcademicSnapshot | null | undefined, notebook: Notebook) {
  return snapshot?.courses.find((course) => course.period === notebook.period && (course.code === notebook.code || course.name === notebook.name))?.materials?.length || 0;
}

function MobileNotebookHome({ notebook, snapshot, course, onMaterials, onNotes, onRecord, onUpdateReminders }: { notebook: Notebook; snapshot?: AcademicSnapshot | null; course?: AcademicCourse; onMaterials: () => void; onNotes: () => void; onRecord: () => void; onUpdateReminders: (items: NotebookReminder[]) => void }) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const notices = (snapshot?.notices || []).filter((notice) => notice.period === notebook.period && (sameCourse(notice.courseCode, notebook) || sameCourse(notice.courseName, notebook))).slice(0, 3);
  const activities = (snapshot?.activities || []).filter((activity) => (!activity.period || activity.period === notebook.period) && (sameCourse(activity.courseCode, notebook) || sameCourse(activity.course, notebook))).slice(0, 3);
  const reminders = notebook.reminders || [];
  const links = notebook.externalLinks || [];
  function addReminder() { if (!title.trim()) return; onUpdateReminders([...reminders, { id: `reminder-${Date.now()}`, title: title.trim(), dueDate: dueDate || undefined, createdAt: new Date().toISOString() }]); setTitle(""); setDueDate(""); setAdding(false); }
  function toggleReminder(id: string) { onUpdateReminders(reminders.map((item) => item.id === id ? { ...item, completed: !item.completed } : item)); }
  const noteCount = notebook.modules.reduce((total, module) => total + module.notes.length, 0);
  return <div className="grid gap-4">
    <section className="relative overflow-hidden rounded-[1.6rem] p-5 text-white shadow-lg" style={{ background: `linear-gradient(135deg, ${notebook.color}, #173f2f)` }}><div className="absolute -right-8 -top-10 size-36 rounded-full bg-white/8"/><p className="text-[10px] font-bold uppercase tracking-[.15em] text-white/60">{notebook.period} · {notebook.code}</p><h2 className="mt-2 max-w-[85%] text-2xl font-semibold leading-tight">{notebook.name}</h2><p className="mt-2 truncate text-xs text-white/65">{notebook.professor}</p><div className="mt-5 grid grid-cols-3 gap-2 text-center"><div className="rounded-2xl bg-white/10 p-2.5"><strong className="block text-lg">{course?.materials?.length || 0}</strong><span className="text-[9px] text-white/60">Materiais</span></div><div className="rounded-2xl bg-white/10 p-2.5"><strong className="block text-lg">{noteCount}</strong><span className="text-[9px] text-white/60">Notas</span></div><div className="rounded-2xl bg-white/10 p-2.5"><strong className="block text-lg">{activities.length}</strong><span className="text-[9px] text-white/60">Atividades</span></div></div></section>
    <section className="grid grid-cols-3 gap-2"><QuickAction icon={<FolderOpen/>} label="Materiais" onClick={onMaterials}/><QuickAction icon={<FileText/>} label="Notas" onClick={onNotes}/><QuickAction icon={<Mic/>} label="Gravar aula" onClick={onRecord} accent/></section>
    {links.length > 0 && <MobileCard title="Atalhos" icon={<Link2/>}><div className="flex gap-2 overflow-x-auto pb-1">{links.map((link) => <a key={link.id} href={link.url} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-2 rounded-xl bg-[#edf3ed] px-3 py-2.5 text-xs font-semibold text-[#195f42] dark:bg-[#244333] dark:text-[#b8dec6]"><ExternalLink className="size-3.5"/>{link.label || "Abrir link"}</a>)}</div></MobileCard>}
    <MobileCard title="Avisos e atividades" icon={<Bell/>}><div className="grid gap-2">{notices.map((notice) => <article key={notice.id} className="rounded-2xl bg-[#f5f7f3] p-3 dark:bg-white/[.04]"><div className="flex items-start gap-2"><MegaphoneDot/><div className="min-w-0"><strong className="line-clamp-2 text-xs leading-5">{notice.title}</strong><p className="mt-1 line-clamp-2 text-[11px] leading-4 text-black/45 dark:text-white/45">{notice.summary}</p><span className="mt-1.5 block text-[9px] font-medium text-black/35 dark:text-white/35">{relativeDate(notice.publishedAt)}</span></div></div></article>)}{activities.map((activity, index) => <article key={`${activity.title}-${index}`} className="flex items-start gap-2 rounded-2xl bg-amber-50 p-3 dark:bg-amber-950/15"><CalendarDays className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300"/><div><strong className="text-xs">{activity.title}</strong><p className="mt-1 text-[10px] text-black/45 dark:text-white/45">Prazo: {new Date(activity.dueDate).toLocaleDateString("pt-BR")}</p></div></article>)}{!notices.length && !activities.length && <p className="py-4 text-center text-xs text-black/40 dark:text-white/40">Nenhum aviso recente para esta matéria.</p>}</div></MobileCard>
    <MobileCard title="Meus lembretes" icon={<CheckCircle2/>} action={<button onClick={() => setAdding(true)} className="flex items-center gap-1 text-[10px] font-semibold text-[#195f42] dark:text-[#b8dec6]"><Plus className="size-3"/>Adicionar</button>}><div className="grid gap-2">{reminders.map((item) => <button key={item.id} onClick={() => toggleReminder(item.id)} className="flex items-start gap-2 rounded-xl bg-[#f5f7f3] p-3 text-left dark:bg-white/[.04]">{item.completed ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#267753]"/> : <Circle className="mt-0.5 size-4 shrink-0 text-black/25 dark:text-white/25"/>}<span className={cn("text-xs leading-5", item.completed && "line-through opacity-45")}>{item.title}{item.dueDate && <small className="block text-[9px] opacity-60">{new Date(`${item.dueDate}T12:00:00`).toLocaleDateString("pt-BR")}</small>}</span></button>)}{!reminders.length && <p className="py-3 text-center text-xs text-black/40 dark:text-white/40">Nenhum lembrete cadastrado.</p>}</div></MobileCard>
    {adding && <div className="fixed inset-0 z-50 flex items-end bg-black/45 p-3" role="dialog" aria-modal="true" aria-labelledby="mobile-reminder-title"><div className="w-full rounded-[1.6rem] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] dark:bg-[#202420]"><div className="flex items-center justify-between"><h2 id="mobile-reminder-title" className="font-semibold">Novo lembrete</h2><button onClick={() => setAdding(false)} className="grid size-9 place-items-center rounded-xl bg-black/5 dark:bg-white/5"><X className="size-4"/></button></div><label className="mt-5 block text-xs font-semibold">Lembrete<input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ex.: Revisar capítulo 4" className="mt-2 h-12 w-full rounded-2xl border border-black/10 bg-transparent px-3 text-sm font-normal outline-none focus:border-[#195f42] dark:border-white/10"/></label><label className="mt-4 block text-xs font-semibold">Data opcional<input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="mt-2 h-12 w-full rounded-2xl border border-black/10 bg-transparent px-3 text-sm font-normal outline-none dark:border-white/10"/></label><button onClick={addReminder} disabled={!title.trim()} className="mt-5 h-12 w-full rounded-2xl bg-[#195f42] text-sm font-semibold text-white disabled:opacity-45">Salvar lembrete</button></div></div>}
  </div>;
}

function MegaphoneDot() { return <span className="mt-1 size-2 shrink-0 rounded-full bg-[#267753] ring-4 ring-[#267753]/10"/>; }
function QuickAction({ icon, label, onClick, accent }: { icon: React.ReactNode; label: string; onClick: () => void; accent?: boolean }) { return <button onClick={onClick} className={cn("flex min-h-20 flex-col items-center justify-center gap-2 rounded-2xl border border-black/7 bg-white text-[10px] font-semibold shadow-sm dark:border-white/8 dark:bg-[#1d211d] [&_svg]:size-5", accent && "border-red-500/15 bg-red-50 text-[#a43f38] dark:bg-red-950/15")}>{icon}{label}</button>; }
function MobileCard({ title, icon, action, children }: { title: string; icon: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) { return <section className="rounded-[1.35rem] border border-black/7 bg-white p-4 shadow-sm dark:border-white/8 dark:bg-[#1d211d]"><header className="mb-3 flex items-center gap-2 text-xs font-semibold [&_svg]:size-4 [&_svg]:text-[#267753]">{icon}<h2>{title}</h2><div className="ml-auto">{action}</div></header>{children}</section>; }

function MobileModules({ notebook, onOpen }: { notebook: Notebook; onOpen: (id: string) => void }) { return <div><div className="mb-4"><p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#267753]">Leitura no celular</p><h2 className="mt-1 text-xl font-semibold">Módulos e notas</h2><p className="mt-1 text-xs text-black/42 dark:text-white/42">As notas podem ser consultadas, mas não editadas.</p></div><section className="grid gap-3">{notebook.modules.map((module, index) => <button key={module.id} onClick={() => onOpen(module.id)} className="flex items-center gap-3 rounded-2xl border border-black/7 bg-white p-4 text-left shadow-sm dark:border-white/8 dark:bg-[#1d211d]"><span className="grid size-10 shrink-0 place-items-center rounded-xl text-white" style={{ backgroundColor: notebook.color }}><Layers3 className="size-4"/></span><span className="min-w-0 flex-1"><strong className="line-clamp-2 text-sm">{module.name}</strong><small className="mt-1 block text-[10px] text-black/40 dark:text-white/40">{module.notes.length} {module.notes.length === 1 ? "nota" : "notas"}</small></span><span className="text-[10px] font-bold text-black/20 dark:text-white/20">{String(index + 1).padStart(2, "0")}</span><ChevronRight className="size-4 text-black/20 dark:text-white/20"/></button>)}</section>{!notebook.modules.length && <div className="rounded-3xl border border-dashed border-black/12 p-8 text-center dark:border-white/12"><Layers3 className="mx-auto size-7 text-[#267753]"/><p className="mt-3 text-sm font-semibold">Nenhum módulo disponível</p></div>}</div>; }

function MobileModule({ module, color, onOpen }: { module: Notebook["modules"][number]; color: string; onOpen: (id: string) => void }) { return <div><div className="mb-4"><p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#267753]">Notas do módulo</p><h2 className="mt-1 text-xl font-semibold">{module.name}</h2></div><section className="grid gap-3">{[...module.notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((note) => <button key={note.id} onClick={() => onOpen(note.id)} className="flex items-center gap-3 rounded-2xl border border-black/7 bg-white p-4 text-left shadow-sm dark:border-white/8 dark:bg-[#1d211d]"><span className="grid size-10 shrink-0 place-items-center rounded-xl text-white" style={{ backgroundColor: color }}><FileText className="size-4"/></span><span className="min-w-0 flex-1"><strong className="line-clamp-2 text-sm">{note.title || "Nota sem título"}</strong><small className="mt-1 block text-[10px] text-black/40 dark:text-white/40">Atualizada {relativeDate(note.updatedAt).toLocaleLowerCase("pt-BR")}</small></span><ChevronRight className="size-4 text-black/20 dark:text-white/20"/></button>)}</section>{!module.notes.length && <p className="rounded-3xl border border-dashed border-black/12 p-8 text-center text-sm text-black/40 dark:border-white/12 dark:text-white/40">Nenhuma nota neste módulo.</p>}</div>; }

function MobileNoteReader({ note }: { note: Note }) { const html = useMemo(() => safeNoteHtml(note.html), [note.html]); return <article className="mobile-note-reader rounded-[1.4rem] border border-black/7 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#1d211d]"><div className="mb-5 flex items-center gap-2 rounded-xl bg-[#f4f6f1] px-3 py-2 text-[10px] font-medium text-black/45 dark:bg-white/5 dark:text-white/45"><Sparkles className="size-3.5 text-[#267753]"/>Visualização móvel · somente leitura</div><h1 className="mb-6 text-2xl font-semibold leading-tight">{note.title || "Nota sem título"}</h1><div className="mobile-note-content" dangerouslySetInnerHTML={{ __html: html }}/></article>; }
