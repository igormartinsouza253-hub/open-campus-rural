"use client";

import {
  Archive, Bell, BookOpenText, BrainCircuit, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronRight, Circle, Clock3,
  Cloud, CloudOff, Copy, DatabaseZap, Download, Eye, FilePlus2, Filter, FolderPlus, Grid2X2,
  History, Layers3, LayoutTemplate, Link2, LockKeyhole, Megaphone, PanelLeftClose, PanelLeftOpen, PanelRight, FolderOpen, ExternalLink,
  Pencil, Plus, RefreshCw, Search, Text, Trash2, X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useAcademic } from "@/components/academic-provider";
import { NotesModernEditor, type NotesEditorHandle } from "@/components/notes-modern-editor";
import { NotesMaterialLibrary } from "@/components/notes-material-library";
import { NotesCampusMobile } from "@/components/notes-campus-mobile";
import { NotesConfirmDialog } from "@/components/notes-confirm-dialog";
import { cn } from "@/lib/utils";
import { deleteNoteVersions, readNotesWorkspace, readNoteVersions, saveNotesWorkspace, saveNoteVersion, type StoredNoteVersion } from "@/lib/notes-storage";
import { isCurrentCourse } from "@/lib/academic-insights";
import { courseColor } from "@/lib/course-colors";
import { normalizeNotebookLink, notebookLinkHost, reconcileNotebookMetadata, type NotebookExternalLink } from "@/lib/notebook-links";
import { academicNotebookId, academicNotebookSourceKey, consolidateAcademicNotebooks } from "@/lib/notebook-reconciliation";
import type { AcademicCourse, AcademicSnapshot } from "@/lib/academic-types";

type AcademicLinks = { materialIds?: string[]; activityTitles?: string[]; assessmentLabels?: string[] };
export type Note = { id: string; title: string; html: string; updatedAt: string; lesson?: string; academicLinks?: AcademicLinks };
export type NotebookModule = { id: string; name: string; notes: Note[] };
export type NotebookReminder = { id: string; title: string; dueDate?: string; completed?: boolean; createdAt: string };
export type Notebook = { id: string; name: string; code: string; professor: string; period: string; color: string; custom?: boolean; sourceKey?: string; archivedAt?: string; externalLinks?: NotebookExternalLink[]; reminders?: NotebookReminder[]; modules: NotebookModule[] };
type InsertKind = "lesson" | null;
type NotesSyncState = "local" | "syncing" | "synced" | "conflict" | "error";
type PendingConfirmation = { title: string; description: string; confirmLabel: string; tone?: "danger" | "warning"; action: () => void };
type TrashEntry =
  | { id: string; kind: "notebook"; notebook: Notebook; deletedAt: string }
  | { id: string; kind: "module"; module: NotebookModule; notebookId: string; notebookName: string; period: string; deletedAt: string }
  | { id: string; kind: "note"; note: Note; notebookId: string; moduleId: string; notebookName: string; period: string; deletedAt: string };

const COLORS = ["#176b45", "#5665a8", "#ba6b38", "#8a5b9e", "#397f89", "#a64d59"];
const FALLBACK: Notebook[] = [];
const LEGACY_DEMO_IDS = new Set(["calc", "bio", "hist", "geo"]);

const CURRENT_PERIOD_FILTER = "__current__";
const ALL_PERIODS_FILTER = "__all__";
const PENDING_SYNC_KEY = "notes-campus-pending-sync-v1";
const NOTE_TEMPLATES = [
  { name: "Anotação de aula", description: "Tópicos, conceitos e dúvidas", html: "<h1>Anotação de aula</h1><h2>Objetivos da aula</h2><ul><li>Objetivo principal</li></ul><h2>Conceitos importantes</h2><p>Registre os conceitos apresentados.</p><h2>Dúvidas para revisar</h2><ul><li>O que preciso perguntar ou pesquisar?</li></ul><h2>Resumo em 3 linhas</h2><p>Escreva a síntese da aula.</p>" },
  { name: "Método Cornell", description: "Pistas, notas e síntese", html: "<h1>Notas Cornell</h1><table><tbody><tr><td><strong>Pistas e perguntas</strong></td><td><strong>Anotações principais</strong></td></tr><tr><td>Palavras-chave</td><td>Desenvolva as ideias da aula aqui.</td></tr></tbody></table><h2>Resumo</h2><p>Resuma o conteúdo com suas próprias palavras.</p>" },
  { name: "Lista de exercícios", description: "Problema, resolução e conferência", html: "<h1>Lista de exercícios</h1><h2>Questão 1</h2><p><strong>Enunciado:</strong> </p><p><strong>Dados:</strong> </p><div class=\"math-block\">Desenvolvimento</div><p><strong>Resposta:</strong> </p><p><strong>Conferência:</strong> □ unidades · □ domínio · □ resultado</p>" },
  { name: "Relatório científico", description: "Estrutura para práticas e pesquisa", html: "<h1>Relatório</h1><h2>Objetivo</h2><p></p><h2>Hipótese</h2><p></p><h2>Materiais e método</h2><ol><li>Procedimento</li></ol><h2>Resultados</h2><p></p><h2>Discussão</h2><p></p><h2>Referências</h2><p></p>" },
  { name: "Revisão para prova", description: "Resumo, fórmulas e autoavaliação", html: "<h1>Revisão para prova</h1><h2>O que preciso dominar</h2><ul><li>Tópico</li></ul><h2>Fórmulas e definições</h2><div class=\"note-callout\"><span>∑</span><div><strong>Conceito</strong><br/>Definição ou fórmula.</div></div><h2>Questões que ainda erro</h2><ol><li>Pergunta</li></ol>" },
  { name: "Fichamento ABNT", description: "Referência, síntese, citações e análise", html: "<h1>Fichamento acadêmico</h1><h2>Referência bibliográfica</h2><p>SOBRENOME, Nome. <strong>Título da obra</strong>: subtítulo. Edição. Local: Editora, ano.</p><h2>Ideias centrais</h2><ul><li>Conceito principal</li></ul><h2>Citações diretas</h2><p>\"Trecho citado\" (SOBRENOME, ano, p. 00).</p><h2>Análise crítica</h2><p>Relacione a leitura com a disciplina e outras referências.</p><h2>Palavras-chave</h2><p>Palavra-chave 1; palavra-chave 2; palavra-chave 3.</p>" },
];

function uid(prefix: string) { return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }
function sanitizeNotebooks(books: Notebook[]) {
  return consolidateAcademicNotebooks(books.filter((book) => !(LEGACY_DEMO_IDS.has(book.id) && !book.custom && !book.sourceKey)));
}
function modulesFromCourse(course: AcademicCourse): NotebookModule[] {
  if (course.topics?.length) return course.topics.map((topic, index) => ({ id: `module-${course.code}-${topic.id || index}`, name: topic.title, notes: [] }));
  const planItems = (course.plan?.content || course.plan?.syllabus || "").split(/\r?\n|;|•/).map((item) => item.replace(/^[-–—\d.)\s]+/, "").trim()).filter((item) => item.length > 3).slice(0, 16);
  return planItems.map((name, index) => ({ id: `module-${course.code}-plan-${index}`, name, notes: [] }));
}
function trashNoteIds(entry: TrashEntry) {
  if (entry.kind === "notebook") return entry.notebook.modules.flatMap((module) => module.notes.map((note) => note.id));
  if (entry.kind === "module") return entry.module.notes.map((note) => note.id);
  return [entry.note.id];
}
function mergeNotebooks(local: Notebook[], remote: Notebook[]) {
  const remoteById = new Map(sanitizeNotebooks(remote).map((book) => [book.id, book]));
  const merged = sanitizeNotebooks(local).map((book) => {
    const other = remoteById.get(book.id);
    remoteById.delete(book.id);
    if (!other) return book;
    const remoteModules = new Map(other.modules.map((module) => [module.id, module]));
    const modules = book.modules.map((module) => {
      const remoteModule = remoteModules.get(module.id);
      remoteModules.delete(module.id);
      if (!remoteModule) return module;
      const notes = new Map(remoteModule.notes.map((note) => [note.id, note]));
      for (const note of module.notes) {
        const remoteNote = notes.get(note.id);
        notes.set(note.id, !remoteNote || note.updatedAt >= remoteNote.updatedAt ? note : remoteNote);
      }
      return { ...module, notes: [...notes.values()] };
    });
    return {
      ...other,
      ...book,
      externalLinks: reconcileNotebookMetadata(book.externalLinks, other.externalLinks),
      reminders: reconcileNotebookMetadata(book.reminders, other.reminders),
      modules: [...modules, ...remoteModules.values()],
    };
  });
  return consolidateAcademicNotebooks([...merged, ...remoteById.values()]);
}
function relativeDate(date: string) {
  const days = Math.floor((Date.now() - new Date(date).getTime()) / 86400000);
  if (days <= 0) return "Hoje";
  if (days === 1) return "Ontem";
  return `Há ${days} dias`;
}

