"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useClerk, useUser } from "@clerk/nextjs";
import { BookOpenCheck, CalendarRange, LoaderCircle, LogOut, RefreshCw, Settings2, UserRound } from "lucide-react";
import { useAcademic } from "@/components/academic-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { clearOfflineData } from "@/lib/offline-storage";

function formatUpdatedAt(value: string | null) {
  if (!value) return "Dados locais";
  return `Atualizado em: ${new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(value))}`;
}

export function StudentProfileDialog({ showIdentity = false }: { showIdentity?: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsRef = useRef<HTMLDivElement>(null);
  const { user } = useUser();
  const { signOut } = useClerk();
  const { snapshot, syncedAt, syncing, sync } = useAcademic();
  const student = snapshot?.student;
  const name = student?.name || user?.fullName || "Discente";
  const email = user?.primaryEmailAddress?.emailAddress || "E-mail não informado";
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("");
  const details = [
    ["Ingresso", student?.entryPeriod],
    ["Forma de ingresso", student?.admissionType],
    ["Situação", student?.status],
    ["Currículo", student?.curriculum],
    ["Previsão regular", student?.standardCompletion],
    ["Prazo máximo", student?.maximumCompletion],
  ].filter((item): item is [string, string] => Boolean(item[1]));

  useEffect(() => {
    if (!detailsOpen) return;
    const frame = window.requestAnimationFrame(() => detailsRef.current?.scrollTo({ top: 0 }));
    return () => window.cancelAnimationFrame(frame);
  }, [detailsOpen]);

  async function handleSignOut() {
    await clearOfflineData();
    await signOut({ redirectUrl: "/" });
  }

  const detailsDialog = <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
    {showIdentity && <DialogTrigger render={<button type="button" className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl px-1.5 text-left outline-none ring-offset-background transition hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" aria-label="Abrir informações do discente" />}>
      <Avatar size="lg" className="shrink-0"><AvatarImage src={user?.imageUrl} alt={name} /><AvatarFallback>{initials}</AvatarFallback></Avatar>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{name}</span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">{email}</span>
      </span>
    </DialogTrigger>}
    <DialogContent ref={detailsRef} className="max-h-[90dvh] overflow-y-auto rounded-3xl p-4 sm:max-w-2xl sm:p-6">
      <DialogHeader className="pr-8">
        <div className="flex items-center gap-3 sm:gap-4">
          <Avatar className="size-12 sm:size-14"><AvatarImage src={user?.imageUrl} alt={name} /><AvatarFallback>{initials}</AvatarFallback></Avatar>
          <div className="min-w-0"><DialogTitle className="text-lg leading-tight sm:text-xl">{name}</DialogTitle><DialogDescription className="mt-1 line-clamp-2 text-xs sm:text-sm">{student?.course || user?.primaryEmailAddress?.emailAddress}</DialogDescription>{student?.status && <Badge className="mt-1.5">{student.status}</Badge>}</div>
        </div>
      </DialogHeader>
      {details.length > 0 && <div className="grid grid-cols-2 gap-2 sm:gap-3">{details.map(([label, value]) => <div key={label} className="min-w-0 rounded-2xl bg-muted/60 p-3 sm:p-4"><p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:text-xs">{label}</p><p className="mt-1 truncate text-sm font-semibold sm:text-base" title={value}>{value}</p></div>)}</div>}
      <div className="grid gap-2 sm:grid-cols-2">
        <DialogClose nativeButton={false} render={<Button asChild variant="outline" className="justify-start" />}><Link href="/app/academico/progresso"><BookOpenCheck />Ver progresso do curso</Link></DialogClose>
        <DialogClose nativeButton={false} render={<Button asChild variant="outline" className="justify-start" />}><Link href="/app/academico/grade"><CalendarRange />Ver grade de horários</Link></DialogClose>
        <DialogClose nativeButton={false} render={<Button asChild variant="outline" className="justify-start" />}><Link href="/app/configuracoes"><Settings2 />Configurações</Link></DialogClose>
        <Button variant="destructive" className="justify-start" onClick={() => void handleSignOut()}><LogOut />Sair desta conta</Button>
      </div>
      {!student?.course && <div className="flex items-start gap-3 rounded-2xl border border-dashed p-4 text-muted-foreground"><UserRound className="mt-0.5 size-5 shrink-0" /><p>Cadastre suas disciplinas e dados do curso para personalizar seu perfil acadêmico.</p></div>}
    </DialogContent>
  </Dialog>;

  if (showIdentity) return detailsDialog;

  return <>
    <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
      <DropdownMenuTrigger render={<button type="button" className="grid min-h-11 min-w-11 place-items-center rounded-full outline-none ring-offset-background transition hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" aria-label="Abrir menu da conta" />}>
        <Avatar size="lg" className="shrink-0"><AvatarImage src={user?.imageUrl} alt={name} /><AvatarFallback>{initials}</AvatarFallback></Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-[min(21rem,calc(100vw-2rem))] rounded-2xl p-2 shadow-2xl">
        <div className="flex items-center gap-3 px-2 py-3">
          <Avatar className="size-12 shrink-0"><AvatarImage src={user?.imageUrl} alt={name} /><AvatarFallback>{initials}</AvatarFallback></Avatar>
          <div className="min-w-0">
            <p className="truncate font-semibold">{name}</p>
            <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-muted-foreground">{student?.course || "Curso não configurado"}</p>
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-11 gap-3 rounded-xl px-3 py-2.5" onClick={() => {
          setMenuOpen(false);
          setDetailsOpen(true);
        }}>
          <UserRound className="size-4 text-muted-foreground" />
          <span>Informações do discente</span>
        </DropdownMenuItem>
        <DropdownMenuItem disabled={syncing} className="min-h-14 items-start gap-3 rounded-xl px-3 py-2.5" onClick={() => void sync(true)}>
          {syncing ? <LoaderCircle className="mt-0.5 size-4 animate-spin text-primary" /> : <RefreshCw className="mt-0.5 size-4 text-muted-foreground" />}
          <span className="min-w-0">
            <span className="block font-medium">{syncing ? "Atualizando…" : "Atualizar dados"}</span>
            <span className="mt-0.5 block text-xs font-normal leading-4 text-muted-foreground">{formatUpdatedAt(syncedAt)}</span>
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/app/configuracoes" />} className="min-h-11 gap-3 rounded-xl px-3 py-2.5">
          <Settings2 className="size-4 text-muted-foreground" />
          <span>Configurações</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" className="min-h-11 gap-3 rounded-xl px-3 py-2.5" onClick={() => void handleSignOut()}>
          <LogOut className="size-4" />
          <span>Sair da conta</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    {detailsDialog}
  </>;
}
