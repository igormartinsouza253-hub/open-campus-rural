"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, ArrowUpRight, BookOpen, Building2, BusFront, CalendarClock, Camera, Check,
  Clock3, Coffee, ExternalLink, HeartHandshake, Hospital, Library, Map, MapPin,
  Navigation, Phone, Plus, RefreshCw, Search, ShieldAlert, Soup, Trash2, Utensils,
} from "lucide-react";
import { toast } from "sonner";
import { useAcademic } from "@/components/academic-provider";
import { CAMPUS_CONFIG } from "@/lib/campus-config";
import { CampusMap, type CampusMapPlace } from "@/components/campus-map";
import {
  CAMPUS_OVERVIEW, CAMPUS_PLACES, campusDirectionsUrl, resolveCampusPlace,
  type CampusPlace, type CampusPlaceCategory,
} from "@/lib/campus-locations";
import type { CampusAlert, CampusAlertCategory, CampusData, RestaurantHours } from "@/lib/campus-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Loan = { id: string; title: string; dueDate: string };
const places = CAMPUS_PLACES;

const support = [
  { icon: Building2, title: "Coordenação de Sistemas de Informação", detail: "ICE · segunda a sexta, 08h–17h", email: CAMPUS_CONFIG.sources.coordinationEmail, phone: "(21) 3787-3981", href: CAMPUS_CONFIG.sources.coordinationUrl },
  { icon: HeartHandshake, title: "Assistência estudantil", detail: "Auxílios, permanência, alimentação, transporte e moradia", email: CAMPUS_CONFIG.sources.studentSupportEmail, href: CAMPUS_CONFIG.sources.studentSupportUrl },
  { icon: Hospital, title: "Divisão de Saúde", detail: "Atendimento de saúde no campus", email: CAMPUS_CONFIG.sources.healthEmail, phone: "(21) 2681-4644", href: CAMPUS_CONFIG.sources.healthUrl },
  { icon: HeartHandshake, title: "Apoio psicológico — SEPsi", detail: "Serviço-escola · segunda a sexta, 08h–17h", email: CAMPUS_CONFIG.sources.psychologyEmail, href: CAMPUS_CONFIG.sources.healthUrl },
  { icon: ShieldAlert, title: "Segurança e emergência — DGV", detail: "Atendimento emergencial no campus", phone: "(21) 2681-4646", href: CAMPUS_CONFIG.sources.securityUrl },
  { icon: Building2, title: "Residência estudantil", detail: "Setor de Residência Estudantil · 08h–17h", email: CAMPUS_CONFIG.sources.residenceEmail, phone: "(21) 2681-4687", href: CAMPUS_CONFIG.sources.residenceUrl },
];

const alertInfo: Record<CampusAlertCategory, { label: string; className: string }> = {
  water: { label: "Água", className: "bg-blue-500/12 text-blue-700 dark:text-blue-300" },
  energy: { label: "Energia", className: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  transport: { label: "Transporte", className: "bg-violet-500/12 text-violet-700 dark:text-violet-300" },
  restaurant: { label: "RU", className: "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300" },
  operations: { label: "Funcionamento", className: "bg-red-500/12 text-red-700 dark:text-red-300" },
};

const LOANS_KEY = "campus-rural-library-loans-v1";
const PERGAMUM_LOGIN = CAMPUS_CONFIG.sources.libraryLoginUrl;
function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(new Date(value));
}

function daysUntil(value: string) {
  const due = new Date(`${value}T23:59:59`);
  return Math.ceil((due.getTime() - Date.now()) / 86_400_000);
}

function restaurantMoment(hours: RestaurantHours[], now: Date | null) {
  if (!now) return { current: undefined, next: undefined };
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const minute = Number(values.hour) * 60 + Number(values.minute);
  const weekend = values.weekday === "Sat" || values.weekday === "Sun";
  const scheduled = hours.map((item) => {
    const range = weekend ? item.weekends : item.weekdays;
    const [start, end] = range.split(/[–-]/).map((value) => {
      const [hour, minutes] = value.trim().split(":").map(Number);
      return hour * 60 + minutes;
    });
    return { item, start, end };
  });
  return {
    current: scheduled.find(({ start, end }) => minute >= start && minute < end),
    next: scheduled.find(({ start }) => minute < start),
  };
}

