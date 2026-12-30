"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight, BookOpen, Building2, CalendarDays, ExternalLink, GraduationCap,
  CheckCircle2, FileText, Layers3, LoaderCircle, MessageSquareWarning, Search, Sparkles, UserRound, WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import type { UniversitySearchKind, UniversitySearchResponse, UniversitySearchResult } from "@/lib/university-search-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const suggestions = [
  "Quem é o professor de Cálculo II?",
  "Quais turmas posso puxar?",
  "Qual o horário do RU?",
  "Onde fica a Biblioteca Central?",
  "Quando começa o próximo período?",
  "Pré-requisitos de Banco de Dados",
];

const kindInfo: Record<UniversitySearchKind, { label: string; icon: typeof Search; className: string }> = {
  course: { label: "Disciplina cursada", icon: BookOpen, className: "bg-blue-500/12 text-blue-700 dark:text-blue-300" },
  offering: { label: "Turma ofertada", icon: Layers3, className: "bg-violet-500/12 text-violet-700 dark:text-violet-300" },
  professor: { label: "Professor", icon: UserRound, className: "bg-cyan-500/12 text-cyan-800 dark:text-cyan-300" },
  curriculum: { label: "Estrutura curricular", icon: GraduationCap, className: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  event: { label: "Agenda", icon: CalendarDays, className: "bg-pink-500/12 text-pink-700 dark:text-pink-300" },
  notice: { label: "Aviso", icon: Building2, className: "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300" },
  note: { label: "Notes Campus", icon: FileText, className: "bg-orange-500/12 text-orange-800 dark:text-orange-300" },
  service: { label: "Serviço", icon: Building2, className: "bg-primary/10 text-primary" },
  web: { label: "Página oficial", icon: ExternalLink, className: "bg-muted text-muted-foreground" },
};

type SearchFilter = "all" | "academic" | "services" | "web";

function belongsTo(result: UniversitySearchResult, filter: SearchFilter) {
  if (filter === "all") return true;
  if (filter === "services") return result.kind === "service";
  if (filter === "web") return result.kind === "web" || Boolean(result.external);
  return ["course", "offering", "professor", "curriculum", "event", "notice"].includes(result.kind) && !result.external;
}

export function GlobalUniversitySearch({ initialQuery = "" }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [data, setData] = useState<UniversitySearchResponse>();
  const [loading, setLoading] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportedQuery, setReportedQuery] = useState("");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<SearchFilter>("all");
  const filtered = useMemo(() => data?.results.filter((result) => belongsTo(result, filter)) || [], [data, filter]);

  const executeSearch = useCallback(async (value: string) => {
    const clean = value.trim();
    if (clean.length < 2) return;
    setQuery(clean);
    setLoading(true);
    setReportedQuery("");
    setError("");
    setFilter("all");
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(clean)}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível pesquisar.");
      setData(result as UniversitySearchResponse);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível pesquisar.");
    } finally {
      setLoading(false);
    }
  }, []);

  async function search(value = query) {
    await executeSearch(value);
  }

  useEffect(() => {
    if (initialQuery.trim().length < 2) return;
    const timeout = window.setTimeout(() => void executeSearch(initialQuery), 0);
    return () => window.clearTimeout(timeout);
  }, [executeSearch, initialQuery]);

  function submit(event: FormEvent) {
    event.preventDefault();
    void search();
  }

  async function reportUnanswered() {
    if (!data || reporting) return;
    setReporting(true);
    try {
      const response = await fetch("/api/search/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          question: data.query,
          interpretation: data.interpretation,
          resultCount: data.results.length,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível registrar o feedback.");
      setReportedQuery(data.query);
      toast.success("Pergunta registrada para melhorar a Busca Rural.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Não foi possível registrar o feedback.");
    } finally {
      setReporting(false);
    }
  }

  return <div>
    <section className="relative overflow-hidden rounded-[2.2rem] border border-primary/20 bg-gradient-to-br from-primary/[0.09] via-background to-emerald-500/[0.08] p-5 sm:p-8">
      <div className="absolute -right-24 -top-24 size-72 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative">
        <p className="flex items-center gap-2 text-sm font-medium text-primary"><Sparkles className="size-4" />Busca Rural</p>
        <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-[-0.04em] sm:text-5xl">O que você quer saber sobre a UFRRJ?</h1>
        <p className="mt-3 max-w-2xl leading-7 text-muted-foreground">Pesquise suas disciplinas, notas do Notes Campus, prazos, serviços e páginas oficiais da universidade.</p>
        <form onSubmit={submit} className="mt-6 flex rounded-2xl border bg-background p-1.5 shadow-lg shadow-black/5 focus-within:border-primary/50">
          <Search className="ml-3 mt-2.5 size-5 shrink-0 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-10 flex-1 border-0 bg-transparent text-base shadow-none focus-visible:ring-0"
            placeholder="Pergunte ou pesquise por disciplina, professor, setor…"
            aria-label="Pesquisar na UFRRJ"
          />
          <Button type="submit" className="h-10 rounded-xl px-4" disabled={loading || query.trim().length < 2}>
            {loading ? <LoaderCircle className="animate-spin" /> : <Search />}<span className="hidden sm:inline">Pesquisar</span>
          </Button>
        </form>
        <div className="scrollbar-none mt-3 flex gap-2 overflow-x-auto pb-1">
          {suggestions.map((suggestion) => <Button key={suggestion} variant="outline" size="sm" className="min-h-11 shrink-0 bg-background/70" onClick={() => void search(suggestion)}>{suggestion}</Button>)}
        </div>
      </div>
    </section>

    {error && <div className="mt-5 flex items-center gap-3 rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive"><WifiOff className="size-5" />{error}</div>}

    {data && <div className="mt-6">
      <Card className="rounded-3xl border-primary/20 bg-primary/[0.045]">
        <CardContent className="p-5 sm:p-6">
          <div className="flex gap-4"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground"><Sparkles className="size-5" /></span><div><div className="flex flex-wrap items-center gap-2"><p className="text-xs font-medium uppercase tracking-[0.12em] text-primary">Resposta encontrada</p><Badge variant="outline">Interpretei como: {data.interpretation}</Badge></div><p className="mt-2 text-base leading-7 sm:text-lg">{data.answer}</p>{data.answerSource && <p className="mt-2 text-xs text-muted-foreground">Fonte: {data.answerSource}</p>}</div></div>
        </CardContent>
      </Card>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-muted/30 px-4 py-3 text-sm">
        {(!data.answered && data.feedbackRecorded) || reportedQuery === data.query ? (
          <p className="flex items-center gap-2 text-muted-foreground">
            <CheckCircle2 className="size-4 text-primary" />
            Esta pergunta foi registrada para revisão e melhoria da busca.
          </p>
        ) : (
          <>
            <p className="text-muted-foreground">A resposta não resolveu sua dúvida?</p>
            <Button variant="outline" size="sm" onClick={() => void reportUnanswered()} disabled={reporting}>
              {reporting ? <LoaderCircle className="animate-spin" /> : <MessageSquareWarning />}
              Essa resposta não ajudou
            </Button>
          </>
        )}
        <p className="basis-full text-xs text-muted-foreground">
          Guardamos somente a pergunta e o diagnóstico da busca; notas e dados acadêmicos não são copiados para esse histórico.
        </p>
      </div>

      <div className="mt-5 flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <Tabs value={filter} onValueChange={(value) => setFilter(value as SearchFilter)}>
          <TabsList className="h-auto max-w-full justify-start overflow-x-auto rounded-xl">
            <TabsTrigger value="all">Todos ({data.results.length})</TabsTrigger>
            <TabsTrigger value="academic">Acadêmico ({data.groups.academic})</TabsTrigger>
            <TabsTrigger value="services">Serviços ({data.groups.services})</TabsTrigger>
            <TabsTrigger value="web">Sites oficiais ({data.groups.web})</TabsTrigger>
          </TabsList>
        </Tabs>
        <p className="text-xs text-muted-foreground">{data.searchedPublicWeb ? "Pesquisa pública limitada a páginas oficiais da UFRRJ." : "Consulta pessoal: a pergunta não foi enviada à pesquisa pública."}</p>
      </div>

      <div className="mt-4 grid gap-3">
        {filtered.map((result) => <SearchResultCard key={result.id} result={result} />)}
        {!filtered.length && <div className="rounded-3xl border border-dashed p-9 text-center"><Search className="mx-auto size-6 text-muted-foreground" /><p className="mt-3 font-medium">Nenhum resultado neste filtro</p><p className="mt-1 text-sm text-muted-foreground">Veja todos os resultados ou reformule a pergunta.</p></div>}
      </div>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">As respostas são montadas a partir das informações encontradas e não substituem editais, regulamentos ou confirmações da coordenação.</p>
    </div>}

    {!data && !loading && <section className="mt-7 grid gap-3 md:grid-cols-3">
      <SourceSummary icon={GraduationCap} title="Sua vida acadêmica" description="Disciplinas, professores, horários e calendário cadastrados." />
      <SourceSummary icon={Building2} title="Serviços da UFRRJ" description="RU, biblioteca, assistência, contatos, mapas e calendário acadêmico." />
      <SourceSummary icon={Search} title="Sites oficiais" description="Pesquisa complementar restrita aos portais e subdomínios oficiais ufrrj.br." />
    </section>}
  </div>;
}

function SearchResultCard({ result }: { result: UniversitySearchResult }) {
  const info = kindInfo[result.kind];
  const Icon = info.icon;
  const content = <Card className="rounded-3xl transition hover:border-primary/35">
    <CardContent className="flex gap-4 p-5">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-muted text-primary"><Icon className="size-5" /></span>
      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><Badge className={info.className}>{info.label}</Badge><span className="text-xs text-muted-foreground">{result.source}</span></div><h2 className="mt-2 font-semibold leading-6">{result.title}</h2><p className="mt-1 line-clamp-3 text-sm leading-6 text-muted-foreground">{result.summary}</p></div>
      <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" />
    </CardContent>
  </Card>;
  return result.external
    ? <a href={result.href} target="_blank" rel="noreferrer">{content}</a>
    : <Link href={result.href}>{content}</Link>;
}

function SourceSummary({ icon: Icon, title, description }: { icon: typeof Search; title: string; description: string }) {
  return <Card className="rounded-3xl"><CardContent className="p-5"><span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary"><Icon className="size-5" /></span><h2 className="mt-4 font-semibold">{title}</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p></CardContent></Card>;
}
