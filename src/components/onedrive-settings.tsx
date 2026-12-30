"use client";

import { CheckCircle2, Cloud, LoaderCircle, Unplug } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

type Status = { connected: boolean; needsReconnect?: boolean; error?: string; connection?: { email?: string | null; displayName?: string | null; scope?: string } | null };

export function OneDriveSettings() {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const response = await fetch("/api/integrations/onedrive", { cache: "no-store" });
    const data = await response.json().catch(() => null) as Status | null;
    if (response.ok && data) setStatus(data); else setStatus({ connected: false });
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load]);
  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get("onedrive");
    if (result === "connected") toast.success("OneDrive conectado ao Campus Rural.");
    if (result === "error") toast.error("A autorização do OneDrive não foi concluída.");
  }, []);
  async function disconnect() {
    if (!window.confirm("Desconectar o OneDrive? As gravações já enviadas continuarão na sua conta, mas o Campus Rural perderá o acesso.")) return;
    setBusy(true);
    try {
      const response = await fetch("/api/integrations/onedrive", { method: "DELETE" });
      if (!response.ok) throw new Error();
      setStatus({ connected: false }); toast.success("OneDrive desconectado.");
    } catch { toast.error("Não foi possível desconectar o OneDrive."); } finally { setBusy(false); }
  }
  if (!status) return <div className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin"/>Verificando conexão…</div>;
  if (status.connected) return <div className="space-y-4"><div className="flex items-start gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/8 p-4"><CheckCircle2 className="mt-0.5 size-5 text-emerald-600"/><div><strong className="block text-sm">OneDrive conectado</strong><span className="text-xs text-muted-foreground">{status.connection?.displayName || "Conta institucional"}{status.connection?.email ? ` · ${status.connection.email}` : ""}</span><p className="mt-2 text-xs text-muted-foreground">O Campus Rural acessa somente sua própria pasta de aplicativo.</p></div></div><button disabled={busy} onClick={() => void disconnect()} className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"><Unplug className="size-4"/>{busy ? "Desconectando…" : "Desconectar"}</button></div>;
  return <div className="space-y-4">{status.error && <p className="rounded-xl border border-amber-500/25 bg-amber-500/8 p-3 text-sm text-amber-800 dark:text-amber-200">{status.error}</p>}<p className="text-sm text-muted-foreground">Conecte sua conta institucional para guardar gravações e materiais em uma pasta exclusiva do Campus Rural. Os envios longos são retomáveis e não dependem do limite do servidor.</p><a href="/api/integrations/onedrive/connect" className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"><Cloud className="size-4"/>{status.needsReconnect ? "Reconectar OneDrive" : "Conectar OneDrive institucional"}</a></div>;
}
