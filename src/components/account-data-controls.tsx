"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { clearOfflineData } from "@/lib/offline-storage";

export function AccountDataControls() {
  const router = useRouter();
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function exportData() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/account/data", { cache: "no-store" });
      if (!response.ok) throw new Error("Não foi possível exportar os dados.");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "campus-rural-dados.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setMessage("Exportação iniciada. Verifique seus downloads.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha na exportação.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    if (confirmation !== "EXCLUIR") return;
    const accepted = window.confirm("Esta ação é permanente. Excluir a conta e os dados armazenados?");
    if (!accepted) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/account/data", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirmation }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string; warning?: string; identityDeleted?: boolean };
      if (!response.ok && response.status !== 202) throw new Error(result.error || "Não foi possível excluir a conta.");
      await clearOfflineData().catch(() => undefined);
      if (response.status === 202 || result.identityDeleted === false) {
        setMessage(result.warning || "Os dados foram excluídos, mas a conta de autenticação exige atendimento do operador.");
        setConfirmation("");
        return;
      }
      router.replace("/entrar?accountDeleted=1");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha ao excluir a conta.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium">Exportar seus dados</p>
          <p className="text-sm text-muted-foreground">Baixe um arquivo JSON com seus registros acadêmicos e cadernos.</p>
        </div>
        <button type="button" onClick={exportData} disabled={busy} className="rounded-xl border px-4 py-2 text-sm font-medium transition hover:bg-muted disabled:opacity-50">
          {busy ? "Aguarde..." : "Exportar JSON"}
        </button>
      </div>
      <div className="border-t pt-4">
        <p className="font-medium text-destructive">Excluir conta e dados</p>
        <p className="mt-1 text-sm text-muted-foreground">Remove os registros desta conta do banco e tenta apagar a pasta de aplicativo do Campus Rural no OneDrive conectado. A exclusão é permanente.</p>
        <label htmlFor="delete-account-confirmation" className="mt-3 block text-sm">Digite <strong>EXCLUIR</strong> para habilitar a ação.</label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input id="delete-account-confirmation" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" className="min-w-0 flex-1 rounded-xl border bg-background px-3 py-2 text-sm" placeholder="EXCLUIR" />
          <button type="button" onClick={deleteAccount} disabled={busy || confirmation !== "EXCLUIR"} className="rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground disabled:opacity-40">
            Excluir conta
          </button>
        </div>
      </div>
      {message ? <p role="status" className="text-sm text-muted-foreground">{message}</p> : null}
      <p className="text-xs text-muted-foreground">A exportação inclui metadados dos arquivos, mas não os bytes de anexos/gravações armazenados no banco. Arquivos no OneDrive podem exigir exportação separada.</p>
    </div>
  );
}
