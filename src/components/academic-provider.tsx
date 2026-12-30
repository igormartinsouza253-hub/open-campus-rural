"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import type { AcademicCourse, AcademicSnapshot } from "@/lib/academic-types";
import { readOfflineAcademicState, saveOfflineAcademicState } from "@/lib/offline-storage";
import { normalizeAcademicSnapshot } from "@/lib/academic-normalization";

type CourseTarget = Pick<AcademicCourse, "period" | "code" | "classCode">;

export type ManualProfileInput = {
  courseName: string;
  currentPeriod: string;
  entryPeriod?: string | null;
  curriculumCode?: string | null;
  requiredHours?: number | null;
};

export type ManualCourseInput = {
  code: string;
  name: string;
  period: string;
  classCode?: string;
  professor?: string | null;
  status?: "CURSANDO" | "APROVADO" | "REPROVADO" | "TRANCADO";
  hours?: number | null;
  scheduleCode?: string;
  attendancePercent?: number | null;
};

export type ManualMeetingInput = {
  courseId: string;
  day: number;
  startTime: string;
  endTime: string;
  location?: string | null;
};

export type ManualAssessmentInput = {
  courseId: string;
  groupLabel?: string;
  label: string;
  grade?: number | null;
  weight?: number;
  maxGrade?: number;
  dueDate?: string | null;
};

export type ManualEventInput = {
  courseId?: string | null;
  title: string;
  description?: string;
  startDate: string;
  endDate?: string;
  category?: "enrollment" | "academic" | "deadline" | "holiday" | "exam" | "recess" | "activity" | "assignment";
  courseCode?: string | null;
};

export type ManualComplementaryInput = {
  submittedAt?: string;
  category: string;
  type?: string;
  description: string;
  hours: number;
  status?: "approved" | "submitted" | "rejected";
};

type AcademicSyncCompatMeta = {
  core?: { status: string; syncedAt: string; warning?: string };
  academic?: { status: string; syncedAt: string; warning?: string };
  classrooms?: Record<string, { status: string; syncedAt: string; warning?: string }>;
};

type AcademicState = {
  snapshot: AcademicSnapshot | null;
  loading: boolean;
  syncing: boolean;
  hasSnapshot: boolean;
  sourceStatus: string;
  syncedAt: string | null;
  syncMeta: AcademicSyncCompatMeta;
  syncProgress: null;
  error: string | null;
  syncMessage: string | null;
  syncWarnings: string[];
  sync: (force?: boolean, mode?: string, trigger?: string) => Promise<boolean>;
  syncCourse: (course: CourseTarget) => Promise<boolean>;
  refresh: () => Promise<void>;
  updateProfile: (input: ManualProfileInput) => Promise<boolean>;
  createCourse: (input: ManualCourseInput) => Promise<string | null>;
  updateCourse: (id: string, input: Partial<ManualCourseInput>) => Promise<boolean>;
  deleteCourse: (id: string) => Promise<boolean>;
  addMeeting: (input: ManualMeetingInput) => Promise<boolean>;
  deleteMeeting: (id: string) => Promise<boolean>;
  addAssessment: (input: ManualAssessmentInput) => Promise<boolean>;
  updateAssessment: (id: string, input: Partial<Omit<ManualAssessmentInput, "courseId">>) => Promise<boolean>;
  deleteAssessment: (id: string) => Promise<boolean>;
  createEvent: (input: ManualEventInput) => Promise<boolean>;
  deleteEvent: (id: string) => Promise<boolean>;
  addComplementary: (input: ManualComplementaryInput) => Promise<boolean>;
  deleteComplementary: (id: string) => Promise<boolean>;
};

const AcademicContext = createContext<AcademicState | null>(null);

async function requestJson(url: string, init?: RequestInit) {
  const response = await fetch(url, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...init?.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data.error === "string" ? data.error : "Não foi possível salvar os dados.");
  }
  return data as Record<string, unknown>;
}

