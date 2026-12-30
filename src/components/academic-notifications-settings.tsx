"use client";

import { useEffect, useState } from "react";
import { BellDot, Clock3 } from "lucide-react";
import { toast } from "sonner";
import type { AcademicNotificationPreferences } from "@/lib/academic-types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

const defaults: AcademicNotificationPreferences = { notices: true, quietHours: { enabled: true, start: "22:00", end: "07:00" } };
const labels = {
  notices: ["Novos avisos", "Comunicados do portal da universidade e coordenação"],
} as const;

export function AcademicNotificationsSettings() {
  const [preferences, setPreferences] = useState(defaults);
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const load = () => {
      setLoading(true);
      void fetch("/api/push/preferences", { cache: "no-store" })
        .then((response) => response.ok ? response.json() : Promise.reject())
        .then((data) => {
          setPreferences({
            ...defaults,
            notices: data.preferences?.notices ?? defaults.notices,
            quietHours: { ...defaults.quietHours, ...data.preferences?.quietHours },
          });
          setSubscribed(data.subscribed);
        })
        .finally(() => setLoading(false));
    };
    const timer = window.setTimeout(load, 0);
    window.addEventListener("campus-rural-push-change", load);
    return () => { window.clearTimeout(timer); window.removeEventListener("campus-rural-push-change", load); };
  }, []);
  async function save(next: AcademicNotificationPreferences) {
    setPreferences(next);
    const response = await fetch("/api/push/preferences", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(next) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) toast.error(data.error || "Não foi possível salvar.");
    else toast.success("Preferências de alertas atualizadas.");
  }
  return <div className={`grid gap-3 ${loading ? "animate-pulse opacity-60" : ""}`}>
    {!subscribed && !loading && <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200">Ative primeiro os alertas neste aparelho na seção de segurança.</div>}
    {(Object.keys(labels) as Array<keyof typeof labels>).map((key) => <div key={key} className="flex items-center justify-between gap-5 rounded-2xl border p-4"><div className="flex gap-3"><BellDot className="mt-0.5 size-5 shrink-0 text-primary" /><div><p className="font-medium">{labels[key][0]}</p><p className="mt-1 text-sm leading-6 text-muted-foreground">{labels[key][1]}</p></div></div><Switch checked={preferences[key]} disabled={!subscribed || loading} onCheckedChange={(value) => void save({ ...preferences, [key]: value })} /></div>)}
    <div className="rounded-2xl border p-4"><div className="flex items-center justify-between gap-5"><div className="flex gap-3"><Clock3 className="mt-0.5 size-5 shrink-0 text-primary" /><div><p className="font-medium">Horário silencioso</p><p className="mt-1 text-sm text-muted-foreground">Evita alertas durante o descanso; as novidades continuam no app.</p></div></div><Switch checked={preferences.quietHours.enabled} disabled={!subscribed || loading} onCheckedChange={(enabled) => void save({ ...preferences, quietHours: { ...preferences.quietHours, enabled } })} /></div>{preferences.quietHours.enabled && <div className="mt-4 grid grid-cols-2 gap-3 border-t pt-4"><div className="grid gap-2"><Label htmlFor="quiet-start">A partir de</Label><Input id="quiet-start" type="time" value={preferences.quietHours.start} disabled={!subscribed} onChange={(event) => setPreferences({ ...preferences, quietHours: { ...preferences.quietHours, start: event.target.value } })} onBlur={() => void save(preferences)} /></div><div className="grid gap-2"><Label htmlFor="quiet-end">Até</Label><Input id="quiet-end" type="time" value={preferences.quietHours.end} disabled={!subscribed} onChange={(event) => setPreferences({ ...preferences, quietHours: { ...preferences.quietHours, end: event.target.value } })} onBlur={() => void save(preferences)} /></div></div>}</div>
  </div>;
}