function subscribeMobileLayout(callback: () => void) {
  const media = window.matchMedia("(max-width: 767px)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
function mobileLayoutSnapshot() { return window.matchMedia("(max-width: 767px)").matches; }
function mobileLayoutServerSnapshot() { return false; }

export function NotesCampus() {
  const { snapshot, sync: syncSigaa, syncCourse, syncing, syncedAt } = useAcademic();
  const editorRef = useRef<NotesEditorHandle>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncWorkspaceRef = useRef<(next: Notebook[]) => Promise<void>>(async () => undefined);
  const cloudRevision = useRef<number | null>(null);
  const trashRef = useRef<TrashEntry[]>([]);
  const lastVersionAt = useRef<Record<string, number>>({});
  const querySelectionHandled = useRef(false);
  const [notebooks, setNotebooks] = useState<Notebook[]>(FALLBACK);
  const notebooksRef = useRef(notebooks);
  const [activeNotebookId, setActiveNotebookId] = useState<string | null>(null);
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState("");
  const [online, setOnline] = useState(true);
  const [saveState, setSaveState] = useState<"saved" | "saving">("saved");
  const [insert, setInsert] = useState<InsertKind>(null);
  const [newNotebookOpen, setNewNotebookOpen] = useState(false);
  const [newNotebookName, setNewNotebookName] = useState("");
  const [periodFilter, setPeriodFilter] = useState(CURRENT_PERIOD_FILTER);
  const [notebookPendingDelete, setNotebookPendingDelete] = useState<Notebook | null>(null);
  const [trash, setTrash] = useState<TrashEntry[]>([]);
  const [trashOpen, setTrashOpen] = useState(false);
  const [zen, setZen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [versions, setVersions] = useState<StoredNoteVersion[]>([]);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [studyPanelOpen, setStudyPanelOpen] = useState(false);
  const [academicLinksOpen, setAcademicLinksOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [notesSyncState, setNotesSyncState] = useState<NotesSyncState>("local");
  const [inferredPeriod, setInferredPeriod] = useState("");
  const [collapsedPeriods, setCollapsedPeriods] = useState<Record<string, boolean>>({});
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingConfirmation | null>(null);
  const mobileLayout = useSyncExternalStore(subscribeMobileLayout, mobileLayoutSnapshot, mobileLayoutServerSnapshot);

  useEffect(() => {
    const timer = window.setTimeout(() => { const now = new Date(); setInferredPeriod(`${now.getFullYear()}.${now.getMonth() < 6 ? 1 : 2}`); }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      let storedTrash: TrashEntry[] = [];
      try { storedTrash = JSON.parse(localStorage.getItem("notes-campus-trash-v1") || "[]") as TrashEntry[]; } catch { storedTrash = []; }
      const cutoff = Date.now() - 30 * 86400000;
      const activeTrash = storedTrash.filter((entry) => new Date(entry.deletedAt).getTime() >= cutoff);
      const expired = storedTrash.filter((entry) => new Date(entry.deletedAt).getTime() < cutoff);
      trashRef.current = activeTrash;
      setTrash(activeTrash);
      localStorage.setItem("notes-campus-trash-v1", JSON.stringify(activeTrash));
      for (const entry of expired) void deleteNoteVersions(trashNoteIds(entry)).catch(() => undefined);
      void readNotesWorkspace<Notebook[]>().then((stored) => {
        let legacy: Notebook[] | null = null;
        try { legacy = JSON.parse(localStorage.getItem("notes-campus-v1") || "null") as Notebook[] | null; } catch { legacy = null; }
        const available = sanitizeNotebooks(stored?.length ? stored : legacy || []);
        if (!available?.length) {
          notebooksRef.current = [];
          setNotebooks([]);
          localStorage.setItem("notes-campus-v1", "[]");
          void saveNotesWorkspace([]).catch(() => undefined);
          return;
        }
        notebooksRef.current = available;
        setNotebooks(available);
        localStorage.setItem("notes-campus-v1", JSON.stringify(available));
        void saveNotesWorkspace(available).catch(() => undefined);
      }).catch(() => undefined).finally(() => setWorkspaceReady(true));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!workspaceReady || !navigator.onLine) return;
    const controller = new AbortController();
    void fetch("/api/notes-workspace", { signal: controller.signal })
      .then(async (response) => response.ok ? response.json() as Promise<{ workspace: { notebooks: Notebook[]; trash?: TrashEntry[]; preferences?: { periodFilter?: string } } | null; revision: number | null }> : null)
      .then((payload) => {
        if (!payload) return;
        cloudRevision.current = payload.revision;
        if (payload.workspace?.preferences?.periodFilter) setPeriodFilter(payload.workspace.preferences.periodFilter);
        if (payload.workspace?.trash) {
          const mergedTrash = [...new Map([...trashRef.current, ...payload.workspace.trash].map((entry) => [entry.id, entry])).values()];
          trashRef.current = mergedTrash;
          setTrash(mergedTrash);
          localStorage.setItem("notes-campus-trash-v1", JSON.stringify(mergedTrash));
        }
        if (!payload.workspace?.notebooks?.length) {
          void syncNotesWorkspace(notebooksRef.current);
          return;
        }
        const merged = mergeNotebooks(notebooksRef.current, payload.workspace.notebooks);
        notebooksRef.current = merged;
        setNotebooks(merged);
        localStorage.setItem("notes-campus-v1", JSON.stringify(merged));
        void saveNotesWorkspace(merged).catch(() => undefined);
        if (JSON.stringify(merged) !== JSON.stringify(payload.workspace.notebooks)) void syncNotesWorkspace(merged);
        else setNotesSyncState("synced");
      }).catch(() => undefined);
    return () => controller.abort();
  // A sincronização inicial deve ocorrer apenas quando o cache local termina de carregar.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceReady]);

  useEffect(() => {
    if (!workspaceReady || !snapshot) return;
    const currentCourses = snapshot.courses.filter((course) => isCurrentCourse(course, snapshot.period));
    if (currentCourses.length) {
      const timer = window.setTimeout(() => setNotebooks((current) => {
        const consolidated = consolidateAcademicNotebooks(current);
        const personal = consolidated.filter((book) => book.custom && !book.sourceKey);
        const historical = consolidated.filter((book) => (!book.custom || book.sourceKey) && book.period !== snapshot.period && !LEGACY_DEMO_IDS.has(book.id)).map((book) => ({ ...book, archivedAt: book.archivedAt || new Date().toISOString() }));
        const synced = currentCourses.map((course) => {
          const sourceKey = academicNotebookSourceKey(course.period || snapshot.period, course.code);
          const previous = consolidated.find((book) => (!book.custom || book.sourceKey) && academicNotebookSourceKey(book.period, book.code) === sourceKey);
          return {
            ...previous,
            id: academicNotebookId(course.period || snapshot.period, course.code),
            sourceKey,
            name: course.name,
            code: course.code,
            professor: course.professor || "Docente não informado",
            period: course.period || snapshot.period,
            color: courseColor(course).hex,
            archivedAt: undefined,
            externalLinks: previous?.externalLinks,
            reminders: previous?.reminders,
            modules: previous?.modules.some((module) => module.notes.length) ? previous.modules : modulesFromCourse(course),
          } satisfies Notebook;
        });
        const next = consolidateAcademicNotebooks([...synced, ...historical, ...personal]);
        notebooksRef.current = next;
        localStorage.setItem("notes-campus-v1", JSON.stringify(next));
        void saveNotesWorkspace(next).catch(() => undefined);
        return next;
      }), 0);
      return () => window.clearTimeout(timer);
    }
  }, [snapshot, workspaceReady]);

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
    };
    const handleOffline = () => { setOnline(false); setNotesSyncState("local"); };
    if (navigator.onLine) handleOnline(); else handleOffline();
    window.addEventListener("online", handleOnline); window.addEventListener("offline", handleOffline);
    return () => { window.removeEventListener("online", handleOnline); window.removeEventListener("offline", handleOffline); };
  }, []);

  useEffect(() => {
    if (!workspaceReady || !online || localStorage.getItem(PENDING_SYNC_KEY) !== "1") return;
    void syncWorkspaceRef.current(notebooksRef.current);
  }, [online, workspaceReady]);

  useEffect(() => {
    const flushLocalWorkspace = () => {
      localStorage.setItem("notes-campus-v1", JSON.stringify(notebooksRef.current));
      void saveNotesWorkspace(notebooksRef.current).catch(() => undefined);
    };
    const visibility = () => { if (document.visibilityState === "hidden") flushLocalWorkspace(); };
    window.addEventListener("pagehide", flushLocalWorkspace);
    document.addEventListener("visibilitychange", visibility);
    return () => { window.removeEventListener("pagehide", flushLocalWorkspace); document.removeEventListener("visibilitychange", visibility); };
  }, []);

  const activeNotebook = notebooks.find((item) => item.id === activeNotebookId);
  const activeCourse = snapshot?.courses.find((course) => course.code === activeNotebook?.code && course.period === activeNotebook?.period);
  const activeModule = activeNotebook?.modules.find((module) => module.id === activeModuleId);
  const activeNote = activeNotebook?.modules.flatMap((module) => module.notes).find((note) => note.id === activeNoteId);
  const allNotes = useMemo(() => notebooks.flatMap((book) => book.modules.flatMap((module) => module.notes.map((note) => ({ ...note, book })))), [notebooks]);
  const currentPeriod = snapshot?.period || inferredPeriod || notebooks.map((book) => book.period).sort((a, b) => b.localeCompare(a, "pt-BR", { numeric: true }))[0] || "Período atual";
  const selectedPeriod = periodFilter === CURRENT_PERIOD_FILTER ? currentPeriod : periodFilter;
  const availablePeriods = useMemo(() => Array.from(new Set(notebooks.map((book) => book.period).filter(Boolean))).sort((a, b) => b.localeCompare(a, "pt-BR", { numeric: true })), [notebooks]);
  const periodBooks = selectedPeriod === ALL_PERIODS_FILTER ? notebooks : notebooks.filter((book) => book.period === selectedPeriod);
  const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");
  const filteredBooks = periodBooks.filter((book) => `${book.name} ${book.code} ${book.professor} ${book.modules.flatMap((module) => module.notes.map((note) => `${note.title} ${plainText(note.html)}`)).join(" ")}`.toLocaleLowerCase("pt-BR").includes(normalizedQuery));
  const filteredNotes = allNotes.filter((note) => periodBooks.some((book) => book.id === note.book.id) && (!normalizedQuery || `${note.title} ${plainText(note.html)} ${note.book.name} ${note.book.code}`.toLocaleLowerCase("pt-BR").includes(normalizedQuery)));
  const readOnly = Boolean(activeNotebook && activeNotebook.period !== currentPeriod);
  const saveLabel = readOnly ? "Somente leitura" : saveState === "saving" ? "Salvando no dispositivo…" : notesSyncState === "syncing" ? "Sincronizando com a conta…" : notesSyncState === "synced" ? "Sincronizado na conta" : notesSyncState === "error" ? "Salvo no dispositivo · sincronização pendente" : "Salvo no dispositivo";
  const sidebarPeriods = useMemo(() => availablePeriods.map((period) => ({ period, books: notebooks.filter((book) => book.period === period) })), [availablePeriods, notebooks]);

  function syncNotesSigaa() {
    if (activeCourse) return syncCourse(activeCourse);
    return syncSigaa(true, "full");
  }

  useEffect(() => {
    if (!activeNotebook?.period) return;
    const timer = window.setTimeout(() => setCollapsedPeriods((value) => ({ ...value, [activeNotebook.period]: false })), 0);
    return () => window.clearTimeout(timer);
  }, [activeNotebook?.period]);

  useEffect(() => {
    const stored = localStorage.getItem("notes-campus-period-filter");
    const urlFilter = new URLSearchParams(window.location.search).get("period");
    const initial = urlFilter || stored;
    const timer = window.setTimeout(() => { if (initial) setPeriodFilter(initial); }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    localStorage.setItem("notes-campus-period-filter", periodFilter);
    const url = new URL(window.location.href);
    if (periodFilter === CURRENT_PERIOD_FILTER) url.searchParams.delete("period");
    else url.searchParams.set("period", periodFilter);
    window.history.replaceState(window.history.state, "", url);
  }, [periodFilter]);

  useEffect(() => {
    if (periodFilter === CURRENT_PERIOD_FILTER || periodFilter === ALL_PERIODS_FILTER || availablePeriods.includes(periodFilter)) return;
    const timer = window.setTimeout(() => setPeriodFilter(CURRENT_PERIOD_FILTER), 0);
    return () => window.clearTimeout(timer);
  }, [availablePeriods, periodFilter]);

  useEffect(() => {
    if (querySelectionHandled.current) return;
    const search = new URLSearchParams(window.location.search);
    const courseCode = search.get("course")?.toUpperCase();
    const coursePeriod = search.get("period");
    if (!courseCode) {
      querySelectionHandled.current = true;
      return;
    }
    const book = notebooks.find((item) => item.code.toUpperCase() === courseCode && (!coursePeriod || item.period === coursePeriod));
    if (!book) return;
    const requestedNote = search.get("note");
    const notes = book.modules.flatMap((module) => module.notes);
    const selectedNote = notes.find((note) => note.id === requestedNote) || notes[0];
    const selectedModule = book.modules.find((module) => module.notes.some((note) => note.id === selectedNote?.id));
    querySelectionHandled.current = true;
    const timer = window.setTimeout(() => {
      setActiveNotebookId(book.id);
      setActiveModuleId(selectedModule?.id || null);
      setActiveNoteId(selectedNote?.id || null);
      setExpanded((current) => ({
        ...current,
        [book.id]: true,
        ...Object.fromEntries(book.modules.map((module) => [module.id, true])),
      }));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [notebooks]);

  const persist = useCallback((next: Notebook[]) => {
    notebooksRef.current = next;
    localStorage.setItem(PENDING_SYNC_KEY, "1");
    setNotebooks(next); setSaveState("saving");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      localStorage.setItem("notes-campus-v1", JSON.stringify(next));
      void saveNotesWorkspace(next).then(() => { setSaveState("saved"); return syncNotesWorkspace(next); }).catch(() => { setSaveState("saved"); toast.error("Não foi possível atualizar o armazenamento offline."); });
    }, 550);
  // A função usa refs para sempre enviar o workspace mais recente.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function syncNotesWorkspace(next: Notebook[]) {
    if (typeof navigator === "undefined" || !navigator.onLine) { setNotesSyncState("local"); return; }
    setNotesSyncState("syncing");
    try {
      const response = await fetch("/api/notes-workspace", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ baseRevision: cloudRevision.current, workspace: { notebooks: next, trash: trashRef.current, preferences: { periodFilter } } }) });
      if (response.status === 401) { setNotesSyncState("local"); return; }
      const payload = await response.json() as { workspace?: { notebooks?: Notebook[] }; revision?: number; conflict?: boolean };
      if (response.status === 409 && payload.workspace?.notebooks && typeof payload.revision === "number") {
        setNotesSyncState("conflict");
        const merged = mergeNotebooks(next, payload.workspace.notebooks);
        cloudRevision.current = payload.revision;
        notebooksRef.current = merged;
        setNotebooks(merged);
        localStorage.setItem("notes-campus-v1", JSON.stringify(merged));
        await saveNotesWorkspace(merged);
        const retry = await fetch("/api/notes-workspace", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ baseRevision: cloudRevision.current, workspace: { notebooks: merged, trash: trashRef.current, preferences: { periodFilter } } }) });
        if (!retry.ok) throw new Error("SYNC_RETRY_FAILED");
        const saved = await retry.json() as { revision: number };
        cloudRevision.current = saved.revision;
        localStorage.removeItem(PENDING_SYNC_KEY);
        setNotesSyncState("synced");
        toast.success("Alterações de outro dispositivo foram reconciliadas.");
        return;
      }
      if (!response.ok || typeof payload.revision !== "number") throw new Error("SYNC_FAILED");
      cloudRevision.current = payload.revision;
      localStorage.removeItem(PENDING_SYNC_KEY);
      setNotesSyncState("synced");
    } catch {
      setNotesSyncState("error");
    }
  }
  syncWorkspaceRef.current = syncNotesWorkspace;

  useEffect(() => {
    if (!activeNoteId) return;
    const note = notebooksRef.current.flatMap((book) => book.modules.flatMap((module) => module.notes)).find((item) => item.id === activeNoteId);
    if (!note) return;
    if (!lastVersionAt.current[note.id]) {
      lastVersionAt.current[note.id] = Date.now();
      void saveNoteVersion({ id: uid("version"), noteId: note.id, title: note.title, html: note.html, savedAt: new Date().toISOString() }).catch(() => undefined);
    }
  }, [activeNoteId]);

  function openBook(book: Notebook, noteId?: string) {
    setActiveNotebookId(book.id);
    setExpanded((value) => ({ ...value, [book.id]: true }));
    const selectedNotebookModule = noteId ? book.modules.find((item) => item.notes.some((note) => note.id === noteId)) : undefined;
    setActiveModuleId(selectedNotebookModule?.id || null);
    setActiveNoteId(noteId || null);
  }
  function createNote(bookId = activeNotebookId, moduleId?: string) {
    if (!bookId) return;
    const book = notebooksRef.current.find((item) => item.id === bookId);
    const targetModuleId = moduleId || activeModuleId;
    if (!book || book.period !== currentPeriod || !targetModuleId) return;
    const id = uid("note");
    const next = notebooksRef.current.map((item) => item.id !== bookId ? item : ({ ...item, modules: item.modules.map((module) => module.id === targetModuleId ? { ...module, notes: [...module.notes, { id, title: "Nota sem título", html: "<p></p>", updatedAt: new Date().toISOString(), lesson: currentLesson(item) }] } : module) }));
    persist(next); setActiveNotebookId(bookId); setActiveModuleId(targetModuleId); setActiveNoteId(id);
  }
  function currentLesson(book: Notebook) {
    const course = snapshot?.courses.find((item) => item.code === book.code);
    const now = new Date();
    const minutes = now.getHours() * 60 + now.getMinutes();
    const meeting = course?.meetings?.find((item) => item.day === now.getDay() && minutes >= Number(item.start.slice(0, 2)) * 60 + Number(item.start.slice(3, 5)) && minutes <= Number(item.end.slice(0, 2)) * 60 + Number(item.end.slice(3, 5)));
    return meeting ? `Aula de hoje · ${meeting.start}–${meeting.end}${meeting.location ? ` · ${meeting.location}` : ""}` : undefined;
  }
  function createModule() {
    if (!activeNotebookId || readOnly) return;
    const id = uid("module");
    persist(notebooksRef.current.map((book) => book.id === activeNotebookId ? { ...book, modules: [...book.modules, { id, name: `Módulo ${book.modules.length + 1}`, notes: [] }] } : book));
    setExpanded((value) => ({ ...value, [activeNotebookId]: true, [id]: true }));
    setActiveModuleId(id);
    setActiveNoteId(null);
  }
  function createNotebook() {
    if (!newNotebookName.trim()) return;
    const id = uid("book");
    const next = [...notebooks, { id, name: newNotebookName.trim(), code: "PESSOAL", professor: "Caderno pessoal", period: currentPeriod, color: COLORS[notebooks.length % COLORS.length], custom: true, modules: [] }];
    persist(next); setNewNotebookName(""); setNewNotebookOpen(false); openBook(next[next.length - 1]);
  }
  function renameNotebook() {
    if (!activeNotebook?.custom || readOnly) return;
    const name = window.prompt("Novo nome do caderno", activeNotebook.name)?.trim();
    if (!name || name === activeNotebook.name) return;
    persist(notebooksRef.current.map((book) => book.id === activeNotebook.id ? { ...book, name } : book));
  }
  function duplicateNotebook() {
    if (!activeNotebook?.custom || readOnly) return;
    const copy: Notebook = { ...activeNotebook, id: uid("book"), name: `${activeNotebook.name} · cópia`, color: COLORS[(COLORS.indexOf(activeNotebook.color) + 1) % COLORS.length], modules: activeNotebook.modules.map((module) => ({ ...module, id: uid("module"), notes: module.notes.map((note) => ({ ...note, id: uid("note"), updatedAt: new Date().toISOString() })) })) };
    persist([...notebooksRef.current, copy]);
    openBook(copy);
    toast.success("Caderno duplicado.");
  }
  function cycleNotebookColor() {
    if (!activeNotebook?.custom || readOnly) return;
    const color = COLORS[(COLORS.indexOf(activeNotebook.color) + 1) % COLORS.length];
    persist(notebooksRef.current.map((book) => book.id === activeNotebook.id ? { ...book, color } : book));
  }
  function moveNotebook() {
    if (!activeNotebook?.custom || readOnly) return;
    const choices = Array.from(new Set([currentPeriod, ...availablePeriods])).join(", ");
    const period = window.prompt(`Mover para qual período? Opções: ${choices}`, activeNotebook.period)?.trim();
    if (!period || period === activeNotebook.period) return;
    persist(notebooksRef.current.map((book) => book.id === activeNotebook.id ? { ...book, period } : book));
    toast.success(`Caderno movido para ${period}.`);
  }
  function updateNotebookLinks(externalLinks: NotebookExternalLink[], reminders?: NotebookReminder[]) {
    if (!activeNotebookId || readOnly) return;
    persist(notebooksRef.current.map((book) => book.id === activeNotebookId ? { ...book, externalLinks, ...(reminders ? { reminders } : {}) } : book));
  }
  function renameModule() {
    if (!activeNotebookId || !activeModule || readOnly) return;
    const name = window.prompt("Novo nome do módulo", activeModule.name)?.trim();
    if (!name || name === activeModule.name) return;
    persist(notebooksRef.current.map((book) => book.id === activeNotebookId ? { ...book, modules: book.modules.map((module) => module.id === activeModule.id ? { ...module, name } : module) } : book));
  }
  function moveToTrash(entry: TrashEntry) {
    const nextTrash = [entry, ...trashRef.current];
    trashRef.current = nextTrash;
    setTrash(nextTrash);
    localStorage.setItem("notes-campus-trash-v1", JSON.stringify(nextTrash));
  }
  function deleteModule() {
    if (!activeNotebook || !activeModule || readOnly) return;
    const notebook = activeNotebook; const notebookModule = activeModule;
    setPendingConfirmation({ title: "Mover módulo para a lixeira?", description: `“${notebookModule.name}” e suas ${notebookModule.notes.length} ${notebookModule.notes.length === 1 ? "nota" : "notas"} serão removidos deste caderno. Você poderá restaurá-los pela lixeira durante 30 dias.`, confirmLabel: "Mover para a lixeira", action: () => {
      moveToTrash({ id: uid("trash"), kind: "module", module: notebookModule, notebookId: notebook.id, notebookName: notebook.name, period: notebook.period, deletedAt: new Date().toISOString() });
      persist(notebooksRef.current.map((book) => book.id === notebook.id ? { ...book, modules: book.modules.filter((item) => item.id !== notebookModule.id) } : book));
      setActiveModuleId(null); setActiveNoteId(null);
    } });
  }
  function deleteNote(note: Note) {
    if (!activeNotebook || !activeModule || readOnly) return;
    const notebook = activeNotebook; const notebookModule = activeModule;
    setPendingConfirmation({ title: "Mover nota para a lixeira?", description: `“${note.title || "Nota sem título"}” será removida deste módulo. Você poderá restaurá-la pela lixeira durante 30 dias.`, confirmLabel: "Mover para a lixeira", action: () => {
      moveToTrash({ id: uid("trash"), kind: "note", note, notebookId: notebook.id, moduleId: notebookModule.id, notebookName: notebook.name, period: notebook.period, deletedAt: new Date().toISOString() });
      persist(notebooksRef.current.map((book) => book.id === notebook.id ? { ...book, modules: book.modules.map((item) => item.id === notebookModule.id ? { ...item, notes: item.notes.filter((current) => current.id !== note.id) } : item) } : book));
      if (activeNoteId === note.id) setActiveNoteId(null);
    } });
  }
  function requestDeleteNotebook(book: Notebook) {
    if (!book.custom || book.sourceKey) {
      toast.error("Cadernos vinculados ao SIGAA não podem ser excluídos.");
      return;
    }
    setNotebookPendingDelete(book);
  }
  function deleteNotebook() {
    const book = notebookPendingDelete;
    if (!book || !book.custom || book.sourceKey) return;
    moveToTrash({ id: uid("trash"), kind: "notebook", notebook: book, deletedAt: new Date().toISOString() });
    persist(notebooksRef.current.filter((item) => item.id !== book.id));
    setNotebookPendingDelete(null);
    toast.success(`Caderno “${book.name}” movido para a lixeira.`);
  }
  function restoreTrashEntry(entry: TrashEntry) {
    const nextTrash = trashRef.current.filter((item) => item.id !== entry.id);
    trashRef.current = nextTrash;
    setTrash(nextTrash);
    localStorage.setItem("notes-campus-trash-v1", JSON.stringify(nextTrash));
    if (entry.kind === "notebook") {
      if (notebooksRef.current.some((book) => book.id === entry.notebook.id)) return;
      persist([...notebooksRef.current, entry.notebook]);
      toast.success(`Caderno “${entry.notebook.name}” restaurado.`);
      return;
    }
    if (entry.kind === "module") {
      persist(notebooksRef.current.map((book) => book.id === entry.notebookId ? { ...book, modules: [...book.modules, entry.module] } : book));
      toast.success(`Módulo “${entry.module.name}” restaurado.`);
      return;
    }
    persist(notebooksRef.current.map((book) => book.id === entry.notebookId ? { ...book, modules: book.modules.map((module) => module.id === entry.moduleId ? { ...module, notes: [...module.notes, entry.note] } : module) } : book));
    toast.success(`Nota “${entry.note.title}” restaurada.`);
  }
  function purgeTrashEntry(entry: TrashEntry) {
    const nextTrash = trashRef.current.filter((item) => item.id !== entry.id);
    trashRef.current = nextTrash;
    setTrash(nextTrash);
    localStorage.setItem("notes-campus-trash-v1", JSON.stringify(nextTrash));
    localStorage.setItem(PENDING_SYNC_KEY, "1");
    void deleteNoteVersions(trashNoteIds(entry)).catch(() => undefined);
    void syncNotesWorkspace(notebooksRef.current);
  }
  function updateContent(heading: string, html: string) {
    if (!activeNotebookId || !activeNoteId || readOnly) return;
    const noteId = activeNoteId;
    const next = notebooksRef.current.map((book) => book.id !== activeNotebookId ? book : ({ ...book, modules: book.modules.map((module) => ({ ...module, notes: module.notes.map((note) => note.id === noteId ? { ...note, title: heading, html, updatedAt: new Date().toISOString() } : note) })) }));
    notebooksRef.current = next;
    localStorage.setItem(PENDING_SYNC_KEY, "1");
    setSaveState("saving");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      setNotebooks(next);
      localStorage.setItem("notes-campus-v1", JSON.stringify(next));
      void saveNotesWorkspace(next).then(() => { setSaveState("saved"); return syncNotesWorkspace(next); }).catch(() => { setSaveState("saved"); toast.error("Não foi possível atualizar o armazenamento offline."); });
      if (Date.now() - (lastVersionAt.current[noteId] || 0) > 30000) {
        lastVersionAt.current[noteId] = Date.now();
        void saveNoteVersion({ id: uid("version"), noteId, title: heading, html, savedAt: new Date().toISOString() }).catch(() => undefined);
      }
    }, 650);
  }
  function toggleActiveMaterial(materialId: string) {
    if (!activeNotebookId || !activeNoteId || readOnly) return;
    const next = notebooksRef.current.map((book) => book.id !== activeNotebookId ? book : ({ ...book, modules: book.modules.map((module) => ({ ...module, notes: module.notes.map((note) => {
      if (note.id !== activeNoteId) return note;
      const current = note.academicLinks?.materialIds || [];
      const materialIds = current.includes(materialId) ? current.filter((id) => id !== materialId) : [...current, materialId];
      return { ...note, academicLinks: { ...note.academicLinks, materialIds }, updatedAt: new Date().toISOString() };
    }) })) }));
    persist(next);
  }
  async function openHistory() {
    if (!activeNoteId) return;
    setVersions(await readNoteVersions(activeNoteId).catch(() => []));
    setHistoryOpen(true);
  }
  function restoreVersion(version: StoredNoteVersion) {
    if (!editorRef.current || readOnly) return;
    editorRef.current.setContent(version.html);
    setHistoryOpen(false);
    toast.success("Versão restaurada.");
  }
  function applyTemplate(html: string) {
    if (!editorRef.current || readOnly) return;
    setPendingConfirmation({ title: "Aplicar este modelo?", description: "O conteúdo atual da nota será substituído. A versão anterior continuará disponível no histórico.", confirmLabel: "Aplicar modelo", tone: "warning", action: () => { editorRef.current?.setContent(html); setTemplatesOpen(false); } });
  }

  if (mobileLayout) return <NotesCampusMobile
    key={activeNotebookId || "mobile-library"}
    notebooks={notebooks.filter((book) => book.period === currentPeriod)}
    allNotebooks={notebooks}
    currentPeriod={currentPeriod}
    snapshot={snapshot}
    online={online}
    syncing={syncing}
    activeNotebookId={activeNotebookId}
    activeModuleId={activeModuleId}
    activeNoteId={activeNoteId}
    onSelectNotebook={openBook}
    onSelectModule={(moduleId) => { setActiveModuleId(moduleId); setActiveNoteId(null); }}
    onSelectNote={setActiveNoteId}
    onBackToLibrary={() => { setActiveNotebookId(null); setActiveModuleId(null); setActiveNoteId(null); }}
    onBackToNotebook={() => { setActiveModuleId(null); setActiveNoteId(null); }}
    onBackToModule={() => setActiveNoteId(null)}
    onSync={() => void syncNotesSigaa()}
    onUpdateReminders={(reminders) => {
      if (!activeNotebookId) return;
      persist(notebooksRef.current.map((book) => book.id === activeNotebookId ? { ...book, reminders } : book));
    }}
  />;

  if (!activeNotebookId) return <><LibraryView books={filteredBooks} allNotes={filteredNotes} query={query} setQuery={setQuery} online={online} onOpen={openBook} onDelete={requestDeleteNotebook} onTrash={() => setTrashOpen(true)} trashCount={trash.length} onNew={() => setNewNotebookOpen(true)} onReview={() => setReviewOpen(true)} newOpen={newNotebookOpen} newName={newNotebookName} setNewName={setNewNotebookName} createNotebook={createNotebook} closeNew={() => setNewNotebookOpen(false)} currentPeriod={currentPeriod} selectedPeriod={selectedPeriod} periodFilter={periodFilter} setPeriodFilter={setPeriodFilter} availablePeriods={availablePeriods} sigaaCourses={snapshot?.courses.filter((course) => isCurrentCourse(course, snapshot.period)).length || 0} syncedAt={syncedAt} syncing={syncing} onSync={() => void syncNotesSigaa()} />{notebookPendingDelete && <DeleteNotebookDialog notebook={notebookPendingDelete} close={() => setNotebookPendingDelete(null)} confirm={deleteNotebook} />}{trashOpen && <TrashDialog entries={trash} close={() => setTrashOpen(false)} restore={restoreTrashEntry} purge={purgeTrashEntry}/>} {reviewOpen && <ReviewDialog notebooks={notebooks} snapshot={snapshot} close={() => setReviewOpen(false)} onOpen={openBook}/>}</>;

  return (
    <div className="notes-campus flex h-full min-h-0 min-w-[1040px] gap-3 overflow-hidden bg-muted/55 p-3 text-foreground dark:bg-background">
      {!zen && <aside className={cn("flex h-full shrink-0 flex-col overflow-hidden rounded-[1.75rem] border border-sidebar-border bg-card/95 shadow-[0_18px_48px_-24px_rgba(0,0,0,.44)] backdrop-blur-xl transition-[width] duration-200", sidebarOpen ? "w-[292px]" : "w-[72px]") }>
        <div className="flex h-16 items-center gap-2 border-b border-black/8 px-4 dark:border-white/10">
          <button onClick={() => setSidebarOpen((v) => !v)} className="grid size-10 shrink-0 place-items-center rounded-xl hover:bg-black/5 dark:hover:bg-white/5" aria-label="Alternar barra lateral">{sidebarOpen ? <PanelLeftClose className="size-5" /> : <PanelLeftOpen className="size-5" />}</button>
          {sidebarOpen && <button onClick={() => { setActiveNotebookId(null); setActiveModuleId(null); setActiveNoteId(null); }} className="flex min-w-0 flex-1 items-center gap-2.5 text-left font-semibold"><span className="grid size-8 place-items-center rounded-lg bg-[#195f42] text-white"><BookOpenText className="size-4" /></span><span className="truncate">Notes Campus</span></button>}
        </div>
        {sidebarOpen ? <>
          <div className="px-3 py-3">{!readOnly && activeModuleId ? <button onClick={() => createNote()} className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#195f42] text-sm font-semibold text-white shadow-sm hover:bg-[#124c34]"><Plus className="size-4" />Nova nota</button> : <div className="flex h-10 items-center justify-center gap-2 rounded-xl bg-black/[.035] text-xs font-medium text-black/45 dark:bg-white/5 dark:text-white/45">{readOnly ? <><LockKeyhole className="size-3.5"/>Somente leitura</> : "Selecione um módulo"}</div>}</div>
          <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
            <button onClick={() => { setActiveNotebookId(null); setActiveModuleId(null); setActiveNoteId(null); }} className="mb-4 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-black/65 hover:bg-black/5 dark:text-white/65"><Grid2X2 className="size-4" />Todos os cadernos</button>
            <div className="mb-2 flex items-center justify-between px-3"><span className="text-[10px] font-bold uppercase tracking-[.14em] text-black/40 dark:text-white/40">Cadernos por período</span><button onClick={() => setNewNotebookOpen(true)} aria-label="Novo caderno"><Plus className="size-4" /></button></div>
            {sidebarPeriods.map(({ period, books }) => { const collapsed = collapsedPeriods[period] ?? period !== activeNotebook?.period; const periodRegionId = `notes-period-${period.replace(/[^a-z0-9]/gi, "-")}`; return <section key={period} className="mb-2"><button aria-expanded={!collapsed} aria-controls={periodRegionId} onClick={() => setCollapsedPeriods((value) => ({ ...value, [period]: !collapsed }))} className="mb-1 flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.12em] text-muted-foreground hover:bg-muted hover:text-foreground">{collapsed ? <ChevronRight className="size-3"/> : <ChevronDown className="size-3"/>}<span>{period}</span>{period === currentPeriod && <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-[9px] text-primary">Atual</span>}</button>{!collapsed && <div id={periodRegionId}>{books.map((book) => { const bookRegionId = `notes-book-${book.id}`; return <div key={book.id} className="mb-1">
              <div className={cn("flex items-center rounded-xl px-1 py-1 transition-colors hover:bg-sidebar-accent", book.id === activeNotebookId && "bg-primary/10 text-foreground shadow-[inset_0_0_0_1px_rgba(25,95,66,.16)]")}>
                <button type="button" aria-label={`${expanded[book.id] ? "Recolher" : "Expandir"} ${book.name}`} aria-expanded={Boolean(expanded[book.id])} aria-controls={bookRegionId} onClick={() => setExpanded((value) => ({ ...value, [book.id]: !value[book.id] }))} className="grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">{expanded[book.id] ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}</button>
                <button type="button" title={book.name} onClick={() => openBook(book)} className="flex min-w-0 flex-1 items-center gap-2 py-1 pr-1 text-left text-sm"><span className="size-2.5 shrink-0 rounded" style={{ background: book.color }} /><span className="truncate font-medium">{book.name}</span></button>
              </div>
              {expanded[book.id] && <div id={bookRegionId} className="ml-5 border-l border-sidebar-border pl-2">{book.modules.map((module) => { const moduleRegionId = `notes-module-${module.id}`; return <div key={module.id}>
                <div className="flex items-center rounded-lg hover:bg-sidebar-accent">
                  <button type="button" aria-label={`${expanded[module.id] ? "Recolher" : "Expandir"} ${module.name}`} aria-expanded={Boolean(expanded[module.id])} aria-controls={moduleRegionId} onClick={() => setExpanded((value) => ({ ...value, [module.id]: !value[module.id] }))} className="grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground hover:text-foreground">{expanded[module.id] ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}</button>
                  <button type="button" title={module.name} onClick={() => { setExpanded((value) => ({ ...value, [module.id]: true })); setActiveNotebookId(book.id); setActiveModuleId(module.id); setActiveNoteId(null); }} className="min-w-0 flex-1 py-1.5 pr-1 text-left text-xs font-medium text-muted-foreground hover:text-foreground"><span className="block truncate">{module.name}</span></button>
                </div>
                {expanded[module.id] && module.notes.map((note) => <button key={note.id} onClick={() => { setActiveNotebookId(book.id); setActiveModuleId(module.id); setActiveNoteId(note.id); }} className={cn("mb-0.5 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-muted-foreground hover:bg-sidebar-accent hover:text-foreground", note.id === activeNoteId && "bg-primary/[0.12] font-semibold text-primary")}><Text className="size-3.5 shrink-0"/><span className="truncate">{note.title}</span></button>)}
              </div>; })}</div>}
            </div>; })}</div>}</section>; })}
            {!readOnly && <button onClick={createModule} className="mt-3 flex items-center gap-2 px-3 py-2 text-xs font-medium text-black/45 hover:text-[#195f42] dark:text-white/45"><FolderPlus className="size-4" />Novo módulo</button>}
          </nav>
          <div className="border-t border-black/8 p-3 text-xs text-black/45 dark:border-white/10 dark:text-white/45"><div className="flex items-center gap-2">{online ? <Cloud className={cn("size-4", notesSyncState === "error" ? "text-amber-600" : "text-[#267753]")} /> : <CloudOff className="size-4 text-amber-600" />}<span>{!online ? "Modo offline" : notesSyncState === "syncing" ? "Sincronizando notas…" : notesSyncState === "synced" ? "Sincronizado na conta" : notesSyncState === "error" ? "Salvo neste dispositivo" : "Disponível offline"}</span>{notesSyncState === "syncing" ? <RefreshCw className="ml-auto size-3.5 animate-spin"/> : <Check className="ml-auto size-3.5" />}</div></div>
        </> : <div className="flex flex-1 flex-col items-center gap-3 py-4">{!readOnly && activeModuleId && <button onClick={() => createNote()} className="grid size-10 place-items-center rounded-xl bg-[#195f42] text-white"><Plus className="size-5" /></button>}<button onClick={() => { setActiveNotebookId(null); setActiveModuleId(null); setActiveNoteId(null); }} className="grid size-10 place-items-center rounded-xl hover:bg-black/5"><Grid2X2 className="size-5" /></button></div>}
      </aside>}

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-[0_18px_48px_-28px_rgba(0,0,0,.38)]">
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-black/8 px-5 dark:border-white/10">
          {zen && <button onClick={() => setZen(false)} className="grid size-9 place-items-center rounded-lg hover:bg-black/5"><PanelLeftOpen className="size-4" /></button>}
          <div className="flex min-w-0 items-center gap-2 text-sm"><span className="size-2.5 rounded" style={{ background: activeNotebook?.color }} /><button onClick={() => { setActiveModuleId(null); setActiveNoteId(null); }} className="font-medium hover:text-primary">{activeNotebook?.name}</button>{activeModule && <><ChevronRight className="size-3.5 text-muted-foreground" /><button onClick={() => setActiveNoteId(null)} className="max-w-56 truncate text-muted-foreground hover:text-primary">{activeModule.name}</button></>}{activeNote && <><ChevronRight className="size-3.5 text-muted-foreground" /><span className="truncate text-muted-foreground">{activeNote.title}</span></>}</div>
          <div className="ml-auto flex items-center gap-1.5 text-xs text-black/45 dark:text-white/45">{readOnly && <span className="mr-2 flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 font-semibold text-amber-700 dark:bg-amber-950/25 dark:text-amber-300"><LockKeyhole className="size-3.5"/>Período encerrado</span>}{activeNote && <><span className="mr-1 flex items-center gap-1.5">{saveState === "saving" || notesSyncState === "syncing" ? <Clock3 className="size-3.5 animate-pulse" /> : notesSyncState === "error" ? <CloudOff className="size-3.5 text-amber-600" /> : <Check className="size-3.5 text-[#267753]" />}{saveLabel}</span>{!readOnly && <button onClick={() => setTemplatesOpen(true)} title="Modelos acadêmicos" className="grid size-9 place-items-center rounded-lg hover:bg-black/5 dark:hover:bg-white/5"><LayoutTemplate className="size-4" /></button>}<button onClick={() => setAcademicLinksOpen(true)} title="Vínculos com o SIGAA" className={cn("grid size-9 place-items-center rounded-lg hover:bg-black/5 dark:hover:bg-white/5", activeNote.academicLinks && "bg-[#e7f1e9] text-[#195f42] dark:bg-[#244333]")}><Link2 className="size-4"/></button><button onClick={() => void openHistory()} title="Histórico de versões" className="grid size-9 place-items-center rounded-lg hover:bg-black/5 dark:hover:bg-white/5"><History className="size-4" /></button><button onClick={() => setStudyPanelOpen((value) => !value)} title="Ferramentas de estudo" className={cn("grid size-9 place-items-center rounded-lg hover:bg-black/5 dark:hover:bg-white/5", studyPanelOpen && "bg-[#e7f1e9] text-[#195f42] dark:bg-[#244333]")}><BrainCircuit className="size-4" /></button><button onClick={() => setZen((v) => !v)} className="rounded-lg px-2.5 py-2 hover:bg-black/5 dark:hover:bg-white/5">Foco</button><button onClick={() => window.print()} className="flex items-center gap-1.5 rounded-lg border border-black/10 px-3 py-2 font-medium text-black/65 hover:bg-black/5 dark:border-white/10 dark:text-white/65"><Download className="size-3.5" />PDF</button></>}</div>
        </header>

        {!activeModule ? <NotebookOverview notebook={activeNotebook!} notebooks={notebooks} course={snapshot?.courses.find((course) => course.code === activeNotebook?.code && course.period === activeNotebook?.period)} readOnly={readOnly} onOpenModule={(module) => { setActiveModuleId(module.id); setActiveNoteId(null); }} onCreateModule={createModule} onRename={renameNotebook} onDuplicate={duplicateNotebook} onCycleColor={cycleNotebookColor} onMove={moveNotebook} onUpdateLinks={updateNotebookLinks} /> : !activeNote ? <ModuleOverview notebook={activeNotebook!} module={activeModule} readOnly={readOnly} onOpenNote={(note) => setActiveNoteId(note.id)} onCreateNote={() => createNote(activeNotebookId, activeModule.id)} onRename={renameModule} onDeleteModule={deleteModule} onDeleteNote={deleteNote} /> : <NotesModernEditor ref={editorRef} key={activeNote.id} note={activeNote} notebook={{ id: activeNotebook!.id, name: activeNotebook!.name, code: activeNotebook!.code, period: activeNotebook!.period }} readOnly={readOnly} course={snapshot?.courses.find((course) => course.code === activeNotebook?.code && course.period === activeNotebook?.period)} activities={snapshot?.activities.filter((activity) => activity.courseCode === activeNotebook?.code || activity.course === activeNotebook?.name) || []} relatedNotes={allNotes.filter((note) => note.id !== activeNote.id).map((note) => ({ id: note.id, title: note.title, html: note.html, notebook: note.book.name }))} linkedMaterialIds={activeNote.academicLinks?.materialIds || []} onToggleMaterial={toggleActiveMaterial} onChange={updateContent} meta={<><div className="mb-3 flex items-center gap-2 border-b border-black/7 pb-4 text-xs text-black/40 dark:border-white/8 dark:text-white/40"><span>{activeNotebook?.code}</span><span>·</span><button disabled={readOnly} onClick={() => setInsert("lesson")} className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1 disabled:cursor-default", activeNote.lesson ? "bg-[#e7f1e9] text-[#236848] dark:bg-[#244333] dark:text-[#a5ddb9]" : "bg-black/5")}><Link2 className="size-3" />{activeNote.lesson || "Vincular a uma aula"}</button><span className="ml-auto">Editado {relativeDate(activeNote.updatedAt).toLowerCase()}</span></div>{activeNote.academicLinks && <div className="mb-3 flex flex-wrap gap-2 text-[10px] font-semibold text-[#195f42]">{(activeNote.academicLinks.materialIds?.length || 0) > 0 && <span className="rounded-full bg-[#e7f1e9] px-2.5 py-1 dark:bg-[#244333]">{activeNote.academicLinks.materialIds!.length} materiais</span>}{(activeNote.academicLinks.activityTitles?.length || 0) > 0 && <span className="rounded-full bg-[#e7f1e9] px-2.5 py-1 dark:bg-[#244333]">{activeNote.academicLinks.activityTitles!.length} atividades</span>}{(activeNote.academicLinks.assessmentLabels?.length || 0) > 0 && <span className="rounded-full bg-[#e7f1e9] px-2.5 py-1 dark:bg-[#244333]">{activeNote.academicLinks.assessmentLabels!.length} avaliações</span>}</div>}</>}/>} 
      </main>

      {studyPanelOpen && activeNote && <StudyPanel note={activeNote} close={() => setStudyPanelOpen(false)} />}

      {insert && <InsertDialog close={() => setInsert(null)} notebook={activeNotebook} updateLesson={(lesson) => {
        if (!activeNotebookId || !activeNoteId) return;
        persist(notebooksRef.current.map((book) => book.id !== activeNotebookId ? book : ({ ...book, modules: book.modules.map((module) => ({ ...module, notes: module.notes.map((note) => note.id === activeNoteId ? { ...note, lesson } : note) })) })));
      }} />}
      {newNotebookOpen && <NewNotebookDialog name={newNotebookName} setName={setNewNotebookName} close={() => setNewNotebookOpen(false)} create={createNotebook} />}
      {templatesOpen && <TemplatesDialog close={() => setTemplatesOpen(false)} apply={applyTemplate} />}
      {historyOpen && <HistoryDialog versions={versions} close={() => setHistoryOpen(false)} restore={restoreVersion} />}
      {academicLinksOpen && activeNote && activeNotebook && <AcademicLinksDialog note={activeNote} notebook={activeNotebook} snapshot={snapshot} readOnly={readOnly} close={() => setAcademicLinksOpen(false)} save={(academicLinks) => {
        if (!activeNotebookId || !activeNoteId || readOnly) return;
        persist(notebooksRef.current.map((book) => book.id !== activeNotebookId ? book : ({ ...book, modules: book.modules.map((module) => ({ ...module, notes: module.notes.map((note) => note.id === activeNoteId ? { ...note, academicLinks, updatedAt: new Date().toISOString() } : note) })) })));
        setAcademicLinksOpen(false);
      }}/>} 
      {pendingConfirmation && <NotesConfirmDialog title={pendingConfirmation.title} description={pendingConfirmation.description} confirmLabel={pendingConfirmation.confirmLabel} tone={pendingConfirmation.tone} onCancel={() => setPendingConfirmation(null)} onConfirm={() => { pendingConfirmation.action(); setPendingConfirmation(null); }}/>} 
    </div>
  );
}

function NotebookOverview({ notebook, notebooks, course, readOnly, onOpenModule, onCreateModule, onRename, onDuplicate, onCycleColor, onMove, onUpdateLinks }: { notebook: Notebook; notebooks: Notebook[]; course?: AcademicCourse; readOnly: boolean; onOpenModule: (module: NotebookModule) => void; onCreateModule: () => void; onRename: () => void; onDuplicate: () => void; onCycleColor: () => void; onMove: () => void; onUpdateLinks: (links: NotebookExternalLink[], reminders?: NotebookReminder[]) => void }) {
  const { snapshot } = useAcademic();
  const [section, setSection] = useState<"modules" | "materials">("modules");
  const noteCount = notebook.modules.reduce((total, module) => total + module.notes.length, 0);
  const sigaaConnected = Boolean(!notebook.custom || notebook.sourceKey);
  return <div className="min-h-0 flex-1 overflow-y-auto bg-[#f5f6f2] px-6 py-10 xl:px-8 dark:bg-[#111411]"><div className="mx-auto max-w-[1520px]">
    <section className="mb-8 flex items-end justify-between"><div><div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[.14em] text-[#267753]"><span>{notebook.period}</span>{readOnly && <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-[10px] text-amber-700 dark:bg-amber-950/30 dark:text-amber-300"><Archive className="size-3"/>Arquivado</span>}</div><h1 className="text-3xl font-semibold tracking-tight">{notebook.name}</h1><p className="mt-2 text-sm text-black/45 dark:text-white/45">{notebook.code} · {notebook.professor} · {notebook.modules.length} {notebook.modules.length === 1 ? "módulo" : "módulos"} · {noteCount} {noteCount === 1 ? "nota" : "notas"}</p></div><div className="flex items-center gap-2">
      {notebook.custom && !readOnly && <><button onClick={onRename} title="Renomear caderno" className="grid size-10 place-items-center rounded-xl border border-black/10 bg-white text-black/50 hover:text-[#195f42] dark:border-white/10 dark:bg-white/5 dark:text-white/50"><Pencil className="size-4"/></button><button onClick={onDuplicate} title="Duplicar caderno" className="grid size-10 place-items-center rounded-xl border border-black/10 bg-white text-black/50 hover:text-[#195f42] dark:border-white/10 dark:bg-white/5 dark:text-white/50"><Copy className="size-4"/></button><button onClick={onMove} title="Mover para outro período" className="grid size-10 place-items-center rounded-xl border border-black/10 bg-white text-black/50 hover:text-[#195f42] dark:border-white/10 dark:bg-white/5 dark:text-white/50"><Archive className="size-4"/></button><button onClick={onCycleColor} title="Alterar cor" className="grid size-10 place-items-center rounded-xl border border-black/10 bg-white dark:border-white/10 dark:bg-white/5"><span className="size-4 rounded-full" style={{ background: notebook.color }}/></button></>}
      {!readOnly && section === "modules" && <button onClick={onCreateModule} className="flex items-center gap-2 rounded-xl bg-[#195f42] px-4 py-3 text-sm font-semibold text-white"><FolderPlus className="size-4"/>Criar módulo</button>}
    </div></section>
    {readOnly && <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200"><Eye className="mt-0.5 size-4 shrink-0"/><div><strong className="block">Consulta de período anterior</strong><span className="mt-1 block text-xs opacity-80">Este conteúdo permanece disponível, mas não pode mais ser alterado.</span></div></div>}
    <div className={cn("grid items-start gap-6", sigaaConnected && "xl:grid-cols-[minmax(0,1fr)_320px]")}><div className="min-w-0">
    <NotebookLinks links={notebook.externalLinks || []} readOnly={readOnly} onChange={onUpdateLinks}/>
    <div className="mb-6 flex w-fit rounded-xl border border-black/8 bg-white p-1 dark:border-white/10 dark:bg-white/5"><button onClick={() => setSection("modules")} className={cn("flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold", section === "modules" && "bg-[#e7f1e9] text-[#195f42] dark:bg-[#244333] dark:text-[#b8dec6]")}><Layers3 className="size-4"/>Módulos e notas</button><button onClick={() => setSection("materials")} className={cn("flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold", section === "materials" && "bg-[#e7f1e9] text-[#195f42] dark:bg-[#244333] dark:text-[#b8dec6]")}><FolderOpen className="size-4"/>Materiais da disciplina</button></div>
    {section === "materials" ? <NotesMaterialLibrary key={notebook.id} notebook={notebook} notebooks={notebooks} course={course} readOnly={readOnly}/> : notebook.modules.length ? <section className="grid grid-cols-3 gap-5">{notebook.modules.map((module, index) => { const latest = [...module.notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]; return <button key={module.id} onClick={() => onOpenModule(module)} className="group rounded-2xl border border-black/8 bg-white p-5 text-left shadow-[0_2px_10px_rgba(20,30,20,.03)] transition hover:-translate-y-1 hover:border-[#195f42]/25 hover:shadow-lg dark:border-white/10 dark:bg-[#1d211d]"><div className="mb-6 flex items-center justify-between"><span className="grid size-11 place-items-center rounded-xl text-white" style={{ background: notebook.color }}><Layers3 className="size-5"/></span><span className="text-xs font-bold text-black/25 dark:text-white/25">{String(index + 1).padStart(2, "0")}</span></div><h2 className="line-clamp-2 min-h-12 font-semibold leading-6">{module.name}</h2><div className="mt-5 flex items-center justify-between border-t border-black/6 pt-4 text-xs text-black/42 dark:border-white/8 dark:text-white/42"><span>{module.notes.length} {module.notes.length === 1 ? "nota" : "notas"}</span><span>{latest ? relativeDate(latest.updatedAt) : "Vazio"}</span></div></button>; })}</section> : <EmptyCollection icon={<Layers3 className="size-6"/>} title="Nenhum módulo criado" description={readOnly ? "Este caderno foi arquivado sem módulos." : "Organize as notas por unidades, assuntos ou etapas da disciplina."} action={readOnly ? undefined : { label: "Criar primeiro módulo", onClick: onCreateModule }}/>} 
    </div>{sigaaConnected && <NotebookAcademicSidebar notebook={notebook} snapshot={snapshot} course={course} readOnly={readOnly} onChange={(reminders) => onUpdateLinks(notebook.externalLinks || [], reminders)}/>}</div>
  </div></div>;
}

function NotebookLinks({ links, readOnly, onChange }: { links: NotebookExternalLink[]; readOnly: boolean; onChange: (links: NotebookExternalLink[]) => void }) {
  const [editing, setEditing] = useState<NotebookExternalLink | null | undefined>();
  const [pendingRemove, setPendingRemove] = useState<NotebookExternalLink | null>(null);
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const safeLinks = links.flatMap((link) => {
    const normalized = normalizeNotebookLink(link.url);
    return normalized ? [{ ...link, url: normalized }] : [];
  });

  function openEditor(link?: NotebookExternalLink) {
    setEditing(link || null);
    setLabel(link?.label || "");
    setUrl(link?.url || "");
  }
  function closeEditor() {
    setEditing(undefined);
    setLabel("");
    setUrl("");
  }
  function save() {
    const normalized = normalizeNotebookLink(url);
    if (!normalized) {
      toast.error("Informe um endereço web válido.");
      return;
    }
    const next: NotebookExternalLink = {
      id: editing?.id || uid("link"),
      label: label.trim() || notebookLinkHost(normalized),
      url: normalized,
    };
    onChange(editing ? links.map((item) => item.id === editing.id ? next : item) : [...links, next]);
    const wasEditing = Boolean(editing);
    closeEditor();
    toast.success(wasEditing ? "Link atualizado." : "Link adicionado ao caderno.");
  }
  function remove(link: NotebookExternalLink, confirmed = false) {
    if (!confirmed) { setPendingRemove(link); return; }
    onChange(links.filter((item) => item.id !== link.id));
    setPendingRemove(null);
    toast.success("Link removido.");
  }

  return <section className="mb-6 rounded-2xl border border-black/8 bg-white p-5 dark:border-white/10 dark:bg-[#1d211d]">
    <div className="flex items-start justify-between gap-4"><div><div className="flex items-center gap-2"><Link2 className="size-4 text-[#195f42]"/><h2 className="text-sm font-semibold">Links rápidos</h2></div><p className="mt-1 text-xs text-black/42 dark:text-white/42">Atalhos para NotebookLM, Drive, sites e outras ferramentas desta matéria.</p></div>{!readOnly && <button onClick={() => openEditor()} className="flex items-center gap-2 rounded-xl border border-black/10 px-3 py-2 text-xs font-semibold text-[#195f42] hover:bg-[#eef5ef] dark:border-white/10 dark:hover:bg-white/5"><Plus className="size-3.5"/>Adicionar link</button>}</div>
    {safeLinks.length ? <div className="mt-4 grid grid-cols-3 gap-3">{safeLinks.map((link) => <article key={link.id} className="group relative overflow-hidden rounded-xl border border-black/8 bg-[#f8faf7] transition hover:border-[#195f42]/30 hover:shadow-sm dark:border-white/10 dark:bg-white/[.035]"><a href={link.url} target="_blank" rel="noopener noreferrer" className="flex min-h-20 items-center gap-3 px-4 py-3 pr-20"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e7f1e9] text-[#195f42] dark:bg-[#244333]"><ExternalLink className="size-4"/></span><span className="min-w-0"><strong className="block truncate text-sm">{link.label}</strong><span className="mt-1 block truncate text-[11px] text-black/40 dark:text-white/40">{notebookLinkHost(link.url)}</span></span></a>{!readOnly && <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100"><button onClick={() => openEditor(link)} aria-label={`Editar ${link.label}`} className="grid size-8 place-items-center rounded-lg bg-white text-black/45 shadow-sm hover:text-[#195f42] dark:bg-[#252a25] dark:text-white/45"><Pencil className="size-3.5"/></button><button onClick={() => remove(link)} aria-label={`Remover ${link.label}`} className="grid size-8 place-items-center rounded-lg bg-white text-black/45 shadow-sm hover:text-red-600 dark:bg-[#252a25] dark:text-white/45"><Trash2 className="size-3.5"/></button></div>}</article>)}</div> : <div className="mt-4 rounded-xl border border-dashed border-black/12 px-4 py-5 text-center text-xs text-black/40 dark:border-white/12 dark:text-white/40">Nenhum atalho adicionado a este caderno.</div>}
    {editing !== undefined && <AccessibleDialog close={closeEditor} labelledBy="notebook-link-title" maxWidth="max-w-md"><div className="flex items-center justify-between"><div><h2 id="notebook-link-title" className="text-lg font-semibold">{editing ? "Editar link" : "Adicionar link"}</h2><p className="mt-1 text-xs text-black/45 dark:text-white/45">O endereço será exibido como um botão no caderno.</p></div><button onClick={closeEditor} aria-label="Fechar" className="grid size-9 place-items-center rounded-lg hover:bg-black/5 dark:hover:bg-white/5"><X className="size-4"/></button></div><div className="mt-5 grid gap-4"><label className="grid gap-2 text-xs font-semibold">Nome do botão<input autoFocus value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Ex.: Caderno no NotebookLM" className="h-11 rounded-xl border border-black/10 bg-transparent px-3 text-sm font-normal outline-none focus:border-[#195f42] dark:border-white/10"/></label><label className="grid gap-2 text-xs font-semibold">Endereço<input value={url} onChange={(event) => setUrl(event.target.value)} onKeyDown={(event) => event.key === "Enter" && save()} placeholder="https://notebooklm.google.com/..." inputMode="url" className="h-11 rounded-xl border border-black/10 bg-transparent px-3 text-sm font-normal outline-none focus:border-[#195f42] dark:border-white/10"/></label></div><div className="mt-6 flex justify-end gap-2"><button onClick={closeEditor} className="rounded-xl px-4 py-2.5 text-sm">Cancelar</button><button onClick={save} className="rounded-xl bg-[#195f42] px-4 py-2.5 text-sm font-semibold text-white">Salvar link</button></div></AccessibleDialog>}
    {pendingRemove && <NotesConfirmDialog title="Remover atalho?" description={`O botão “${pendingRemove.label}” será removido deste caderno. O endereço original não será afetado.`} confirmLabel="Remover atalho" onCancel={() => setPendingRemove(null)} onConfirm={() => remove(pendingRemove, true)}/>} 
  </section>;
}

function academicDate(value?: string) {
  if (!value) return "Data não informada";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

function NotebookAcademicSidebar({ notebook, snapshot, course, readOnly, onChange }: { notebook: Notebook; snapshot?: AcademicSnapshot | null; course?: AcademicCourse; readOnly: boolean; onChange: (reminders: NotebookReminder[]) => void }) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [pendingReminder, setPendingReminder] = useState<NotebookReminder | null>(null);
  const reminders = [...(notebook.reminders || [])];
  const normalizeCourseName = (value?: string) => (value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLocaleUpperCase("pt-BR");
  const notebookName = normalizeCourseName(notebook.name);
  const isExactCourse = (code?: string, name?: string) => code
    ? code.toLocaleUpperCase("pt-BR") === notebook.code.toLocaleUpperCase("pt-BR")
    : normalizeCourseName(name) === notebookName;
  const isSamePeriod = (period?: string) => !period || period === notebook.period;
  const notices = (snapshot?.notices || []).filter((item) => isExactCourse(item.courseCode, item.courseName) && isSamePeriod(item.period)).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 3);
  const activities = (snapshot?.activities || []).filter((item) => isExactCourse(item.courseCode, item.course) && isSamePeriod(item.period)).map((item) => ({ id: `activity-${item.title}-${item.dueDate}`, title: item.title, date: item.dueDate, kind: "Atividade" }));
  const exams = (snapshot?.calendarEvents || []).filter((item) => {
    const context = normalizeCourseName(`${item.title} ${item.description}`);
    return ["exam", "deadline", "activity"].includes(item.category) && (context.includes(notebook.code.toLocaleUpperCase("pt-BR")) || context.includes(notebookName));
  }).map((item) => ({ id: `event-${item.title}-${item.startDate}`, title: item.title, date: item.startDate, kind: item.category === "exam" ? "Prova" : "Prazo" }));
  const assessments = (course?.gradeGroups || []).flatMap((group) => group.assessments.map((item) => ({ id: `assessment-${group.label}-${item.label}`, title: `${group.label} · ${item.label}`, date: "", kind: "Avaliação" })));
  const deadlines = [...activities, ...exams, ...assessments].filter((item, index, all) => all.findIndex((candidate) => candidate.title === item.title && candidate.date === item.date) === index).sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999")).slice(0, 5);

  function saveReminder() {
    if (!title.trim()) return toast.error("Escreva o lembrete.");
    onChange([...reminders, { id: uid("reminder"), title: title.trim(), dueDate: dueDate || undefined, createdAt: new Date().toISOString() }]);
    setTitle(""); setDueDate(""); setAdding(false); toast.success("Lembrete adicionado.");
  }
  function toggleReminder(id: string) { onChange(reminders.map((item) => item.id === id ? { ...item, completed: !item.completed } : item)); }
  function removeReminder(id: string, confirmed = false) { const reminder = reminders.find((item) => item.id === id); if (!reminder) return; if (!confirmed) { setPendingReminder(reminder); return; } onChange(reminders.filter((item) => item.id !== id)); setPendingReminder(null); toast.success("Lembrete excluído."); }

  return <aside className="sticky top-0 grid gap-4 rounded-2xl border border-black/8 bg-white p-4 shadow-[0_2px_12px_rgba(20,30,20,.04)] dark:border-white/10 dark:bg-[#1d211d]">
    <header className="flex items-start gap-3 border-b border-black/7 pb-4 dark:border-white/8"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e7f1e9] text-[#195f42] dark:bg-[#244333] dark:text-[#b8dec6]"><Bell className="size-4"/></span><div className="min-w-0"><h2 className="text-sm font-semibold">Painel da turma</h2><p className="mt-1 flex items-center gap-1.5 text-[11px] text-black/42 dark:text-white/42"><RefreshCw className="size-3"/>Sincronizado com o SIGAA</p></div></header>
    <section><div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.12em] text-black/38 dark:text-white/38"><Megaphone className="size-3.5"/>Últimos avisos</div><div className="grid gap-2">{notices.length ? notices.map((notice) => notice.link ? <a key={notice.id} href={notice.link} target="_blank" rel="noreferrer" className="rounded-xl bg-[#f6f8f4] p-3 transition hover:bg-[#edf3ed] dark:bg-white/[.035] dark:hover:bg-white/[.06]"><strong className="line-clamp-2 block text-xs leading-5">{notice.title}</strong><span className="mt-1.5 block text-[10px] text-black/40 dark:text-white/40">{academicDate(notice.publishedAt)} · {notice.sourceLabel}</span></a> : <article key={notice.id} className="rounded-xl bg-[#f6f8f4] p-3 dark:bg-white/[.035]"><strong className="line-clamp-2 block text-xs leading-5">{notice.title}</strong><span className="mt-1.5 block text-[10px] text-black/40 dark:text-white/40">{academicDate(notice.publishedAt)} · {notice.sourceLabel}</span></article>) : <p className="rounded-xl border border-dashed border-black/10 p-3 text-xs text-black/38 dark:border-white/10 dark:text-white/38">Nenhum aviso recente desta turma.</p>}</div></section>
    <section><div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.12em] text-black/38 dark:text-white/38"><CalendarDays className="size-3.5"/>Prazos e avaliações</div><div className="grid gap-2">{deadlines.length ? deadlines.map((item) => <article key={item.id} className="flex gap-3 rounded-xl border border-black/7 p-3 dark:border-white/8"><span className="mt-0.5 size-2 shrink-0 rounded-full bg-amber-500"/><div className="min-w-0"><span className="block text-[9px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">{item.kind}</span><strong className="mt-0.5 line-clamp-2 block text-xs leading-5">{item.title}</strong>{item.date && <span className="mt-1 block text-[10px] text-black/40 dark:text-white/40">{academicDate(item.date)}</span>}</div></article>) : <p className="rounded-xl border border-dashed border-black/10 p-3 text-xs text-black/38 dark:border-white/10 dark:text-white/38">Nenhum prazo publicado.</p>}</div></section>
    <section><div className="mb-2 flex items-center justify-between"><span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.12em] text-black/38 dark:text-white/38"><CheckCircle2 className="size-3.5"/>Meus lembretes</span>{!readOnly && <button onClick={() => setAdding(true)} className="flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold text-[#195f42] hover:bg-[#e7f1e9] dark:text-[#b8dec6] dark:hover:bg-[#244333]"><Plus className="size-3"/>Adicionar</button>}</div><div className="grid gap-1.5">{reminders.length ? reminders.sort((a, b) => Number(Boolean(a.completed)) - Number(Boolean(b.completed))).map((item) => <article key={item.id} className="group flex items-start gap-2 rounded-xl bg-[#f6f8f4] p-2.5 dark:bg-white/[.035]"><button disabled={readOnly} onClick={() => toggleReminder(item.id)} aria-label={item.completed ? "Marcar como pendente" : "Concluir lembrete"} className="mt-0.5 text-[#267753] disabled:cursor-default">{item.completed ? <CheckCircle2 className="size-4"/> : <Circle className="size-4"/>}</button><div className="min-w-0 flex-1"><span className={cn("block text-xs leading-5", item.completed && "text-black/35 line-through dark:text-white/35")}>{item.title}</span>{item.dueDate && <span className="mt-0.5 block text-[10px] text-black/38 dark:text-white/38">{academicDate(item.dueDate)}</span>}</div>{!readOnly && <button onClick={() => removeReminder(item.id)} aria-label={`Excluir lembrete ${item.title}`} className="grid size-6 place-items-center rounded-md text-black/25 opacity-0 hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 focus:opacity-100 dark:text-white/25 dark:hover:bg-red-950/30"><X className="size-3"/></button>}</article>) : <p className="rounded-xl border border-dashed border-black/10 p-3 text-xs text-black/38 dark:border-white/10 dark:text-white/38">Adicione lembretes pessoais para esta matéria.</p>}</div></section>
    {adding && <AccessibleDialog close={() => setAdding(false)} labelledBy="reminder-title" maxWidth="max-w-md"><div className="flex items-start justify-between"><div><h2 id="reminder-title" className="text-lg font-semibold">Novo lembrete</h2><p className="mt-1 text-xs text-black/45 dark:text-white/45">O lembrete ficará associado a {notebook.name}.</p></div><button onClick={() => setAdding(false)} aria-label="Fechar" className="grid size-9 place-items-center rounded-lg hover:bg-black/5 dark:hover:bg-white/5"><X className="size-4"/></button></div><div className="mt-5 grid gap-4"><label className="grid gap-2 text-xs font-semibold">Lembrete<input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} onKeyDown={(event) => event.key === "Enter" && saveReminder()} placeholder="Ex.: Revisar capítulo 4" className="h-11 rounded-xl border border-black/10 bg-transparent px-3 text-sm font-normal outline-none focus:border-[#195f42] dark:border-white/10"/></label><label className="grid gap-2 text-xs font-semibold">Data opcional<input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="h-11 rounded-xl border border-black/10 bg-transparent px-3 text-sm font-normal outline-none focus:border-[#195f42] dark:border-white/10"/></label></div><div className="mt-6 flex justify-end gap-2"><button onClick={() => setAdding(false)} className="rounded-xl px-4 py-2.5 text-sm">Cancelar</button><button onClick={saveReminder} className="rounded-xl bg-[#195f42] px-4 py-2.5 text-sm font-semibold text-white">Adicionar lembrete</button></div></AccessibleDialog>}
    {pendingReminder && <NotesConfirmDialog title="Excluir lembrete?" description={`“${pendingReminder.title}” será removido deste caderno.`} confirmLabel="Excluir lembrete" onCancel={() => setPendingReminder(null)} onConfirm={() => removeReminder(pendingReminder.id, true)}/>} 
  </aside>;
}

function ModuleOverview({ notebook, module, readOnly, onOpenNote, onCreateNote, onRename, onDeleteModule, onDeleteNote }: { notebook: Notebook; module: NotebookModule; readOnly: boolean; onOpenNote: (note: Note) => void; onCreateNote: () => void; onRename: () => void; onDeleteModule: () => void; onDeleteNote: (note: Note) => void }) {
  return <div className="min-h-0 flex-1 overflow-y-auto bg-[#f5f6f2] px-10 py-10 dark:bg-[#111411]"><div className="mx-auto max-w-6xl">
    <section className="mb-8 flex items-end justify-between"><div><p className="mb-2 text-xs font-bold uppercase tracking-[.14em] text-[#267753]">{notebook.name} · {notebook.period}</p><h1 className="text-3xl font-semibold tracking-tight">{module.name}</h1><p className="mt-2 text-sm text-black/45 dark:text-white/45">{module.notes.length} {module.notes.length === 1 ? "nota organizada" : "notas organizadas"} neste módulo.</p></div>{!readOnly && <div className="flex items-center gap-2"><button onClick={onRename} title="Renomear módulo" className="grid size-11 place-items-center rounded-xl border border-black/10 bg-white text-black/50 hover:text-[#195f42] dark:border-white/10 dark:bg-white/5 dark:text-white/50"><Pencil className="size-4"/></button><button onClick={onDeleteModule} title="Mover módulo para a lixeira" className="grid size-11 place-items-center rounded-xl border border-black/10 bg-white text-black/50 hover:text-red-600 dark:border-white/10 dark:bg-white/5 dark:text-white/50"><Trash2 className="size-4"/></button><button onClick={onCreateNote} className="flex items-center gap-2 rounded-xl bg-[#195f42] px-4 py-3 text-sm font-semibold text-white"><FilePlus2 className="size-4"/>Criar nota</button></div>}</section>
    {module.notes.length ? <section className="grid grid-cols-3 gap-5">{[...module.notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((note) => <article key={note.id} className="group relative rounded-2xl border border-black/8 bg-white shadow-[0_2px_10px_rgba(20,30,20,.03)] transition hover:-translate-y-1 hover:border-[#195f42]/25 hover:shadow-lg dark:border-white/10 dark:bg-[#1d211d]"><button onClick={() => onOpenNote(note)} className="w-full p-5 text-left"><div className="mb-5 flex items-center justify-between"><span className="grid size-10 place-items-center rounded-xl bg-[#e7f1e9] text-[#195f42] dark:bg-[#244333] dark:text-[#a5ddb9]"><Text className="size-4"/></span>{readOnly && <LockKeyhole className="size-3.5 text-black/25 dark:text-white/25"/>}</div><h2 className="line-clamp-2 min-h-12 pr-8 font-semibold leading-6">{note.title}</h2><p className="mt-3 line-clamp-2 text-xs leading-5 text-black/42 dark:text-white/42">{plainText(note.html) || "Nota sem conteúdo"}</p><div className="mt-5 border-t border-black/6 pt-4 text-xs text-black/38 dark:border-white/8 dark:text-white/38">Editada {relativeDate(note.updatedAt).toLowerCase()}</div></button>{!readOnly && <button onClick={() => onDeleteNote(note)} aria-label={`Mover ${note.title} para a lixeira`} title="Mover nota para a lixeira" className="absolute right-4 top-[78px] grid size-8 place-items-center rounded-lg text-black/30 hover:bg-red-50 hover:text-red-600 dark:text-white/30 dark:hover:bg-red-950/30"><Trash2 className="size-4"/></button>}</article>)}</section> : <EmptyCollection icon={<FilePlus2 className="size-6"/>} title="Nenhuma nota neste módulo" description={readOnly ? "Este módulo foi arquivado sem notas." : "Crie a primeira nota para começar a registrar o conteúdo."} action={readOnly ? undefined : { label: "Criar primeira nota", onClick: onCreateNote }}/>} 
  </div></div>;
}

function EmptyCollection({ icon, title, description, action }: { icon: React.ReactNode; title: string; description: string; action?: { label: string; onClick: () => void } }) {
  return <section className="grid min-h-72 place-items-center rounded-2xl border border-dashed border-black/15 bg-white/60 text-center dark:border-white/15 dark:bg-white/[.025]"><div className="max-w-sm"><span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-[#e7f1e9] text-[#195f42] dark:bg-[#244333]">{icon}</span><h2 className="text-lg font-semibold">{title}</h2><p className="mt-2 text-sm leading-6 text-black/45 dark:text-white/45">{description}</p>{action && <button onClick={action.onClick} className="mt-5 rounded-xl bg-[#195f42] px-5 py-2.5 text-sm font-semibold text-white">{action.label}</button>}</div></section>;
}

function LibraryView({ books, allNotes, query, setQuery, online, onOpen, onDelete, onTrash, trashCount, onNew, onReview, newOpen, newName, setNewName, createNotebook, closeNew, currentPeriod, selectedPeriod, periodFilter, setPeriodFilter, availablePeriods, sigaaCourses, syncedAt, syncing, onSync }: { books: Notebook[]; allNotes: (Note & { book: Notebook })[]; query: string; setQuery: (value: string) => void; online: boolean; onOpen: (book: Notebook, noteId?: string) => void; onDelete: (book: Notebook) => void; onTrash: () => void; trashCount: number; onNew: () => void; onReview: () => void; newOpen: boolean; newName: string; setNewName: (value: string) => void; createNotebook: () => void; closeNew: () => void; currentPeriod: string; selectedPeriod: string; periodFilter: string; setPeriodFilter: (value: string) => void; availablePeriods: string[]; sigaaCourses: number; syncedAt: string | null; syncing: boolean; onSync: () => void }) {
  const isCurrentPeriod = selectedPeriod === currentPeriod;
  const periodLabel = selectedPeriod === ALL_PERIODS_FILTER ? "Todos os períodos" : `${selectedPeriod}${isCurrentPeriod ? " · Período atual" : ""}`;

  return <div className="notes-campus flex h-full min-h-0 min-w-[1040px] flex-col overflow-hidden bg-[#f5f6f2] text-[#20231f] dark:bg-[#151815] dark:text-[#f3f5f1]">
    <header className="flex h-14 shrink-0 items-center border-b border-border bg-card px-8"><div className="text-sm font-semibold">Biblioteca</div><div className="relative ml-8 w-full max-w-[520px]"><Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar no conteúdo das notas…" aria-label="Buscar no conteúdo das notas" className="h-9 w-full rounded-xl border border-input bg-muted/65 pl-10 pr-4 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary/45 focus:ring-2 focus:ring-primary/10"/></div><div className="ml-auto flex items-center gap-2"><button onClick={onTrash} title="Lixeira" aria-label={`Lixeira${trashCount ? `, ${trashCount} itens` : ""}`} className="relative grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"><Trash2 className="size-4"/>{trashCount > 0 && <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-red-600 text-[8px] font-bold text-white">{trashCount}</span>}</button><button onClick={onSync} disabled={syncing || !online} className="flex h-9 items-center gap-2 rounded-xl border border-border px-3 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50">{syncing ? <RefreshCw className="size-3.5 animate-spin"/> : sigaaCourses ? <Cloud className="size-3.5 text-primary"/> : <DatabaseZap className="size-3.5"/>}<span>{!online ? "Offline" : syncedAt ? "Sincronizado" : "Sincronizar SIGAA"}</span></button></div></header>
    <main className="mx-auto min-h-0 w-full max-w-[1720px] flex-1 overflow-y-auto px-6 py-10 xl:px-8">
      <section className="mb-6 flex items-end justify-between"><div><p className="mb-2 text-xs font-bold uppercase tracking-[.16em] text-[#267753]">{periodLabel}</p><h1 className="text-3xl font-semibold tracking-tight">Meus cadernos</h1><p className="mt-2 text-sm text-black/45 dark:text-white/45">{sigaaCourses ? "Cadernos reconciliados com suas turmas do SIGAA e seus espaços pessoais." : "Sincronize o SIGAA para criar automaticamente os cadernos das suas matérias."}</p></div><div className="flex items-center gap-2"><button onClick={onReview} className="flex items-center gap-2 rounded-xl border border-black/10 bg-white px-4 py-3 text-sm font-semibold text-[#195f42] dark:border-white/10 dark:bg-white/5"><BrainCircuit className="size-4"/>Central de revisão</button><button onClick={onNew} className="flex items-center gap-2 rounded-xl bg-[#195f42] px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#124c34]"><Plus className="size-4" />Novo caderno</button></div></section>
      <section className="mb-7 flex items-center justify-between rounded-2xl border border-black/7 bg-white p-3 shadow-[0_2px_10px_rgba(20,30,20,.025)] dark:border-white/8 dark:bg-[#1d211d]">
        <div className="flex items-center gap-2 text-sm text-black/55 dark:text-white/55"><span className="grid size-9 place-items-center rounded-xl bg-[#e8f1ea] text-[#195f42] dark:bg-[#244333]"><Filter className="size-4"/></span><span><strong className="block text-xs text-black/75 dark:text-white/75">Filtrar cadernos</strong><span className="text-[11px]">{books.length} {books.length === 1 ? "caderno exibido" : "cadernos exibidos"}</span></span></div>
        <label className="flex items-center gap-2 text-xs font-semibold text-black/55 dark:text-white/55"><span>Período</span><select aria-label="Filtrar cadernos por período" value={periodFilter} onChange={(event) => setPeriodFilter(event.target.value)} className="h-10 min-w-48 rounded-xl border border-black/10 bg-[#f7f8f5] px-3 text-sm font-medium text-black outline-none focus:border-[#195f42]/45 dark:border-white/10 dark:bg-white/5 dark:text-white"><option value={CURRENT_PERIOD_FILTER}>{currentPeriod} · Atual</option>{availablePeriods.filter((period) => period !== currentPeriod).map((period) => <option key={period} value={period}>{period}</option>)}<option value={ALL_PERIODS_FILTER}>Todos os períodos</option></select></label>
      </section>
      {books.length ? <section className="grid grid-cols-4 gap-5">{books.map((book) => { const count = book.modules.reduce((sum, module) => sum + module.notes.length, 0); const latest = [...book.modules.flatMap((module) => module.notes)].sort((a,b) => b.updatedAt.localeCompare(a.updatedAt))[0]; return <article key={book.id} className="group relative overflow-hidden rounded-2xl border border-black/8 bg-white shadow-[0_2px_10px_rgba(20,30,20,.03)] transition hover:-translate-y-1 hover:shadow-[0_12px_30px_rgba(20,30,20,.09)] dark:border-white/10 dark:bg-[#1d211d]"><div className="h-2" style={{ background: book.color }}/><button onClick={() => onOpen(book)} className="w-full p-5 text-left"><div className="mb-5 flex items-start justify-between"><span className="grid size-12 place-items-center rounded-xl text-white" style={{ background: book.color }}><BookOpenText className="size-5"/></span><span className={cn("rounded-full bg-black/5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-black/45 dark:bg-white/7 dark:text-white/45", book.custom && !book.sourceKey && "mr-9")}>{book.custom ? "Pessoal" : "SIGAA"}</span></div><h2 className="truncate text-lg font-semibold">{book.name}</h2><p className="mt-1 truncate text-xs font-medium text-black/38 dark:text-white/38">{book.code} · {book.professor}</p><div className="my-5 h-px bg-black/6 dark:bg-white/8"/><div className="flex items-center justify-between text-xs text-black/42 dark:text-white/42"><span>{book.modules.length} {book.modules.length === 1 ? "módulo" : "módulos"} · {count} {count === 1 ? "nota" : "notas"}</span><span>{latest ? relativeDate(latest.updatedAt) : "Novo"}</span></div></button>{book.custom && !book.sourceKey && <button type="button" onClick={() => onDelete(book)} aria-label={`Excluir caderno ${book.name}`} title="Excluir caderno pessoal" className="absolute right-4 top-6 grid size-8 place-items-center rounded-lg text-black/35 transition hover:bg-red-50 hover:text-red-600 focus:ring-2 focus:ring-red-500/30 dark:text-white/35 dark:hover:bg-red-950/30 dark:hover:text-red-300"><Trash2 className="size-4"/></button>}</article>; })}<button onClick={onNew} className="grid min-h-[230px] place-items-center rounded-2xl border border-dashed border-black/15 text-black/40 transition hover:border-[#195f42]/40 hover:bg-[#195f42]/[.03] hover:text-[#195f42] dark:border-white/15 dark:text-white/40"><div className="text-center"><span className="mx-auto mb-3 grid size-11 place-items-center rounded-full border border-current"><Plus className="size-5"/></span><span className="text-sm font-semibold">Criar caderno pessoal</span></div></button></section> : <section className="grid min-h-64 place-items-center rounded-2xl border border-dashed border-black/15 bg-white/45 text-center dark:border-white/15 dark:bg-white/[.02]"><div><span className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-[#e8f1ea] text-[#195f42] dark:bg-[#244333]"><BookOpenText className="size-5"/></span><h2 className="font-semibold">Nenhum caderno neste período</h2><p className="mt-1 text-sm text-black/45 dark:text-white/45">Selecione outro período ou crie um caderno pessoal.</p><button onClick={onNew} className="mt-4 rounded-xl bg-[#195f42] px-4 py-2.5 text-sm font-semibold text-white">Criar caderno</button></div></section>}
      {allNotes.length > 0 && <section className="mt-12"><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">{query.trim() ? "Resultados dentro das notas" : "Notas recentes"}</h2><span className="text-xs text-black/40 dark:text-white/40">{query.trim() ? `${allNotes.length} ocorrências encontradas` : "No período selecionado"}</span></div><div className="grid grid-cols-3 gap-4">{[...allNotes].sort((a,b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, query.trim() ? 12 : 3).map((note) => <button key={note.id} onClick={() => onOpen(note.book, note.id)} className="rounded-xl border border-black/8 bg-white p-4 text-left transition hover:border-[#195f42]/30 hover:shadow-md dark:border-white/10 dark:bg-[#1d211d]"><div className="flex items-center gap-2 text-xs text-black/40 dark:text-white/40"><span className="size-2 rounded" style={{ background: note.book.color }}/>{note.book.name}<span className="ml-auto">{relativeDate(note.updatedAt)}</span></div><p className="mt-3 truncate font-medium"><HighlightedText text={note.title} query={query}/></p>{query.trim() && <p className="mt-2 line-clamp-3 text-xs leading-5 text-black/48 dark:text-white/48"><HighlightedText text={searchSnippet(note.html, query)} query={query}/></p>}</button>)}</div></section>}
    </main>{newOpen && <NewNotebookDialog name={newName} setName={setNewName} close={closeNew} create={createNotebook}/>}</div>;
}

function useDialogFocusTrap(close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  useEffect(() => { closeRef.current = close; }, [close]);
  useEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    const previous = document.activeElement as HTMLElement | null;
    const focusable = () => [...panel.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')];
    focusable()[0]?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); closeRef.current(); return; }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0]; const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    panel.addEventListener("keydown", keydown);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { panel.removeEventListener("keydown", keydown); document.body.style.overflow = overflow; previous?.focus(); };
  }, []);
  return ref;
}

function AccessibleDialog({ close, labelledBy, children, maxWidth = "max-w-2xl" }: { close: () => void; labelledBy: string; children: React.ReactNode; maxWidth?: string }) {
  const ref = useDialogFocusTrap(close);
  return <div role="dialog" aria-modal="true" aria-labelledby={labelledBy} className="fixed inset-0 z-[130] grid place-items-center bg-black/35 p-6 backdrop-blur-[2px]" onMouseDown={(event) => event.target === event.currentTarget && close()}><div ref={ref} className={cn("max-h-[84dvh] w-full overflow-y-auto rounded-2xl border border-black/10 bg-white p-6 shadow-2xl outline-none dark:border-white/10 dark:bg-[#202420]", maxWidth)}>{children}</div></div>;
}

function AcademicLinksDialog({ note, notebook, snapshot, readOnly, close, save }: { note: Note; notebook: Notebook; snapshot?: AcademicSnapshot | null; readOnly: boolean; close: () => void; save: (links: AcademicLinks) => void }) {
  const course = snapshot?.courses.find((item) => item.code === notebook.code && item.period === notebook.period) || snapshot?.courses.find((item) => item.code === notebook.code);
  const activities = snapshot?.activities.filter((item) => item.courseCode === notebook.code || item.course === notebook.name || item.course === notebook.code) || [];
  const assessments = course?.gradeGroups?.flatMap((group) => group.assessments.map((assessment) => `${group.label} · ${assessment.label}`)) || [];
  const [links, setLinks] = useState<AcademicLinks>(note.academicLinks || {});
  function toggle(key: keyof AcademicLinks, value: string) { setLinks((current) => ({ ...current, [key]: (current[key] || []).includes(value) ? (current[key] || []).filter((item) => item !== value) : [...(current[key] || []), value] })); }
  const sections: { key: keyof AcademicLinks; title: string; empty: string; items: { id: string; label: string; detail?: string }[] }[] = [
    { key: "materialIds", title: "Materiais da turma", empty: "Nenhum material importado do SIGAA.", items: (course?.materials || []).map((item) => ({ id: item.id, label: item.title, detail: item.kind })) },
    { key: "activityTitles", title: "Atividades", empty: "Nenhuma atividade vinculada à matéria.", items: activities.map((item) => ({ id: item.title, label: item.title, detail: item.dueDate })) },
    { key: "assessmentLabels", title: "Avaliações", empty: "Nenhuma avaliação publicada.", items: assessments.map((item) => ({ id: item, label: item })) },
  ];
  return <AccessibleDialog close={close} labelledBy="academic-links-title"><div className="flex items-start justify-between"><div><h2 id="academic-links-title" className="text-xl font-semibold">Contexto acadêmico da nota</h2><p className="mt-1 text-sm text-black/45 dark:text-white/45">Relacione “{note.title}” com dados reais de {notebook.name}.</p></div><button onClick={close} aria-label="Fechar" className="grid size-9 place-items-center rounded-lg hover:bg-black/5"><X className="size-4"/></button></div><div className="mt-6 grid gap-5">{sections.map((section) => <section key={section.key}><h3 className="mb-2 text-xs font-bold uppercase tracking-[.12em] text-black/40 dark:text-white/40">{section.title}</h3>{section.items.length ? <div className="grid gap-2">{section.items.map((item) => <label key={item.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-black/8 p-3 text-sm dark:border-white/10"><input type="checkbox" disabled={readOnly} checked={(links[section.key] || []).includes(item.id)} onChange={() => toggle(section.key, item.id)} className="size-4 accent-[#195f42]"/><span className="min-w-0 flex-1"><strong className="block truncate font-medium">{item.label}</strong>{item.detail && <span className="text-xs text-black/40 dark:text-white/40">{item.detail}</span>}</span></label>)}</div> : <p className="rounded-xl bg-black/[.025] p-3 text-sm text-black/40 dark:bg-white/[.035] dark:text-white/40">{section.empty}</p>}</section>)}</div><div className="mt-6 flex justify-end gap-2"><button onClick={close} className="rounded-xl px-4 py-2.5 text-sm">{readOnly ? "Fechar" : "Cancelar"}</button>{!readOnly && <button onClick={() => save(links)} className="rounded-xl bg-[#195f42] px-4 py-2.5 text-sm font-semibold text-white">Salvar vínculos</button>}</div></AccessibleDialog>;
}

function ReviewDialog({ notebooks, snapshot, close, onOpen }: { notebooks: Notebook[]; snapshot?: AcademicSnapshot | null; close: () => void; onOpen: (book: Notebook, noteId?: string) => void }) {
  const periods = Array.from(new Set(notebooks.map((book) => book.period))).sort((a, b) => b.localeCompare(a, "pt-BR", { numeric: true }));
  const [period, setPeriod] = useState(snapshot?.period || periods[0] || "");
  const books = notebooks.filter((book) => book.period === period);
  return <AccessibleDialog close={close} labelledBy="review-title" maxWidth="max-w-5xl"><div className="flex items-start justify-between"><div><h2 id="review-title" className="text-2xl font-semibold">Central de revisão</h2><p className="mt-1 text-sm text-black/45 dark:text-white/45">Planeje a revisão por período, matéria e avaliações importadas do SIGAA.</p></div><div className="flex items-center gap-2"><select value={period} onChange={(event) => setPeriod(event.target.value)} className="h-10 rounded-xl border border-black/10 bg-transparent px-3 text-sm dark:border-white/10">{periods.map((item) => <option key={item}>{item}</option>)}</select><button onClick={close} aria-label="Fechar" className="grid size-9 place-items-center rounded-lg hover:bg-black/5"><X className="size-4"/></button></div></div><div className="mt-7 grid grid-cols-3 gap-4">{books.map((book) => { const notes = book.modules.flatMap((module) => module.notes); const course = snapshot?.courses.find((item) => item.code === book.code && item.period === period); const assessments = course?.gradeGroups?.flatMap((group) => group.assessments) || []; const questions = notes.flatMap((note) => studyData(note.html).questions).slice(0, 3); return <article key={book.id} className="rounded-2xl border border-black/8 bg-[#f8faf7] p-5 dark:border-white/10 dark:bg-white/[.035]"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl text-white" style={{ background: book.color }}><BookOpenText className="size-4"/></span><div className="min-w-0"><h3 className="truncate font-semibold">{book.name}</h3><p className="text-xs text-black/40 dark:text-white/40">{book.modules.length} {book.modules.length === 1 ? "módulo" : "módulos"} · {notes.length} {notes.length === 1 ? "nota" : "notas"}</p></div></div><div className="mt-4 grid grid-cols-2 gap-2 text-center text-xs"><div className="rounded-lg bg-white p-2 dark:bg-white/5"><strong className="block text-base">{assessments.length}</strong>{assessments.length === 1 ? "avaliação" : "avaliações"}</div><div className="rounded-lg bg-white p-2 dark:bg-white/5"><strong className="block text-base">{questions.length}</strong>{questions.length === 1 ? "pergunta" : "perguntas"}</div></div>{assessments.length > 0 && <p className="mt-4 line-clamp-2 text-xs text-black/50 dark:text-white/50">Próximas revisões: {assessments.map((item) => item.label).join(", ")}</p>}<button onClick={() => { onOpen(book); close(); }} className="mt-5 w-full rounded-xl bg-[#195f42] px-3 py-2.5 text-xs font-semibold text-white">Abrir matéria para revisar</button></article>; })}</div>{!books.length && <EmptyCollection icon={<BrainCircuit className="size-6"/>} title="Nenhum caderno neste período" description="Escolha outro período para montar sua revisão."/>}</AccessibleDialog>;
}

function InsertDialog({ close, notebook, updateLesson }: { close: () => void; notebook?: Notebook; updateLesson: (lesson?: string) => void }) {
  const [value, setValue] = useState("");
  return <AccessibleDialog close={close} labelledBy="insert-dialog-title" maxWidth="max-w-md"><div className="flex items-center justify-between"><h2 id="insert-dialog-title" className="text-lg font-semibold">Vincular nota a uma aula</h2><button onClick={close} className="grid size-9 place-items-center rounded-lg hover:bg-black/5"><X className="size-4"/></button></div><div className="my-5 grid gap-3"><label className="text-xs font-semibold text-black/55 dark:text-white/55">Aula ou encontro</label><select value={value} onChange={(event) => setValue(event.target.value)} className="h-11 rounded-xl border bg-transparent px-3 text-sm"><option value="">Sem vínculo</option><option>Aula de hoje</option><option>Aula anterior</option></select><p className="text-xs text-black/42 dark:text-white/42">Quando uma nota é criada durante o horário da turma, este vínculo é feito automaticamente.</p></div><div className="flex justify-end gap-2"><button onClick={close} className="rounded-xl px-4 py-2.5 text-sm">Cancelar</button><button onClick={() => { updateLesson(value || undefined); close(); }} className="rounded-xl bg-[#195f42] px-4 py-2.5 text-sm font-semibold text-white">Salvar vínculo</button></div>{notebook && <p className="mt-4 text-center text-[11px] text-black/30 dark:text-white/30">{notebook.name} · Notes Campus</p>}</AccessibleDialog>;
}

function NewNotebookDialog({ name, setName, close, create }: { name: string; setName: (value: string) => void; close: () => void; create: () => void }) { return <AccessibleDialog close={close} labelledBy="new-notebook-title" maxWidth="max-w-md"><div className="flex items-center justify-between"><h2 id="new-notebook-title" className="text-lg font-semibold">Novo caderno pessoal</h2><button onClick={close} aria-label="Fechar"><X className="size-4"/></button></div><p className="mt-2 text-sm text-black/45 dark:text-white/45">Crie um espaço para projetos, pesquisa, TCC ou qualquer tema.</p><label className="mt-5 block text-xs font-semibold">Nome do caderno</label><input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && create()} placeholder="Ex.: Projeto de iniciação científica" className="mt-2 h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none focus:border-[#195f42]"/><div className="mt-6 flex justify-end gap-2"><button onClick={close} className="rounded-xl px-4 py-2.5 text-sm">Cancelar</button><button onClick={create} className="rounded-xl bg-[#195f42] px-4 py-2.5 text-sm font-semibold text-white">Criar caderno</button></div></AccessibleDialog>; }

function DeleteNotebookDialog({ notebook, close, confirm }: { notebook: Notebook; close: () => void; confirm: () => void }) {
  const notes = notebook.modules.reduce((total, module) => total + module.notes.length, 0);
  return <AccessibleDialog close={close} labelledBy="delete-notebook-title" maxWidth="max-w-md"><span className="grid size-11 place-items-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/30 dark:text-red-300"><Trash2 className="size-5"/></span><h2 id="delete-notebook-title" className="mt-5 text-xl font-semibold">Mover “{notebook.name}” para a lixeira?</h2><p className="mt-2 text-sm leading-relaxed text-black/50 dark:text-white/50">O caderno pessoal, seus {notebook.modules.length} {notebook.modules.length === 1 ? "módulo" : "módulos"} e {notes} {notes === 1 ? "nota" : "notas"} deixarão a biblioteca. Você poderá restaurá-lo durante 30 dias.</p><div className="mt-6 flex justify-end gap-2"><button onClick={close} className="rounded-xl px-4 py-2.5 text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5">Cancelar</button><button onClick={confirm} className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">Mover para lixeira</button></div></AccessibleDialog>;
}

function TrashDialog({ entries, close, restore, purge }: { entries: TrashEntry[]; close: () => void; restore: (entry: TrashEntry) => void; purge: (entry: TrashEntry) => void }) {
  const [openedAt] = useState(() => Date.now());
  const [pendingPurge, setPendingPurge] = useState<TrashEntry | null>(null);
  return <AccessibleDialog close={close} labelledBy="trash-title"><div className="flex max-h-[70dvh] flex-col"><div className="flex items-start justify-between"><div><h2 id="trash-title" className="text-xl font-semibold">Lixeira</h2><p className="mt-1 text-sm text-black/45 dark:text-white/45">Cadernos, módulos e notas são mantidos por 30 dias antes da remoção definitiva.</p></div><button onClick={close} aria-label="Fechar lixeira" className="grid size-9 place-items-center rounded-lg hover:bg-black/5"><X className="size-4"/></button></div><div className="mt-5 min-h-0 overflow-y-auto">{entries.length ? entries.map((entry) => {
    const expires = Math.max(0, 30 - Math.floor((openedAt - new Date(entry.deletedAt).getTime()) / 86400000));
    const name = entry.kind === "notebook" ? entry.notebook.name : entry.kind === "module" ? entry.module.name : entry.note.title;
    const period = entry.kind === "notebook" ? entry.notebook.period : entry.period;
    const kindLabel = entry.kind === "notebook" ? "Caderno" : entry.kind === "module" ? "Módulo" : "Nota";
    return <div key={entry.id} className="flex items-center gap-4 border-b border-black/7 py-4 dark:border-white/8"><span className="grid size-11 place-items-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/30 dark:text-red-300">{entry.kind === "notebook" ? <BookOpenText className="size-5"/> : entry.kind === "module" ? <Layers3 className="size-5"/> : <Text className="size-5"/>}</span><div className="min-w-0 flex-1"><span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-red-500">{kindLabel}</span><strong className="block truncate text-sm">{name}</strong><span className="mt-1 block text-xs text-black/40 dark:text-white/40">{period} · excluído {relativeDate(entry.deletedAt).toLowerCase()} · {expires} dias restantes</span></div><button onClick={() => restore(entry)} className="rounded-lg border border-black/10 px-3 py-2 text-xs font-semibold text-[#195f42] dark:border-white/10">Restaurar</button><button onClick={() => setPendingPurge(entry)} aria-label={`Excluir definitivamente ${name}`} className="grid size-9 place-items-center rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"><Trash2 className="size-4"/></button></div>;
  }) : <div className="py-14 text-center text-sm text-black/42 dark:text-white/42"><Trash2 className="mx-auto mb-3 size-7"/>A lixeira está vazia.</div>}</div></div>{pendingPurge && <NotesConfirmDialog title="Excluir definitivamente?" description={`“${pendingPurge.kind === "notebook" ? pendingPurge.notebook.name : pendingPurge.kind === "module" ? pendingPurge.module.name : pendingPurge.note.title}” será removido permanentemente e não poderá ser restaurado.`} confirmLabel="Excluir definitivamente" onCancel={() => setPendingPurge(null)} onConfirm={() => { purge(pendingPurge); setPendingPurge(null); }}/>}</AccessibleDialog>;
}

function TemplatesDialog({ close, apply }: { close: () => void; apply: (html: string) => void }) {
  return <AccessibleDialog close={close} labelledBy="templates-title"><div className="flex items-start justify-between"><div><h2 id="templates-title" className="text-xl font-semibold">Modelos acadêmicos</h2><p className="mt-1 text-sm text-black/45 dark:text-white/45">Estruturas prontas para estudar e produzir trabalhos.</p></div><button onClick={close} className="grid size-9 place-items-center rounded-lg hover:bg-black/5"><X className="size-4"/></button></div><div className="mt-6 grid grid-cols-2 gap-3">{NOTE_TEMPLATES.map((template) => <button key={template.name} onClick={() => apply(template.html)} className="rounded-xl border border-black/8 p-4 text-left transition hover:border-[#195f42]/35 hover:bg-[#f2f7f3] dark:border-white/10 dark:hover:bg-white/5"><span className="mb-3 grid size-9 place-items-center rounded-lg bg-[#e7f1e9] text-[#195f42] dark:bg-[#244333]"><LayoutTemplate className="size-4"/></span><strong className="block text-sm">{template.name}</strong><span className="mt-1 block text-xs text-black/42 dark:text-white/42">{template.description}</span></button>)}</div></AccessibleDialog>;
}

function HistoryDialog({ versions, close, restore }: { versions: StoredNoteVersion[]; close: () => void; restore: (version: StoredNoteVersion) => void }) {
  return <AccessibleDialog close={close} labelledBy="history-title" maxWidth="max-w-lg"><div className="flex max-h-[66dvh] flex-col"><div className="flex items-start justify-between"><div><h2 id="history-title" className="text-xl font-semibold">Histórico de versões</h2><p className="mt-1 text-sm text-black/45 dark:text-white/45">Cópias automáticas preservadas neste dispositivo.</p></div><button onClick={close} className="grid size-9 place-items-center rounded-lg hover:bg-black/5"><X className="size-4"/></button></div><div className="mt-5 min-h-0 overflow-y-auto">{versions.length ? versions.map((version, index) => <div key={version.id} className="flex items-center gap-3 border-b border-black/7 py-3 dark:border-white/8"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#eef4ef] text-[#195f42] dark:bg-[#244333]"><History className="size-4"/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{index === 0 ? "Versão mais recente" : version.title}</p><p className="mt-0.5 text-xs text-black/40 dark:text-white/40">{new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(version.savedAt))}</p></div><button onClick={() => restore(version)} className="rounded-lg border border-black/10 px-3 py-2 text-xs font-semibold text-[#195f42] dark:border-white/10">Restaurar</button></div>) : <div className="py-10 text-center text-sm text-black/42 dark:text-white/42"><History className="mx-auto mb-3 size-7"/>As versões aparecerão conforme a nota for editada.</div>}</div></div></AccessibleDialog>;
}

function searchSnippet(html: string, query: string) {
  const text = plainText(html);
  const term = query.trim().toLocaleLowerCase("pt-BR");
  if (!term) return text.slice(0, 180);
  const index = text.toLocaleLowerCase("pt-BR").indexOf(term);
  if (index < 0) return text.slice(0, 180);
  const start = Math.max(0, index - 65);
  const end = Math.min(text.length, index + term.length + 110);
  return `${start ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const term = query.trim();
  if (!term) return text;
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "giu"));
  return <>{parts.map((part, index) => part.toLocaleLowerCase("pt-BR") === term.toLocaleLowerCase("pt-BR") ? <mark key={index} className="rounded bg-amber-200/70 px-0.5 text-inherit dark:bg-amber-400/35">{part}</mark> : part)}</>;
}

function plainText(html: string) {
  return html.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function studyData(html: string) {
  const headings = [...html.matchAll(/<h([12])[^>]*>([\s\S]*?)<\/h\1>/gi)].map((match) => ({ level: Number(match[1]), text: plainText(match[2]) })).filter((item) => item.text);
  const concepts = [...html.matchAll(/<strong[^>]*>([\s\S]*?)<\/strong>/gi)].map((match) => plainText(match[1])).filter((value, index, all) => value.length > 2 && all.indexOf(value) === index).slice(0, 6);
  const questions = headings.slice(1, 6).map((heading) => `Como você explicaria “${heading.text}” sem consultar a nota?`);
  if (!questions.length) questions.push("Qual é a ideia central desta nota?", "Que exemplo ajuda a explicar este conteúdo?");
  return { headings, concepts, questions, words: plainText(html).split(" ").filter(Boolean).length };
}

function StudyPanel({ note, close }: { note: Note; close: () => void }) {
  const [tab, setTab] = useState<"outline" | "review">("outline");
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const data = studyData(note.html);
  const minutes = Math.max(1, Math.ceil(data.words / 180));
  return <aside className="flex h-full w-[320px] shrink-0 flex-col border-l border-black/8 bg-[#f8f9f6] dark:border-white/10 dark:bg-[#1b1f1b] print:hidden"><div className="flex h-16 items-center border-b border-black/8 px-4 dark:border-white/10"><PanelRight className="mr-2 size-4 text-[#195f42]"/><strong className="text-sm">Assistente de estudo</strong><button onClick={close} className="ml-auto grid size-8 place-items-center rounded-lg hover:bg-black/5"><X className="size-4"/></button></div><div className="grid grid-cols-2 gap-1 border-b border-black/8 p-2 dark:border-white/10"><button onClick={() => setTab("outline")} className={cn("rounded-lg px-3 py-2 text-xs font-semibold", tab === "outline" && "bg-white text-[#195f42] shadow-sm dark:bg-white/8")}>Estrutura</button><button onClick={() => setTab("review")} className={cn("rounded-lg px-3 py-2 text-xs font-semibold", tab === "review" && "bg-white text-[#195f42] shadow-sm dark:bg-white/8")}>Revisão ativa</button></div><div className="min-h-0 flex-1 overflow-y-auto p-4">{tab === "outline" ? <><div className="mb-5 grid grid-cols-2 gap-2"><div className="rounded-xl bg-white p-3 dark:bg-white/5"><span className="block text-lg font-semibold">{data.words}</span><span className="text-[11px] text-black/40 dark:text-white/40">palavras</span></div><div className="rounded-xl bg-white p-3 dark:bg-white/5"><span className="block text-lg font-semibold">{minutes} min</span><span className="text-[11px] text-black/40 dark:text-white/40">de leitura</span></div></div><p className="mb-3 text-[10px] font-bold uppercase tracking-[.14em] text-black/35 dark:text-white/35">Nesta nota</p><div className="grid gap-1">{data.headings.map((heading, index) => <div key={`${heading.text}-${index}`} className={cn("rounded-lg px-3 py-2 text-xs", heading.level === 1 ? "font-semibold" : "ml-3 text-black/55 dark:text-white/55")}>{heading.text}</div>)}</div>{data.concepts.length > 0 && <><p className="mb-3 mt-6 text-[10px] font-bold uppercase tracking-[.14em] text-black/35 dark:text-white/35">Conceitos destacados</p><div className="flex flex-wrap gap-1.5">{data.concepts.map((concept) => <span key={concept} className="rounded-full bg-[#e7f1e9] px-2.5 py-1 text-[11px] font-medium text-[#195f42] dark:bg-[#244333] dark:text-[#a5ddb9]">{concept}</span>)}</div></>}</> : <><div className="mb-4 rounded-xl bg-[#e7f1e9] p-3 text-xs leading-5 text-[#295d41] dark:bg-[#244333] dark:text-[#b8dec6]">Tente responder sem olhar a nota. Clique no cartão para registrar sua tentativa.</div><div className="grid gap-3">{data.questions.map((question, index) => <button key={question} onClick={() => setRevealed((value) => ({ ...value, [index]: !value[index] }))} className="min-h-28 rounded-xl border border-black/8 bg-white p-4 text-left dark:border-white/10 dark:bg-white/5"><span className="text-[10px] font-bold uppercase tracking-[.12em] text-[#267753]">Pergunta {index + 1}</span><p className="mt-2 text-sm font-medium leading-6">{question}</p>{revealed[index] && <p className="mt-3 border-t border-black/7 pt-3 text-xs text-black/45 dark:border-white/8 dark:text-white/45">Agora confira sua explicação na seção correspondente da nota.</p>}</button>)}</div></>}</div></aside>;
}