export function AcademicProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const allowLocalNotesPreview = process.env.NODE_ENV === "development" && pathname.startsWith("/app/notas");
  const [snapshot, setSnapshot] = useState<AcademicSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [hasSnapshot, setHasSnapshot] = useState(false);
  const [sourceStatus, setSourceStatus] = useState("empty");
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const snapshotRef = useRef<AcademicSnapshot | null>(null);
  const sourceStatusRef = useRef("empty");
  const syncedAtRef = useRef<string | null>(null);

  const storeState = useCallback(async (next: {
    snapshot: AcademicSnapshot | null;
    hasSnapshot: boolean;
    sourceStatus: string;
    syncedAt: string | null;
  }) => {
    snapshotRef.current = next.snapshot;
    sourceStatusRef.current = next.sourceStatus;
    syncedAtRef.current = next.syncedAt;
    setSnapshot(next.snapshot);
    setHasSnapshot(next.hasSnapshot);
    setSourceStatus(next.sourceStatus);
    setSyncedAt(next.syncedAt);
    await saveOfflineAcademicState(next).catch(() => undefined);
  }, []);

  const applyPayload = useCallback(async (data: Record<string, unknown>) => {
    if (!data.snapshot) return;
    const received = data.snapshot as AcademicSnapshot;
    await storeState({
      snapshot: normalizeAcademicSnapshot(received),
      hasSnapshot: typeof data.hasSnapshot === "boolean" ? data.hasSnapshot : true,
      sourceStatus: String(data.sourceStatus || sourceStatusRef.current || "manual"),
      syncedAt: data.syncedAt ? String(data.syncedAt) : new Date().toISOString(),
    });
  }, [storeState]);

  const loadOfflineState = useCallback(async () => {
    const cached = await readOfflineAcademicState().catch(() => null);
    if (!cached) return false;
    await storeState({
      snapshot: cached.snapshot ? normalizeAcademicSnapshot(cached.snapshot) : null,
      hasSnapshot: cached.hasSnapshot,
      sourceStatus: "cached",
      syncedAt: cached.syncedAt,
    });
    return true;
  }, [storeState]);

  const refresh = useCallback(async () => {
    if (!navigator.onLine) {
      if (await loadOfflineState()) return;
      throw new Error("Nenhum dado acadêmico está disponível offline neste aparelho.");
    }
    try {
      setError(null);
      const response = await fetch("/api/academic", {
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) throw new Error("Não foi possível carregar os dados acadêmicos.");
      await applyPayload(await response.json());
    } catch (refreshError) {
      if (await loadOfflineState()) return;
      setError(refreshError instanceof Error ? refreshError.message : "Não foi possível carregar os dados acadêmicos.");
      throw refreshError;
    }
  }, [applyPayload, loadOfflineState]);

  const runMutation = useCallback(async (action: () => Promise<unknown>, successMessage?: string) => {
    setSyncing(true);
    try {
      await action();
      await refresh();
      if (successMessage) toast.success(successMessage);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Operação não concluída.");
      return false;
    } finally {
      setSyncing(false);
    }
  }, [refresh]);

  const sync = useCallback(async () => {
    setSyncing(true);
    try {
      await refresh();
      return true;
    } catch {
      return false;
    } finally {
      setSyncing(false);
    }
  }, [refresh]);

  const syncCourse = useCallback(async () => sync(), [sync]);

  const updateProfile = useCallback(async (input: ManualProfileInput) => {
    return runMutation(async () => {
      const data = await requestJson("/api/academic", { method: "PATCH", body: JSON.stringify(input) });
      await applyPayload(data);
    }, "Perfil acadêmico atualizado.");
  }, [applyPayload, runMutation]);

  const createCourse = useCallback(async (input: ManualCourseInput): Promise<string | null> => {
    setSyncing(true);
    try {
      const data = await requestJson("/api/academic/courses", { method: "POST", body: JSON.stringify(input) });
      await refresh();
      toast.success("Disciplina cadastrada.");
      const course = data.course as { id?: string } | undefined;
      return course?.id ?? null;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível cadastrar a disciplina.");
      return null;
    } finally {
      setSyncing(false);
    }
  }, [refresh]);

  const updateCourse = useCallback((id: string, input: Partial<ManualCourseInput>) => {
    return runMutation(() => requestJson(`/api/academic/courses/${id}`, { method: "PATCH", body: JSON.stringify(input) }), "Disciplina atualizada.");
  }, [runMutation]);

  const deleteCourse = useCallback((id: string) => {
    return runMutation(() => requestJson(`/api/academic/courses/${id}`, { method: "DELETE" }), "Disciplina removida.");
  }, [runMutation]);

  const addMeeting = useCallback((input: ManualMeetingInput) => {
    return runMutation(() => requestJson("/api/academic/meetings", { method: "POST", body: JSON.stringify(input) }), "Horário adicionado.");
  }, [runMutation]);

  const deleteMeeting = useCallback((id: string) => {
    return runMutation(() => requestJson(`/api/academic/meetings/${id}`, { method: "DELETE" }), "Horário removido.");
  }, [runMutation]);

  const addAssessment = useCallback((input: ManualAssessmentInput) => {
    return runMutation(() => requestJson("/api/academic/assessments", { method: "POST", body: JSON.stringify(input) }), "Avaliação adicionada.");
  }, [runMutation]);

  const updateAssessment = useCallback((id: string, input: Partial<Omit<ManualAssessmentInput, "courseId">>) => {
    return runMutation(() => requestJson(`/api/academic/assessments/${id}`, { method: "PATCH", body: JSON.stringify(input) }), "Nota atualizada.");
  }, [runMutation]);

  const deleteAssessment = useCallback((id: string) => {
    return runMutation(() => requestJson(`/api/academic/assessments/${id}`, { method: "DELETE" }), "Avaliação removida.");
  }, [runMutation]);

  const createEvent = useCallback((input: ManualEventInput) => {
    return runMutation(() => requestJson("/api/academic/events", { method: "POST", body: JSON.stringify(input) }), "Evento adicionado.");
  }, [runMutation]);

  const deleteEvent = useCallback((id: string) => {
    return runMutation(() => requestJson(`/api/academic/events/${id}`, { method: "DELETE" }), "Evento removido.");
  }, [runMutation]);

  const addComplementary = useCallback((input: ManualComplementaryInput) => {
    return runMutation(() => requestJson("/api/academic/complementary", { method: "POST", body: JSON.stringify(input) }), "Atividade registrada.");
  }, [runMutation]);

  const deleteComplementary = useCallback((id: string) => {
    return runMutation(() => requestJson(`/api/academic/complementary/${id}`, { method: "DELETE" }), "Atividade removida.");
  }, [runMutation]);

  useEffect(() => {
    if (allowLocalNotesPreview) {
      const previewTimer = window.setTimeout(() => { void loadOfflineState().finally(() => setLoading(false)); }, 0);
      return () => window.clearTimeout(previewTimer);
    }
    let active = true;
    const timer = window.setTimeout(() => {
      void (async () => {
        const restored = await loadOfflineState();
        if (active && restored) setLoading(false);
        try {
          await refresh();
        } catch {
          if (!restored) toast.error("Não foi possível carregar o painel nem uma cópia offline.");
        } finally {
          if (active) setLoading(false);
        }
      })();
    }, 0);
    const handleOffline = () => { void loadOfflineState(); };
    const handleOnline = () => { void refresh().catch(() => undefined); };
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [allowLocalNotesPreview, loadOfflineState, refresh]);

  const syncMeta = useMemo<AcademicSyncCompatMeta>(() => ({}), []);
  const syncWarnings = useMemo<string[]>(() => [], []);

  const value = useMemo<AcademicState>(() => ({
    snapshot,
    loading,
    syncing,
    hasSnapshot,
    sourceStatus,
    syncedAt,
    syncMeta,
    syncProgress: null,
    error,
    syncMessage: null,
    syncWarnings,
    sync,
    syncCourse,
    refresh,
    updateProfile,
    createCourse,
    updateCourse,
    deleteCourse,
    addMeeting,
    deleteMeeting,
    addAssessment,
    updateAssessment,
    deleteAssessment,
    createEvent,
    deleteEvent,
    addComplementary,
    deleteComplementary,
  }), [
    snapshot,
    loading,
    syncing,
    hasSnapshot,
    sourceStatus,
    syncedAt,
    syncMeta,
    error,
    syncWarnings,
    sync,
    syncCourse,
    refresh,
    updateProfile,
    createCourse,
    updateCourse,
    deleteCourse,
    addMeeting,
    deleteMeeting,
    addAssessment,
    updateAssessment,
    deleteAssessment,
    createEvent,
    deleteEvent,
    addComplementary,
    deleteComplementary,
  ]);

  return <AcademicContext.Provider value={value}>{children}</AcademicContext.Provider>;
}

export function useAcademic() {
  const context = useContext(AcademicContext);
  if (!context) throw new Error("useAcademic deve ser usado dentro de AcademicProvider");
  return context;
}