export function CampusHub({ initialData }: { initialData: CampusData }) {
  const { snapshot } = useAcademic();
  const [data, setData] = useState<CampusData>(initialData);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CampusPlaceCategory | "Todos">("Todos");
  const [selectedPlace, setSelectedPlace] = useState<CampusPlace | null>(null);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loanTitle, setLoanTitle] = useState("");
  const [loanDueDate, setLoanDueDate] = useState("");
  const mapRef = useRef<HTMLDivElement>(null);

  async function load() {
    setLoading(true);
    try {
      const response = await fetch("/api/campus");
      if (!response.ok) throw new Error();
      setData(await response.json() as CampusData);
    } catch {
      toast.error("Não foi possível atualizar os serviços do campus.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(LOANS_KEY) || "[]") as Loan[];
        if (active && Array.isArray(saved)) setLoans(saved);
      } catch {
        localStorage.removeItem(LOANS_KEY);
      }
    });
    return () => { active = false; };
  }, []);

  function persist(next: Loan[]) {
    setLoans(next);
    localStorage.setItem(LOANS_KEY, JSON.stringify(next));
  }

  function addLoan(event: FormEvent) {
    event.preventDefault();
    if (!loanTitle.trim() || !loanDueDate) return;
    persist([...loans, { id: crypto.randomUUID(), title: loanTitle.trim(), dueDate: loanDueDate }]);
    setLoanTitle("");
    setLoanDueDate("");
    toast.success("Empréstimo adicionado ao controle.");
  }

  const classPlaces = useMemo(() => {
    const locations = [
      ...(snapshot?.courses.flatMap((course) => course.meetings?.map((meeting) => meeting.location) || []) || []),
      ...(snapshot?.enrollmentRequests.flatMap((course) => [
        course.location,
        ...course.meetings.map((meeting) => meeting.location),
      ]) || []),
    ].filter((location): location is string => Boolean(location));

    return new Set<string>(locations.flatMap((location) => {
      const place = resolveCampusPlace(location);
      return place ? [place.name] : [];
    }));
  }, [snapshot]);

  const filteredPlaces = useMemo(() => {
    const term = query.toLocaleLowerCase("pt-BR").trim();
    return places
      .filter((place) => (category === "Todos" || place.category === category)
        && `${place.name} ${place.description} ${place.aliases}`.toLocaleLowerCase("pt-BR").includes(term))
      .sort((a, b) => Number(classPlaces.has(b.name)) - Number(classPlaces.has(a.name)));
  }, [category, query, classPlaces]);
  const selectedMapPlace: CampusMapPlace = selectedPlace
    ? selectedPlace
    : CAMPUS_OVERVIEW;

  function focusPlace(place: CampusPlace) {
    setSelectedPlace(place);
    window.requestAnimationFrame(() => mapRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  return <Tabs defaultValue="agora" className="gap-6">
    <TabsList className="!grid !h-auto w-full grid-cols-2 gap-1 rounded-2xl p-1 sm:grid-cols-4">
      <TabsTrigger value="agora" className="!h-10 min-w-0 rounded-xl px-2 text-xs sm:text-sm"><Soup />Agora</TabsTrigger>
      <TabsTrigger value="mapa" className="!h-10 min-w-0 rounded-xl px-2 text-xs sm:text-sm"><Map />Mapa</TabsTrigger>
      <TabsTrigger value="biblioteca" className="!h-10 min-w-0 rounded-xl px-2 text-xs sm:text-sm"><Library />Biblioteca</TabsTrigger>
      <TabsTrigger value="apoio" className="!h-10 min-w-0 rounded-xl px-2 text-xs sm:text-sm"><HeartHandshake />Serviços e apoio</TabsTrigger>
    </TabsList>

    <TabsContent value="agora" className="grid gap-5">
      <section className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <RestaurantCard data={data} />
        <TransportCard data={data} />
      </section>
      <Alerts alerts={data?.alerts || []} updatedAt={data?.updatedAt} onRefresh={() => void load()} loading={loading} />
    </TabsContent>

    <TabsContent value="mapa" className="grid gap-5">
      <div ref={mapRef} className="scroll-mt-24 overflow-hidden rounded-3xl border bg-card shadow-sm">
        <CampusMap place={selectedMapPlace} places={places} />
        {classPlaces.size > 0 && <div className="flex flex-wrap items-center gap-2 border-t px-4 py-3"><span className="text-xs font-medium text-muted-foreground">Locais das suas aulas:</span>{places.filter((place) => classPlaces.has(place.name)).map((place) => <button type="button" onClick={() => focusPlace(place)} key={place.name}><Badge className="cursor-pointer bg-primary/12 text-primary">{place.name}</Badge></button>)}</div>}
      </div>
      <Card className="rounded-3xl">
        <CardHeader>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div><CardTitle className="text-xl">Encontre no campus</CardTitle><CardDescription>Pesquise por prédio, sala de referência, laboratório ou serviço.</CardDescription></div>
            {classPlaces.size > 0 && <Badge className="w-fit bg-primary/12 text-primary">{classPlaces.size} {classPlaces.size === 1 ? "local de aula" : "locais de aula"}</Badge>}
          </div>
        </CardHeader>
        <CardContent>
          <div className="relative"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => setQuery(event.target.value)} className="h-11 rounded-xl pl-10" placeholder="Ex.: ICE, biblioteca, RU ou postinho" /></div>
          <div className="mt-3 flex flex-wrap gap-2">{(["Todos", "Acadêmico", "Serviços", "Saúde", "Convivência"] as const).map((item) => <Button key={item} size="sm" variant={category === item ? "default" : "outline"} onClick={() => setCategory(item)}>{item}</Button>)}</div>
        </CardContent>
      </Card>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filteredPlaces.map((place) => {
          const hasClass = classPlaces.has(place.name);
          return <Card key={place.name} className={`rounded-3xl transition ${hasClass ? "border-primary/60 bg-primary/[0.07] ring-1 ring-primary/20" : ""}`}>
          <CardContent className="flex h-full flex-col p-5">
            <div className="flex items-start justify-between gap-3"><span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${hasClass ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"}`}><MapPin className="size-5" /></span><div className="flex flex-col items-end gap-1.5">{hasClass && <Badge>Você tem aula aqui</Badge>}<Badge variant="secondary">{place.category}</Badge></div></div>
            <h2 className="mt-4 font-semibold">{place.name}</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">{place.description}</p><p className="mt-3 text-xs leading-5 text-muted-foreground"><MapPin className="mr-1 inline size-3.5" />{place.address}</p><p className="flex-1 font-mono text-[10px] text-muted-foreground">{place.latitude.toFixed(6)}, {place.longitude.toFixed(6)}</p>
            <div className="mt-3 flex flex-wrap gap-2"><Button type="button" size="sm" variant="outline" onClick={() => focusPlace(place)}><Map />Ver no mapa</Button><Button asChild size="sm" variant="ghost" className="text-primary"><a href={campusDirectionsUrl(place)} target="_blank" rel="noreferrer"><Navigation />Traçar rota <ArrowUpRight /></a></Button></div>
          </CardContent>
        </Card>;
        })}
      </div>
      {!filteredPlaces.length && <Empty title="Nenhum local encontrado" description="Tente outro nome ou selecione todas as categorias." icon={MapPin} />}
    </TabsContent>

    <TabsContent value="biblioteca" className="grid gap-5 xl:grid-cols-[1.1fr_.9fr]">
      <Card className="rounded-3xl">
        <CardHeader><CardTitle className="flex items-center gap-2 text-xl"><BookOpen className="text-primary" />Meus empréstimos</CardTitle><CardDescription>Controle auxiliar salvo neste aparelho. O registro oficial continua sendo o Pergamum.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={addLoan} className="grid gap-3 rounded-2xl bg-muted/50 p-4 sm:grid-cols-[1fr_170px_auto] sm:items-end">
            <div className="grid gap-1.5"><Label htmlFor="loan-title">Livro ou material</Label><Input id="loan-title" value={loanTitle} onChange={(event) => setLoanTitle(event.target.value)} placeholder="Título do empréstimo" /></div>
            <div className="grid gap-1.5"><Label htmlFor="loan-date">Vencimento</Label><Input id="loan-date" type="date" value={loanDueDate} onChange={(event) => setLoanDueDate(event.target.value)} /></div>
            <Button type="submit" className="h-8"><Plus />Adicionar</Button>
          </form>
          <div className="mt-4 grid gap-2">
            {[...loans].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map((loan) => {
              const days = daysUntil(loan.dueDate);
              return <div key={loan.id} className="flex items-center gap-3 rounded-2xl border p-3.5">
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${days < 0 ? "bg-destructive/10 text-destructive" : days <= 2 ? "bg-amber-500/15 text-amber-700" : "bg-primary/10 text-primary"}`}><CalendarClock className="size-5" /></span>
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{loan.title}</p><p className={`text-xs ${days < 0 ? "text-destructive" : "text-muted-foreground"}`}>{days < 0 ? `Vencido há ${Math.abs(days)} dia(s)` : days === 0 ? "Vence hoje" : `Vence em ${days} dia(s)`} · {formatDate(`${loan.dueDate}T12:00:00`)}</p></div>
                <Button size="icon" variant="ghost" aria-label={`Remover ${loan.title}`} onClick={() => persist(loans.filter((item) => item.id !== loan.id))}><Trash2 /></Button>
              </div>;
            })}
            {!loans.length && <Empty title="Nenhum empréstimo acompanhado" description="Adicione os materiais emprestados para visualizar os próximos vencimentos." icon={BookOpen} compact />}
          </div>
        </CardContent>
      </Card>
      <Card className="rounded-3xl bg-primary/[0.045]">
        <CardHeader><CardTitle className="text-xl">Serviços da Biblioteca</CardTitle><CardDescription>Renove, reserve e consulte o acervo nos sistemas oficiais.</CardDescription></CardHeader>
        <CardContent className="grid gap-3">
          <InfoLine icon={RefreshCw} title="Renovação on-line" description="Permitida até três vezes, se o item não estiver reservado ou atrasado." />
          <InfoLine icon={Clock3} title="Reserva" description="Quando liberado, o item fica disponível por 48 horas." />
          <InfoLine icon={Phone} title="Atendimento" description={`${CAMPUS_CONFIG.sources.libraryEmail} · (21) 2681-4631 / 2681-4633`} />
          <div className="mt-2 flex flex-wrap gap-2"><Button asChild><a href={PERGAMUM_LOGIN} target="_blank" rel="noreferrer">Entrar no Pergamum <ExternalLink /></a></Button><Button asChild variant="outline"><a href={CAMPUS_CONFIG.sources.libraryGuidelinesUrl} target="_blank" rel="noreferrer">Orientações oficiais</a></Button></div>
        </CardContent>
      </Card>
    </TabsContent>

    <TabsContent value="apoio" className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {support.map(({ icon: Icon, title, detail, email, phone, href }) => <Card key={title} className="rounded-3xl">
        <CardContent className="flex h-full flex-col p-5">
          <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary"><Icon className="size-5" /></span>
          <h2 className="mt-4 font-semibold">{title}</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">{detail}</p>
          <div className="mt-4 grid gap-1 text-sm">{email && <a className="truncate text-primary hover:underline" href={`mailto:${email}`}>{email}</a>}{phone && <a className="text-primary hover:underline" href={`tel:${phone.replace(/\D/g, "")}`}>{phone}</a>}</div>
          <Button asChild variant="ghost" className="mt-auto justify-start px-0 pt-5 text-primary"><a href={href} target="_blank" rel="noreferrer">Informações oficiais <ArrowUpRight /></a></Button>
        </CardContent>
      </Card>)}
    </TabsContent>
  </Tabs>;
}

function RestaurantCard({ data }: { data?: CampusData }) {
  const publication = data?.restaurant.latestPublication;
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const initialTimer = window.setTimeout(() => setNow(new Date()), 0);
    const minuteTimer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(minuteTimer);
    };
  }, []);
  const moment = restaurantMoment(data?.restaurant.hours || [], now);

  return <Card className="rounded-3xl">
    <CardHeader>
      <div className="flex items-start justify-between gap-3"><div><CardTitle className="flex items-center gap-2 text-xl"><Utensils className="text-primary" />Restaurante Universitário</CardTitle><CardDescription>{moment.current ? `${moment.current.item.meal} sendo servido agora` : moment.next ? `Próxima refeição: ${moment.next.item.meal}` : "Cardápio, horários e valores do restaurante do campus"}</CardDescription></div><Badge className="bg-emerald-500/12 text-emerald-800 dark:text-emerald-300">RU</Badge></div>
    </CardHeader>
    <CardContent>
      <div className="grid gap-2 sm:grid-cols-3">{data?.restaurant.hours.map((item) => {
        const current = moment.current?.item.meal === item.meal;
        const next = !moment.current && moment.next?.item.meal === item.meal;
        return <div key={item.meal} className={`rounded-2xl border p-3.5 transition ${current ? "border-primary bg-primary/[0.10] ring-1 ring-primary/25" : "border-transparent bg-muted/55"}`}>
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{item.meal}</p>{current && <Badge>Servindo agora</Badge>}{next && <Badge variant="secondary">Próxima</Badge>}</div>
          <p className="mt-2 text-xs text-muted-foreground">Seg–sex · {item.weekdays}</p><p className="text-xs text-muted-foreground">Fim de semana · {item.weekends}</p><p className="mt-2 text-sm font-semibold text-primary">{item.price}</p>
        </div>;
      })}</div>
      <div className="mt-4 rounded-2xl border border-dashed p-4">
        <div className="flex items-center gap-2"><Camera className="size-4 text-primary" /><p className="font-medium">{publication ? "Última publicação sobre o cardápio" : "Cardápio semanal no Instagram"}</p></div>
        {publication && <><p className="mt-2 text-sm font-medium">{publication.title}</p><p className="mt-1 line-clamp-3 text-sm leading-6 text-muted-foreground">{publication.summary}</p>{publication.lunch && <p className="mt-2 text-sm"><Utensils className="mr-1 inline size-4 text-primary" />Almoço: {publication.lunch}</p>}{publication.dinner && <p className="mt-2 text-sm"><Soup className="mr-1 inline size-4 text-primary" />Jantar: {publication.dinner}</p>}{publication.vegetarian && <p className="mt-2 text-sm"><Check className="mr-1 inline size-4 text-emerald-600" />Opção vegetariana/vegana: {publication.vegetarian}</p>}<div className="mt-3 flex items-center justify-between gap-3"><span className="text-xs text-muted-foreground">Publicado em {formatDate(publication.publishedAt)}</span><Button asChild size="sm" variant="outline"><a href={publication.url} target="_blank" rel="noreferrer">Ver publicação <ExternalLink /></a></Button></div></>}
        {!publication && <p className="mt-2 text-sm leading-6 text-muted-foreground">O restaurante publica o cardápio em seu perfil institucional. Abra o perfil para consultar a publicação ou o story mais recente.</p>}
        <Button asChild className="mt-3 w-full sm:w-auto"><a href={data?.restaurant.instagramProfile || CAMPUS_CONFIG.sources.restaurantInstagramUrl} target="_blank" rel="noreferrer"><Camera />Ver cardápio no perfil institucional <ExternalLink /></a></Button>
      </div>
      {data?.restaurant.officialPage && <Button asChild variant="ghost" className="mt-2 px-0 text-primary"><a href={data.restaurant.officialPage} target="_blank" rel="noreferrer"><Coffee />Horários, valores e regras oficiais <ArrowUpRight /></a></Button>}
    </CardContent>
  </Card>;
}

function TransportCard({ data }: { data?: CampusData }) {
  return <Card className="rounded-3xl bg-primary/[0.045]">
    <CardHeader><CardTitle className="flex items-center gap-2 text-xl"><BusFront className="text-primary" />Fantasminha</CardTitle><CardDescription>Transporte interno do campus</CardDescription></CardHeader>
    <CardContent>
      <div className="rounded-2xl bg-background/80 p-4"><p className="text-sm leading-6 text-muted-foreground">{data?.transport.description || "Carregando informações oficiais…"}</p></div>
      <div className="mt-4 flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"><Navigation className="size-4" /></span><div><p className="font-medium">Horários e itinerário</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Fonte oficial da Prefeitura Universitária, atualizada em {data?.transport.updatedAt ? formatDate(data.transport.updatedAt) : "dezembro de 2025"}. Confira o quadro antes de sair.</p></div></div>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        {data?.transport.scheduleUrl && <Button asChild className="flex-1"><a href={data.transport.scheduleUrl} target="_blank" rel="noreferrer">Ver quadro de horários <ExternalLink /></a></Button>}
        {data?.transport.officialPage && <Button asChild variant="outline" className="flex-1"><a href={data.transport.officialPage} target="_blank" rel="noreferrer">Página oficial <ArrowUpRight /></a></Button>}
      </div>
    </CardContent>
  </Card>;
}

function Alerts({ alerts, updatedAt, onRefresh, loading }: { alerts: CampusAlert[]; updatedAt?: string; onRefresh: () => void; loading: boolean }) {
  return <section>
    <div className="mb-3 flex items-end justify-between gap-3"><div><h2 className="text-xl font-semibold">Alertas do campus</h2><p className="mt-1 text-sm text-muted-foreground">Água, energia, transporte e alterações de funcionamento.</p></div><Button size="sm" variant="outline" onClick={onRefresh} disabled={loading}><RefreshCw className={loading ? "animate-spin" : ""} />Atualizar</Button></div>
    <div className="grid gap-3 md:grid-cols-2">
      {alerts.map((alert) => {
        const info = alertInfo[alert.category];
        return <a key={alert.id} href={alert.url} target="_blank" rel="noreferrer" className="group rounded-3xl border bg-card p-5 transition hover:border-primary/35">
          <div className="flex items-center justify-between gap-3"><Badge className={info.className}>{info.label}</Badge><span className="text-xs text-muted-foreground">{formatDate(alert.publishedAt)}</span></div>
          <h3 className="mt-3 font-semibold leading-6 group-hover:text-primary">{alert.title}</h3><p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">{alert.summary}</p>
        </a>;
      })}
    </div>
    {!alerts.length && <Empty title="Nenhum alerta localizado" description="Não encontramos um comunicado recente nas publicações consultadas da instituição. Isso não substitui os canais oficiais em situações emergenciais." icon={AlertTriangle} />}
    {updatedAt && <p className="mt-3 text-xs text-muted-foreground">Consulta ao portal oficial realizada em {new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(updatedAt))}.</p>}
  </section>;
}

function InfoLine({ icon: Icon, title, description }: { icon: typeof Clock3; title: string; description: string }) {
  return <div className="flex gap-3 rounded-2xl bg-background/80 p-3.5"><Icon className="mt-0.5 size-4 shrink-0 text-primary" /><div><p className="font-medium">{title}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p></div></div>;
}

function Empty({ title, description, icon: Icon, compact = false }: { title: string; description: string; icon: typeof MapPin; compact?: boolean }) {
  return <div className={`rounded-3xl border border-dashed text-center ${compact ? "p-6" : "p-9"}`}><Icon className="mx-auto size-6 text-muted-foreground" /><p className="mt-2 font-medium">{title}</p><p className="mx-auto mt-1 max-w-xl text-sm leading-6 text-muted-foreground">{description}</p></div>;
}
