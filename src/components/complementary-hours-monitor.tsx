"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CircleCheck,
  Clock3,
  Copy,
  FileSearch,
  FileText,
  LoaderCircle,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useAcademic } from "@/components/academic-provider";
import type { ComplementaryActivity, ComplementaryActivityOption, ComplementaryActivityStatus } from "@/lib/academic-types";
import type { CertificateAnalysis } from "@/lib/certificate-analyzer";
import { DEFAULT_COMPLEMENTARY_CATALOG } from "@/lib/complementary-catalog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const statusConfig: Record<ComplementaryActivityStatus, { label: string; icon: typeof Clock3; className: string }> = {
  submitted: { label: "Em análise", icon: Clock3, className: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300" },
  approved: { label: "Aprovado", icon: CircleCheck, className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
  rejected: { label: "Não aprovado", icon: XCircle, className: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300" },
  returned: { label: "Correção solicitada", icon: RotateCcw, className: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300" },
  cancelled: { label: "Cancelado", icon: XCircle, className: "border-muted bg-muted/50 text-muted-foreground" },
  unknown: { label: "Acompanhar", icon: Clock3, className: "border-border bg-muted/40 text-muted-foreground" },
};

function formatDate(value: string) {
  const [day, month, year] = value.split("/");
  if (day && month && year) return `${day}/${month}/${year}`;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("pt-BR").format(date);
}

function normalizedActivityValue(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleUpperCase("pt-BR").trim();
}

function activityHours(activity: ComplementaryActivity, options: ComplementaryActivityOption[]) {
  const reported = activity.status === "approved" ? activity.approvedHours : activity.requestedHours;
  const option = options.find((candidate) => (
    normalizedActivityValue(candidate.group) === normalizedActivityValue(activity.category)
    && normalizedActivityValue(candidate.name) === normalizedActivityValue(activity.type)
  ));
  const maximum = option?.maxHours ?? 10_000;
  if (Number.isFinite(reported) && reported >= 0 && reported <= maximum) return reported;
  return activity.status === "submitted" ? option?.maxHours ?? 0 : 0;
}

function ActivityCard({ activity, options, onDelete }: { activity: ComplementaryActivity; options: ComplementaryActivityOption[]; onDelete?: (id: string) => void }) {
  const config = statusConfig[activity.status];
  const Icon = config.icon;
  const hours = activityHours(activity, options);
  return (
    <article className="rounded-3xl border bg-card/70 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={cn("gap-1.5", config.className)}>
              <Icon className="size-3.5" />
              {config.label}
            </Badge>
            <span className="text-xs text-muted-foreground">{formatDate(activity.submittedAt)}</span>
          </div>
          <h3 className="mt-3 text-base font-semibold leading-snug">{activity.description}</h3>
          <p className="mt-1 break-words text-sm leading-6 text-muted-foreground">
            {activity.category}{activity.type ? ` · ${activity.type}` : ""}
          </p>
        </div>
        <div className="flex items-start gap-2">
          <div className="min-w-20 rounded-2xl bg-muted/55 px-3 py-2 text-right">
            <p className="text-lg font-semibold tabular-nums">
              {hours.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}h
            </p>
            <p className="text-[11px] text-muted-foreground">
              {activity.status === "approved" ? "aprovadas" : "solicitadas"}
            </p>
          </div>
          {onDelete && (
            <button type="button" onClick={() => onDelete(activity.id)} aria-label={`Remover ${activity.description}`} className="mt-1 text-muted-foreground transition hover:text-destructive">
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function AnalysisResult({ analysis }: { analysis: CertificateAnalysis }) {
  const [copied, setCopied] = useState(false);
  const descriptionLimit = analysis.descriptionLimit ?? 100;
  const copyDescription = async () => {
    try {
      await navigator.clipboard.writeText(analysis.description);
      setCopied(true);
      toast.success("Descrição copiada.");
    } catch {
      toast.error("Não foi possível copiar automaticamente.");
    }
  };

  return (
    <div className="mt-5 grid gap-4">
      <div className="rounded-3xl border border-primary/20 bg-primary/5 p-4 sm:p-5">
        {analysis.category ? <>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="gap-1.5"><ShieldCheck className="size-3.5" />Sugestão {analysis.category.confidence}</Badge>
            {analysis.declaredHours !== undefined && <Badge variant="outline">{analysis.declaredHours}h identificadas</Badge>}
            {analysis.category.maxHours !== undefined && <Badge variant="outline">Limite sugerido: {analysis.category.maxHours}h</Badge>}
          </div>
          <p className="mt-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">Categoria no catálogo local</p>
          <h3 className="mt-1 text-lg font-semibold">{analysis.category.group}</h3>
          <p className="mt-1 break-words text-sm font-medium text-primary">{analysis.category.suggestedType}</p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{analysis.category.reason}</p>
          {(analysis.category.alternatives?.length || 0) > 0 && <div className="mt-4 border-t pt-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Outras opções próximas disponíveis</p>
            <div className="mt-2 grid gap-2">
              {analysis.category.alternatives?.map((option) => <p key={option.optionId} className="rounded-2xl bg-background/60 px-3 py-2 text-xs leading-5">
                <span className="font-medium">{option.group}</span> · {option.name} · até {option.maxHours}h
              </p>)}
            </div>
          </div>}
        </> : <>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5"><AlertTriangle className="size-3.5" />Categoria não identificada</Badge>
            {analysis.declaredHours !== undefined && <Badge variant="outline">{analysis.declaredHours}h identificadas</Badge>}
          </div>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">Nenhuma das opções do catálogo correspondeu com segurança ao certificado. Confirme a categoria com a coordenação antes do envio.</p>
        </>}
      </div>

      <div className="rounded-3xl border bg-card/70 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold">Descrição sugerida</h3>
          <Button size="sm" variant="outline" onClick={copyDescription}>
            {copied ? <Check /> : <Copy />}
            {copied ? "Copiada" : "Copiar"}
          </Button>
        </div>
        <p className="mt-4 rounded-2xl bg-muted/50 p-4 text-sm leading-6">{analysis.description}</p>
        <p className="mt-2 text-right text-xs font-medium text-muted-foreground">{analysis.description.length}/{descriptionLimit} caracteres</p>
      </div>

      <div className="rounded-3xl border bg-card/70 p-4 sm:p-5">
        <h3 className="font-semibold">Como registrar</h3>
        <ol className="mt-4 grid gap-3">
          {analysis.instructions.map((instruction, index) => (
            <li key={instruction} className="flex gap-3 text-sm leading-6">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{index + 1}</span>
              <span>{instruction}</span>
            </li>
          ))}
        </ol>
        <Button asChild className="mt-5 w-full sm:w-auto">
          <a href="https://www.openstreetmap.org/" target="_blank" rel="noreferrer">
            Abrir SIGAA
            <ArrowUpRight />
          </a>
        </Button>
      </div>

      {analysis.warnings.length > 0 && (
        <div className="rounded-3xl border border-amber-500/25 bg-amber-500/10 p-4 sm:p-5">
          <h3 className="flex items-center gap-2 font-semibold text-amber-800 dark:text-amber-200"><AlertTriangle className="size-4" />Confira antes de enviar</h3>
          <ul className="mt-3 grid gap-2 text-sm leading-6 text-muted-foreground">
            {analysis.warnings.map((warning) => <li key={warning}>• {warning}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

function AddComplementaryDialog({ options }: { options: ComplementaryActivityOption[] }) {
  const { addComplementary, syncing } = useAcademic();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState(options[0]?.group || "Ensino");
  const [type, setType] = useState(options[0]?.name || "");
  const [description, setDescription] = useState("");
  const [hours, setHours] = useState("20");
  const [status, setStatus] = useState<"approved" | "submitted">("approved");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const ok = await addComplementary({
      category: category.trim(),
      type: type.trim(),
      description: description.trim(),
      hours: Number(hours),
      status,
    });
    if (ok) {
      setDescription("");
      setOpen(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="w-full" />}>
        <Plus />
        Registrar atividade
      </DialogTrigger>
      <DialogContent className="rounded-3xl p-5 sm:max-w-md sm:p-6">
        <DialogHeader>
          <DialogTitle>Registrar horas complementares</DialogTitle>
          <DialogDescription>Adicione manualmente uma atividade complementar concluída ou em análise.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void handleSubmit(event)} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label>Categoria</Label>
            <Select value={category} onValueChange={(v) => setCategory(v || "Ensino")}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[...new Set(options.map((o) => o.group))].map((group) => <SelectItem key={group} value={group}>{group}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="comp-type">Tipo (opcional)</Label>
            <Input id="comp-type" value={type} onChange={(e) => setType(e.target.value)} placeholder="Ex.: Monitoria acadêmica" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="comp-desc">Descrição</Label>
            <Input id="comp-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex.: Participação em semana acadêmica" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="comp-hours">Horas</Label>
              <Input id="comp-hours" type="number" step="0.5" min={0.5} max={500} value={hours} onChange={(e) => setHours(e.target.value)} required />
            </div>
            <div className="grid gap-1.5">
              <Label>Situação</Label>
              <Select value={status} onValueChange={(v) => setStatus((v || "approved") as typeof status)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="approved">Aprovada</SelectItem>
                  <SelectItem value="submitted">Em análise</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={syncing || !description.trim() || Number(hours) <= 0}>Salvar registro</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ComplementaryHoursMonitor() {
  const { snapshot, deleteComplementary } = useAcademic();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<CertificateAnalysis | null>(null);
  const activities = snapshot?.complementaryActivities || [];
  const activityOptions = snapshot?.complementaryActivityOptions?.length ? snapshot.complementaryActivityOptions : DEFAULT_COMPLEMENTARY_CATALOG;
  const workload = snapshot?.workload.find((category) => category.name.toLocaleLowerCase("pt-BR").includes("complement"));
  const requiredHours = workload?.requiredHours || 0;
  const approvedHours = activities.reduce((sum, activity) => sum + activity.approvedHours, 0);
  const percent = requiredHours ? Math.min(100, Math.round((approvedHours / requiredHours) * 100)) : 0;
  const inAnalysis = activities.filter((activity) => activity.status === "submitted").length;
  const approved = activities.filter((activity) => activity.status === "approved").length;
  const sortedActivities = [...activities].sort((a, b) => {
    if (a.status === "submitted" && b.status !== "submitted") return -1;
    if (b.status === "submitted" && a.status !== "submitted") return 1;
    return b.submittedAt.localeCompare(a.submittedAt);
  });

  const analyze = async () => {
    if (!file) return;
    if (!navigator.onLine) {
      toast.error("A análise de um novo PDF precisa de internet.");
      return;
    }
    setAnalyzing(true);
    setAnalysis(null);
    try {
      const formData = new FormData();
      formData.set("certificate", file);
      const response = await fetch("/api/complementary-hours/analyze", { method: "POST", body: formData });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível analisar o certificado.");
      setAnalysis(data.analysis);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível analisar o certificado.");
    } finally {
      setAnalyzing(false);
    }
  };

  const selectFile = (selected?: File) => {
    if (!selected) return;
    if (!selected.name.toLocaleLowerCase("pt-BR").endsWith(".pdf")) {
      toast.error("Selecione um arquivo PDF.");
      return;
    }
    if (selected.size > 4 * 1024 * 1024) {
      toast.error("O PDF deve ter no máximo 4 MB.");
      return;
    }
    setFile(selected);
    setAnalysis(null);
  };

  return (
    <div className="grid gap-8">
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,.65fr)]">
        <Card className="rounded-3xl border-primary/15 bg-gradient-to-br from-primary/12 via-card to-card">
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardDescription>Carga horária aprovada</CardDescription>
                <CardTitle className="mt-2 text-4xl">{approvedHours}h</CardTitle>
              </div>
              <Badge variant="outline">{requiredHours ? `${percent}% de ${requiredHours}h` : "Meta não informada"}</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <Progress value={percent} />
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-background/60 p-3">
                <p className="text-2xl font-semibold tabular-nums">{inAnalysis}</p>
                <p className="text-xs text-muted-foreground">em análise</p>
              </div>
              <div className="rounded-2xl bg-background/60 p-3">
                <p className="text-2xl font-semibold tabular-nums">{approved}</p>
                <p className="text-xs text-muted-foreground">registros aprovados</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-3xl">
          <CardHeader>
            <CardTitle className="text-base">Cadastro manual</CardTitle>
            <CardDescription>Registre suas atividades complementares e acompanhe sua carga horária acumulada.</CardDescription>
          </CardHeader>
          <CardContent>
            <AddComplementaryDialog options={activityOptions} />
          </CardContent>
        </Card>
      </section>

      <section>
        <div className="mb-4">
          <p className="text-sm font-medium text-primary">Acompanhamento</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Certificados registrados</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">Controle pessoal das suas atividades complementares.</p>
        </div>
        {sortedActivities.length > 0 ? (
          <div className="grid gap-3 xl:grid-cols-2">{sortedActivities.map((activity) => <ActivityCard key={activity.id} activity={activity} options={activityOptions} onDelete={(id) => void deleteComplementary(id)} />)}</div>
        ) : (
          <div className="rounded-3xl border border-dashed p-7 text-center">
            <FileText className="mx-auto size-7 text-muted-foreground" />
            <p className="mt-3 font-medium">Nenhum registro encontrado</p>
            <p className="mt-1 text-sm text-muted-foreground">Use o botão acima para registrar sua primeira atividade complementar.</p>
          </div>
        )}
      </section>

      <section>
        <Card className="rounded-3xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl"><FileSearch className="size-5 text-primary" />Analisar um certificado</CardTitle>
            <CardDescription>Confira a categoria, prepare uma descrição e receba o passo a passo antes de registrar. O PDF não é armazenado.</CardDescription>
          </CardHeader>
          <CardContent>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              onChange={(event) => selectFile(event.target.files?.[0])}
            />
            <button
              type="button"
              className="flex min-h-36 w-full flex-col items-center justify-center rounded-3xl border border-dashed border-primary/30 bg-primary/5 p-5 text-center transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => inputRef.current?.click()}
              onDrop={(event) => {
                event.preventDefault();
                selectFile(event.dataTransfer.files[0]);
              }}
              onDragOver={(event) => event.preventDefault()}
            >
              <Upload className="size-7 text-primary" />
              <span className="mt-3 font-medium">{file ? file.name : "Escolher certificado em PDF"}</span>
              <span className="mt-1 text-xs text-muted-foreground">{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : "Arquivo de até 4 MB, com texto legível"}</span>
            </button>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Button className="sm:min-w-48" disabled={!file || analyzing} onClick={() => void analyze()}>
                {analyzing ? <LoaderCircle className="animate-spin" /> : <FileSearch />}
                {analyzing ? "Lendo certificado" : "Analisar certificado"}
              </Button>
              {file && <Button variant="ghost" onClick={() => { setFile(null); setAnalysis(null); if (inputRef.current) inputRef.current.value = ""; }}>Remover arquivo</Button>}
            </div>
            {analysis && <AnalysisResult key={analysis.description} analysis={analysis} />}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
