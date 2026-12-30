"use client";

import { AlertTriangle, LoaderCircle, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";

type Props = {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  tone?: "danger" | "warning";
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
};

export function NotesConfirmDialog({ title, description, confirmLabel = "Excluir", cancelLabel = "Cancelar", busy = false, tone = "danger", onCancel, onConfirm }: Props) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const cancelHandler = useRef(onCancel);
  useEffect(() => { cancelHandler.current = onCancel; }, [onCancel]);
  useEffect(() => {
    const panel = panelRef.current;
    const previous = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    const focusable = () => [...(panel?.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') || [])];
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) { event.preventDefault(); cancelHandler.current(); return; }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0]; const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    panel?.addEventListener("keydown", keydown);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { panel?.removeEventListener("keydown", keydown); document.body.style.overflow = overflow; previous?.focus(); };
  }, [busy]);
  return <div className="notes-confirm-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onCancel(); }}>
    <div ref={panelRef} role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} className="notes-confirm-panel">
      <div className={tone === "danger" ? "notes-confirm-icon is-danger" : "notes-confirm-icon is-warning"}><AlertTriangle/></div>
      <button onClick={onCancel} disabled={busy} aria-label="Fechar confirmação" className="notes-confirm-close"><X/></button>
      <div><p className="notes-confirm-eyebrow">Confirme a ação</p><h2 id={titleId}>{title}</h2><p id={descriptionId}>{description}</p></div>
      <div className="notes-confirm-actions"><button ref={cancelRef} onClick={onCancel} disabled={busy} className="notes-confirm-cancel">{cancelLabel}</button><button onClick={() => void onConfirm()} disabled={busy} className={tone === "danger" ? "notes-confirm-submit is-danger" : "notes-confirm-submit is-warning"}>{busy && <LoaderCircle className="animate-spin"/>}{confirmLabel}</button></div>
    </div>
  </div>;
}
