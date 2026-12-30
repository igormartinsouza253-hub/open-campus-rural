"use client";

import { BellDot, Cloud, DatabaseBackup, Palette, ShieldCheck } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { NotificationsToggle } from "@/components/notifications-toggle";
import { AcademicNotificationsSettings } from "@/components/academic-notifications-settings";
import { ThemePreference } from "@/components/theme-preference";
import { OneDriveSettings } from "@/components/onedrive-settings";
import { AccountDataControls } from "@/components/account-data-controls";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function SettingsPage() {
  return <div><PageHeading eyebrow="Conta e privacidade" title="Configurações" description="Controle a aparência, armazenamento, notificações e seus dados." /><div className="grid gap-6 xl:grid-cols-2">
    <Card className="rounded-3xl xl:col-span-2"><CardHeader><CardTitle className="flex items-center gap-2"><Palette className="size-5 text-primary" />Aparência</CardTitle><p className="text-sm text-muted-foreground">Escolha como o Campus Rural deve aparecer neste aparelho.</p></CardHeader><CardContent><ThemePreference /></CardContent></Card>
    <Card className="rounded-3xl"><CardHeader><CardTitle className="flex items-center gap-2"><Cloud className="size-5 text-primary" />Armazenamento no OneDrive</CardTitle></CardHeader><CardContent><OneDriveSettings /></CardContent></Card>
    <Card className="rounded-3xl"><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-5 text-primary" />Notificações neste navegador</CardTitle></CardHeader><CardContent><NotificationsToggle /></CardContent></Card>
    <Card className="rounded-3xl xl:col-span-2"><CardHeader><CardTitle className="flex items-center gap-2"><BellDot className="size-5 text-primary" />Alertas</CardTitle><p className="text-sm text-muted-foreground">Escolha o que merece interromper você neste aparelho.</p></CardHeader><CardContent><AcademicNotificationsSettings /></CardContent></Card>
    <Card className="rounded-3xl xl:col-span-2"><CardHeader><CardTitle className="flex items-center gap-2"><DatabaseBackup className="size-5 text-primary" />Seus dados</CardTitle><p className="text-sm text-muted-foreground">Exporte uma cópia ou solicite a exclusão permanente da conta.</p></CardHeader><CardContent><AccountDataControls /></CardContent></Card>
  </div></div>;
}
