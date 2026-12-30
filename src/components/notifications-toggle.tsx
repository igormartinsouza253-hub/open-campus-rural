"use client";

import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";

function decodeBase64Url(value: string) {
  const padding = "=".repeat((4 - value.length % 4) % 4);
  const raw = atob((value + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((character) => character.charCodeAt(0)));
}

export function NotificationsToggle() {
  const [enabled, setEnabled] = useState(false);
  const [supported, setSupported] = useState(true);
  useEffect(() => { const timer = window.setTimeout(() => { if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setSupported(false); void navigator.serviceWorker.ready.then((registration) => registration.pushManager.getSubscription()).then((subscription) => setEnabled(Boolean(subscription))); }, 0); return () => window.clearTimeout(timer); }, []);
  async function toggle(next: boolean) {
    if (!next) { const registration = await navigator.serviceWorker.ready; const subscription = await registration.pushManager.getSubscription(); await subscription?.unsubscribe(); await fetch("/api/push/subscribe", { method: "DELETE" }); setEnabled(false); window.dispatchEvent(new Event("campus-rural-push-change")); toast.success("Alertas desativados neste aparelho."); return; }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return toast.error("Permissão de notificações não concedida.");
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!publicKey) return toast.error("Notificações ainda não foram configuradas.");
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeBase64Url(publicKey) });
    const response = await fetch("/api/push/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(subscription.toJSON()) });
    if (!response.ok) return toast.error("Não foi possível ativar as notificações.");
    setEnabled(true); window.dispatchEvent(new Event("campus-rural-push-change")); toast.success("Alertas de segurança e acadêmicos ativados neste aparelho.");
  }
  return <div className="flex items-center justify-between gap-5 rounded-2xl border p-4"><div className="flex gap-3"><BellRing className="mt-0.5 size-5 shrink-0 text-primary" /><div><p className="font-medium">Alertas neste aparelho</p><p className="mt-1 text-sm leading-6 text-muted-foreground">Receba avisos de segurança e novidades acadêmicas importantes.</p></div></div><Switch checked={enabled} disabled={!supported} onCheckedChange={(value) => void toggle(value)} aria-label="Ativar alertas" /></div>;
}
