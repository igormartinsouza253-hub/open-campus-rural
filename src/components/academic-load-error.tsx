"use client";

import { AlertTriangle, ArrowLeft, RefreshCw } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function AcademicLoadError({
  message,
  retry,
  backHref,
  backLabel,
}: {
  message?: string | null;
  retry: () => void | Promise<void>;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <div className="mx-auto max-w-2xl rounded-[2rem] border border-destructive/20 bg-destructive/[0.035] p-7 text-center sm:p-10">
      <span className="mx-auto grid size-14 place-items-center rounded-3xl bg-destructive/10 text-destructive">
        <AlertTriangle className="size-6" />
      </span>
      <h1 className="mt-5 text-2xl font-semibold">Não foi possível carregar as turmas</h1>
      <p className="mx-auto mt-2 max-w-lg leading-7 text-muted-foreground">
        {message || "O Campus Rural não conseguiu acessar os dados acadêmicos nem a cópia offline deste aparelho."}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {backHref && (
          <Button variant="outline" asChild>
            <Link href={backHref}><ArrowLeft />{backLabel || "Voltar"}</Link>
          </Button>
        )}
        <Button type="button" onClick={() => void retry()}>
          <RefreshCw />
          Tentar novamente
        </Button>
      </div>
    </div>
  );
}
