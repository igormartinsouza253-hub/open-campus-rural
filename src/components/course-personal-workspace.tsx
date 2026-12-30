"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenText,
  Check,
  Circle,
  Cloud,
  CloudOff,
  ClipboardCheck,
  Copy,
  LoaderCircle,
  ListChecks,
  Plus,
  StickyNote,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { readNotesWorkspace } from "@/lib/notes-storage";

type PersonalTask = {
  id: string;
  title: string;
  completed: boolean;
  createdAt: string;
};

type CourseWorkspaceState = {
  notes: string;
  tasks: PersonalTask[];
};

type WorkspaceResponse = {
  workspace: (CourseWorkspaceState & { updatedAt: string }) | null;
  error?: string;
};

const EMPTY_STATE: CourseWorkspaceState = { notes: "", tasks: [] };

type CampusNotePreview = { id: string; title: string; html: string; updatedAt: string };
type CampusNotebook = {
  code: string;
  modules: Array<{ notes: CampusNotePreview[] }>;
};

function notePreview(html: string) {
  return html.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function workspaceKey(roomId: string) {
  return `campus-rural:course-workspace:v1:${roomId}`;
}

function readWorkspace(roomId: string): CourseWorkspaceState {
  try {
    const saved = window.localStorage.getItem(workspaceKey(roomId));
    if (!saved) return EMPTY_STATE;
    const parsed = JSON.parse(saved) as Partial<CourseWorkspaceState>;
    return {
      notes: typeof parsed.notes === "string" ? parsed.notes : "",
      tasks: Array.isArray(parsed.tasks)
        ? parsed.tasks.filter((task): task is PersonalTask => (
          typeof task?.id === "string"
          && typeof task?.title === "string"
          && typeof task?.completed === "boolean"
          && typeof task?.createdAt === "string"
        ))
        : [],
    };
  } catch {
    return EMPTY_STATE;
  }
}

export function CoursePersonalWorkspace({
  roomId,
  courseCode,
  courseName,
}: {
  roomId: string;
  courseCode: string;
  courseName: string;
}) {
  const [workspace, setWorkspace] = useState<CourseWorkspaceState>(EMPTY_STATE);
  const [taskTitle, setTaskTitle] = useState("");
  const [loadedRoomId, setLoadedRoomId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<"loading" | "saving" | "saved" | "offline">("loading");
  const [campusNotes, setCampusNotes] = useState<CampusNotePreview[]>([]);
  const lastSavedPayload = useRef("");

  useEffect(() => {
    void readNotesWorkspace<CampusNotebook[]>().then((notebooks) => {
      const notebook = notebooks?.find((item) => item.code.toUpperCase() === courseCode.toUpperCase());
      setCampusNotes((notebook?.modules.flatMap((module) => module.notes) || [])
        .sort((first, second) => second.updatedAt.localeCompare(first.updatedAt))
        .slice(0, 3));
    }).catch(() => setCampusNotes([]));
  }, [courseCode]);

  useEffect(() => {
    const controller = new AbortController();
    async function loadWorkspace() {
      const localWorkspace = readWorkspace(roomId);
      try {
        const response = await fetch(`/api/course-workspaces/${encodeURIComponent(roomId)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("workspace unavailable");
        const data = await response.json() as WorkspaceResponse;
        const selected = data.workspace
          ? { notes: data.workspace.notes, tasks: data.workspace.tasks }
          : localWorkspace;
        lastSavedPayload.current = data.workspace ? JSON.stringify(selected) : "";
        setWorkspace(selected);
        setSyncStatus(data.workspace ? "saved" : navigator.onLine ? "saving" : "offline");
      } catch {
        if (controller.signal.aborted) return;
        lastSavedPayload.current = JSON.stringify(localWorkspace);
        setWorkspace(localWorkspace);
        setSyncStatus("offline");
      } finally {
        if (!controller.signal.aborted) setLoadedRoomId(roomId);
      }
    }
    void loadWorkspace();
    return () => controller.abort();
  }, [roomId]);

  useEffect(() => {
    if (loadedRoomId !== roomId) return;
    window.localStorage.setItem(workspaceKey(roomId), JSON.stringify(workspace));
    const payload = JSON.stringify(workspace);
    if (payload === lastSavedPayload.current) return;
    setSyncStatus(navigator.onLine ? "saving" : "offline");
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/course-workspaces/${encodeURIComponent(roomId)}`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...workspace, courseCode, courseName }),
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("workspace save failed");
        lastSavedPayload.current = payload;
        setSyncStatus("saved");
      } catch {
        if (!controller.signal.aborted) setSyncStatus("offline");
      }
    }, 700);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [courseCode, courseName, loadedRoomId, roomId, workspace]);

  const completed = workspace.tasks.filter((task) => task.completed).length;
  const progress = workspace.tasks.length ? (completed / workspace.tasks.length) * 100 : 0;
  const pendingTasks = useMemo(
    () => workspace.tasks.filter((task) => !task.completed),
    [workspace.tasks],
  );

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = taskTitle.trim();
    if (!title) return;
    setWorkspace((current) => ({
      ...current,
      tasks: [
        ...current.tasks,
        {
          id: crypto.randomUUID(),
          title,
          completed: false,
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    setTaskTitle("");
  }

  function toggleTask(id: string) {
    setWorkspace((current) => ({
      ...current,
      tasks: current.tasks.map((task) => (
        task.id === id ? { ...task, completed: !task.completed } : task
      )),
    }));
  }

  function removeTask(id: string) {
    setWorkspace((current) => ({
      ...current,
      tasks: current.tasks.filter((task) => task.id !== id),
    }));
  }

  function clearCompleted() {
    setWorkspace((current) => ({
      ...current,
      tasks: current.tasks.filter((task) => !task.completed),
    }));
  }

  async function copyStudySummary() {
    const lines = [
      `${courseCode} — ${courseName}`,
      "",
      "Anotações",
      workspace.notes.trim() || "Nenhuma anotação.",
      "",
      "Próximas ações",
      ...(pendingTasks.length
        ? pendingTasks.map((task) => `• ${task.title}`)
        : ["Nenhuma ação pendente."]),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      toast.success("Resumo de estudo copiado.");
    } catch {
      toast.error("Não foi possível copiar o resumo.");
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(320px,.95fr)]">
      <Card className="rounded-3xl xl:col-span-2">
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-medium text-primary"><BookOpenText className="size-4" />Campus Note</p>
              <h2 className="mt-1 text-xl font-semibold">Anotações deste caderno</h2>
              <p className="mt-1 text-sm text-muted-foreground">Prévia das notas vinculadas a {courseCode}.</p>
            </div>
            <Button asChild className="shrink-0"><Link href={`/app/notas?course=${encodeURIComponent(courseCode)}`}>Abrir caderno<ArrowRight /></Link></Button>
          </div>
          {campusNotes.length ? <div className="mt-4 grid gap-2 sm:grid-cols-3">{campusNotes.map((note) => <Link key={note.id} href={`/app/notas?course=${encodeURIComponent(courseCode)}&note=${encodeURIComponent(note.id)}`} className="rounded-2xl border bg-muted/25 p-3 transition hover:border-primary/30 hover:bg-primary/[0.04]"><p className="truncate text-sm font-semibold">{note.title}</p><p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{notePreview(note.html) || "Nota sem conteúdo"}</p></Link>)}</div> : <div className="mt-4 rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">Nenhuma nota criada neste caderno ainda.</div>}
        </CardContent>
      </Card>
      <Card className="rounded-3xl">
        <CardHeader className="gap-3 border-b">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-primary">
                <StickyNote className="size-4" />
                Caderno da turma
              </p>
              <CardTitle className="mt-1 text-xl">Anotações rápidas</CardTitle>
            </div>
            <Badge variant="outline" className="gap-1.5">
              {syncStatus === "loading" || syncStatus === "saving"
                ? <LoaderCircle className="size-3.5 animate-spin" />
                : syncStatus === "saved"
                  ? <Cloud className="size-3.5" />
                  : <CloudOff className="size-3.5" />}
              {syncStatus === "loading"
                ? "Carregando"
                : syncStatus === "saving"
                  ? "Salvando"
                  : syncStatus === "saved"
                    ? "Privado e sincronizado"
                    : "Salvo neste aparelho"}
            </Badge>
          </div>
          <p className="text-sm leading-6 text-muted-foreground">
            Registre dúvidas, resumos e lembretes sem alterar os dados oficiais da disciplina.
          </p>
        </CardHeader>
        <CardContent className="p-4 sm:p-5">
          <textarea
            value={workspace.notes}
            onChange={(event) => setWorkspace((current) => ({ ...current, notes: event.target.value }))}
            placeholder="Ex.: revisar os exercícios da aula, perguntar sobre a segunda avaliação…"
            aria-label="Anotações pessoais da turma"
            className="min-h-72 w-full resize-y rounded-2xl border bg-background px-4 py-3 text-sm leading-6 outline-none transition placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {syncStatus === "saved"
                ? "Salvo automaticamente na sua conta e disponível nos seus aparelhos."
                : "A cópia local será sincronizada quando a conexão voltar."}
            </p>
            <Button variant="outline" size="sm" type="button" onClick={() => void copyStudySummary()}>
              <Copy />
              Copiar resumo
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-3xl">
        <CardHeader className="gap-3 border-b">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-primary">
                <ListChecks className="size-4" />
                Organização pessoal
              </p>
              <CardTitle className="mt-1 text-xl">Checklist de estudo</CardTitle>
            </div>
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
              <ClipboardCheck className="size-5" />
            </span>
          </div>
          <div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{completed} de {workspace.tasks.length} concluídas</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="mt-2" />
          </div>
        </CardHeader>
        <CardContent className="p-4 sm:p-5">
          <form onSubmit={addTask} className="flex gap-2">
            <Input
              value={taskTitle}
              onChange={(event) => setTaskTitle(event.target.value)}
              placeholder="Adicionar uma ação"
              aria-label="Nova ação de estudo"
              maxLength={160}
              className="h-11 rounded-xl"
            />
            <Button type="submit" size="icon" className="size-11 shrink-0 rounded-xl" aria-label="Adicionar ação">
              <Plus />
            </Button>
          </form>

          {workspace.tasks.length ? (
            <div className="mt-4 grid gap-2">
              {workspace.tasks.map((task) => (
                <div
                  key={task.id}
                  className="group flex items-start gap-2 rounded-2xl border bg-card px-2 py-2"
                >
                  <button
                    type="button"
                    onClick={() => toggleTask(task.id)}
                    aria-label={task.completed ? `Reabrir ${task.title}` : `Concluir ${task.title}`}
                    className="grid size-9 shrink-0 place-items-center rounded-xl text-muted-foreground transition hover:bg-muted hover:text-primary"
                  >
                    {task.completed
                      ? <span className="grid size-5 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-3.5" /></span>
                      : <Circle className="size-5" />}
                  </button>
                  <span className={`min-w-0 flex-1 py-2 text-sm leading-5 ${task.completed ? "text-muted-foreground line-through" : ""}`}>
                    {task.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeTask(task.id)}
                    aria-label={`Excluir ${task.title}`}
                    className="grid size-9 shrink-0 place-items-center rounded-xl text-muted-foreground opacity-70 transition hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
              {completed > 0 && (
                <Button variant="ghost" size="sm" type="button" onClick={clearCompleted} className="mt-1 justify-self-start">
                  Limpar concluídas
                </Button>
              )}
            </div>
          ) : (
            <div className="mt-4 rounded-2xl border border-dashed p-6 text-center">
              <ListChecks className="mx-auto size-6 text-muted-foreground" />
              <p className="mt-3 font-medium">Seu checklist está vazio</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Adicione leituras, revisões ou dúvidas para a próxima aula.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
