import "server-only";
import { CAMPUS_CONFIG } from "@/lib/campus-config";

import * as cheerio from "cheerio";
import type { AcademicSnapshot, ScheduleMeeting } from "@/lib/academic-types";
import type { UniversitySearchKind, UniversitySearchResponse, UniversitySearchResult } from "@/lib/university-search-types";

type SearchIntent = "professor" | "schedule" | "calendar" | "notice" | "note" | "location" | "service" | "curriculum" | "general";
type QueryPlan = {
  normalized: string;
  intent: SearchIntent;
  entityTokens: string[];
  courseCode?: string;
  personal: boolean;
  publicTerms: string;
  interpretation: string;
};
type SearchCandidate = Omit<UniversitySearchResult, "score"> & { searchable?: string };
type NotesWorkspace = { notebooks?: unknown[] };
type SearchOptions = { quick?: boolean; notesWorkspace?: NotesWorkspace | null };
type WordpressPost = { id: number; link: string; title: { rendered: string }; excerpt: { rendered: string } };

const OFFICIAL_HOST = new RegExp("(^|\\.)" + CAMPUS_CONFIG.sources.institutionDomain.replaceAll(".", "\\.") + "$", "i");
const STOP_WORDS = new Set([
  "a", "ao", "aos", "as", "da", "das", "de", "do", "dos", "e", "em", "eu", "me", "o", "os", "para", "por",
  "que", "qual", "quais", "quem", "como", "onde", "quando", "meu", "meus", "minha", "minhas", "um", "uma",
  "tem", "tenho", "esta", "estao", "seria", "sobre", "universidade", "faculdade", "foi", "sao",
]);
const INTENT_WORDS = new Set([
  "professor", "professora", "docente", "ministra", "leciona", "horario", "hora", "dia", "local", "sala",
  "nota", "media", "frequencia", "turma", "turmas", "oferta", "ofertada", "ofertadas", "puxar", "matricula",
  "prerequisito", "requisito", "depende", "integralizacao", "progresso", "ch", "carga", "horaria", "calendario",
  "evento", "prazo", "feriado", "recesso", "aviso", "noticia", "comunicado", "fica", "endereco", "contato", "posso",
  "servico", "curriculo", "estrutura", "materia", "disciplina", "curso", "proximo", "periodo", "comeca", "termina",
]);

const intentKinds: Record<SearchIntent, UniversitySearchKind[]> = {
  professor: ["professor", "course", "service", "web"],
  schedule: ["course", "event", "service"],
  calendar: ["event", "notice", "service", "web"],
  notice: ["notice", "web"],
  note: ["note", "service"],
  location: ["service", "course", "web"],
  service: ["service", "web"],
  curriculum: ["curriculum", "course"],
  general: ["course", "professor", "curriculum", "event", "notice", "note", "service", "web"],
};

const intentLabels: Record<SearchIntent, string> = {
  professor: "professor ou docente",
  schedule: "horário de disciplina ou turma",
  calendar: "data, prazo ou calendário acadêmico",
  notice: "aviso ou notícia",
  note: "caderno ou anotação",
  location: "localização",
  service: "serviço da universidade",
  curriculum: "disciplina ou estrutura curricular",
  general: `pesquisa geral em ${CAMPUS_CONFIG.institutionName}`,
};

const directory: SearchCandidate[] = [
  { id: "page-home", kind: "service", title: "Início", summary: "Visão geral da sua rotina acadêmica.", source: "Campus Rural", href: "/app", searchable: "inicio painel resumo hoje rotina atalhos" },
  { id: "page-academic", kind: "service", title: "Acadêmico", summary: "Período, turmas, grade e formação.", source: "Campus Rural", href: "/app/academico", searchable: "academico visão geral disciplinas formação curso periodo" },
  { id: "page-grade", kind: "service", title: "Grade de horários", summary: "Aulas, horários e locais da semana.", source: "Campus Rural", href: "/app/academico/grade", searchable: "grade horário horarios aula semana sala local calendário semanal" },
  { id: "page-classes", kind: "service", title: "Minhas turmas", summary: "Materiais, atividades, notas e avisos das disciplinas.", source: "Campus Rural", href: "/app/academico/turmas", searchable: "turmas disciplinas matérias materiais atividades professor notas" },
  { id: "page-progress", kind: "service", title: "Meu curso", summary: "Currículo, integralização, histórico e horas complementares.", source: "Campus Rural", href: "/app/academico/progresso", searchable: "meu curso progresso currículo integralização histórico horas complementares formação" },
  { id: "page-notices", kind: "service", title: "Avisos e notícias", summary: "Comunicados da coordenação e do portal institucional.", source: "Campus Rural", href: "/app/avisos", searchable: "avisos notícias comunicados coordenação portal institucional" },
  { id: "page-notes", kind: "service", title: "Notes Campus", summary: "Cadernos, módulos, anotações e materiais de estudo.", source: "Campus Rural", href: "/app/notas", searchable: "notes notas cadernos anotações módulos estudo materiais resumo" },
  { id: "page-search", kind: "service", title: "Busca Rural", summary: "Pesquisa completa em conteúdos da universidade.", source: "Campus Rural", href: "/app/busca", searchable: "busca pesquisa procurar encontrar universidade" },
  { id: "service-ru", kind: "service", title: "Restaurante Universitário", summary: "Horários, valores, cardápio e regras do RU.", source: "Campus Rural", href: "/app/campus", searchable: "ru bandejão restaurante alimentação cardápio vegetariano café almoço jantar horário preço" },
  { id: "service-library", kind: "service", title: "Biblioteca Central", summary: "Empréstimos, renovação, reservas, acervo e contatos.", source: "Campus Rural", href: "/app/campus", searchable: "biblioteca livros pergamum empréstimo renovação reserva acervo localização onde fica" },
  { id: "service-map", kind: "service", title: "Mapa do campus", summary: "Prédios, salas de referência, institutos, laboratórios e setores.", source: "Campus Rural", href: "/app/campus", searchable: "mapa onde fica prédio sala laboratório instituto ice p1 pat pitágoras endereço localização" },
  { id: "service-support", kind: "service", title: "Assistência estudantil e saúde", summary: "Auxílios, permanência, moradia, saúde e apoio psicológico.", source: "Campus Rural", href: "/app/campus", searchable: "auxílio bolsa assistência proaes saúde médico psicólogo postinho sepsi alojamento moradia" },
  { id: "service-calendar", kind: "service", title: "Calendário acadêmico", summary: "Eventos, prazos, feriados e atividades acadêmicas.", source: "Campus Rural", href: "/app/calendario", searchable: "agenda calendário prazo feriado recesso período letivo evento começa termina" },
  { id: "service-coordination", kind: "service", title: "Coordenação de curso e atendimento", summary: "Guia de contatos das coordenações de graduação e institutos.", source: "Campus Rural", href: "/app/campus", searchable: "coordenação coordenador curso instituto contato email telefone atendimento secretaria" },
  { id: "service-portal", kind: "service", title: `Portal institucional de ${CAMPUS_CONFIG.institutionName}`, summary: "Editais, calendários oficiais, notícias e serviços públicos da universidade.", source: CAMPUS_CONFIG.institutionName, href: CAMPUS_CONFIG.sources.portalBaseUrl, external: true, searchable: "portal institucional edital curso docente extensão pesquisa pós graduação" },
];

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function tokens(value: string) {
  return normalize(value).split(" ").filter(Boolean);
}

function interpret(query: string): QueryPlan {
  const normalized = normalize(query);
  const mentionsService = /\b(ru|restaurante|biblioteca|auxilio|assistencia|saude|psicolog|fantasminha|onibus|coordenacao|secretaria)\b/.test(normalized);
  let intent: SearchIntent = "general";
  if (/\b(notes campus|caderno|cadernos|anotacao|anotacoes)\b/.test(normalized)) intent = "note";
  else if (/\b(professor|professora|docente|quem (?:da|dá|ministra|leciona))\b/.test(normalized)) intent = "professor";
  else if (/\b(onde fica|localizacao|endereco|qual sala|em qual sala|qual local)\b/.test(normalized)) intent = "location";
  else if (mentionsService) intent = "service";
  else if (/\b(horario|que horas|qual dia|grade de horario)\b/.test(normalized)) intent = "schedule";
  else if (/\b(calendario|quando comeca|quando termina|prazo|feriado|recesso|periodo letivo)\b/.test(normalized)) intent = "calendar";
  else if (/\b(aviso|noticia|comunicado)\b/.test(normalized)) intent = "notice";
  else if (/\b(curriculo|estrutura curricular|materia|disciplina)\b/.test(normalized)) intent = "curriculum";

  const courseCode = normalized.match(/\b[a-z]{2,5}\s?\d{2,5}\b/i)?.[0].replace(/\s/g, "").toUpperCase();
  const entityTokens = tokens(normalized).filter((token) => !STOP_WORDS.has(token) && !INTENT_WORDS.has(token) && (token.length > 1 || /^[ivx]$/.test(token)));
  const personal = /\b(meu|meus|minha|minhas|eu|cursei|conclui)\b/.test(normalized);
  const publicTerms = [...new Set([courseCode, ...entityTokens, intentLabels[intent].split(" ")[0]])].filter(Boolean).join(" ");
  const entity = courseCode || entityTokens.join(" ");
  return {
    normalized,
    intent,
    entityTokens,
    courseCode,
    personal,
    publicTerms,
    interpretation: `${intentLabels[intent]}${entity ? ` · ${entity}` : ""}`,
  };
}

function meetingsLabel(meetings?: ScheduleMeeting[]) {
  if (!meetings?.length) return "horário não informado";
  return meetings.map((meeting) => `${meeting.dayLabel}, ${meeting.start}–${meeting.end}${meeting.location ? ` em ${meeting.location}` : ""}`).join("; ");
}

function snapshotCandidates(snapshot?: AcademicSnapshot): SearchCandidate[] {
  if (!snapshot) return [];
  const candidates: SearchCandidate[] = [];
  snapshot.courses.forEach((course) => candidates.push({
    id: `course-${course.code}-${course.period}-${course.classCode || ""}`, kind: "course", title: `${course.code} · ${course.name}`,
    summary: `${course.period || "Período não informado"} · ${course.statusLabel || course.status}${course.professor ? ` · ${course.professor}` : ""}${course.grade === undefined ? "" : ` · média ${course.grade.toLocaleString("pt-BR")}`} · ${meetingsLabel(course.meetings)}`,
    source: "Suas disciplinas", href: "/app/academico/turmas", searchable: `${course.code} ${course.name} ${course.professor || ""} ${course.status} ${course.schedule} ${course.classCode || ""} nota média frequência horário grade cursada`,
  }));
  const professorCourses = new Map<string, Set<string>>();
  snapshot.courses.forEach((item) => {
    if (!item.professor) return;
    const courses = professorCourses.get(item.professor) || new Set<string>();
    courses.add(`${item.code} · ${item.name}`);
    professorCourses.set(item.professor, courses);
  });
  professorCourses.forEach((courses, professor) => candidates.push({
    id: `professor-${normalize(professor)}`, kind: "professor", title: professor,
    summary: `Docente cadastrado em ${[...courses].slice(0, 4).join(", ")}.`, source: "Suas disciplinas", href: "/app/academico/turmas",
    searchable: `${professor} ${[...courses].join(" ")}`,
  }));
  snapshot.curriculum.forEach((component) => {
    const state = component.completed ? "concluída" : component.prerequisites?.length ? `pré-requisitos: ${component.prerequisites.join(", ")}` : "sem pré-requisito identificado";
    candidates.push({ id: `curriculum-${component.code}`, kind: "curriculum", title: `${component.code} · ${component.name}`, summary: `${component.period}º período · ${component.hours}h · ${component.type} · ${state}.`, source: "Estrutura curricular", href: "/app/academico/progresso", searchable: `${component.code} ${component.name} ${component.type} ${component.prerequisites?.join(" ") || ""} ${state}` });
  });
  snapshot.calendarEvents.forEach((event, index) => candidates.push({ id: `event-${index}-${normalize(event.title)}`, kind: "event", title: event.title, summary: `${event.startDate}${event.endDate !== event.startDate ? ` a ${event.endDate}` : ""} · ${event.description}`, source: event.source, href: "/app/calendario", searchable: `${event.title} ${event.description} ${event.category}` }));
  snapshot.notices.forEach((notice) => candidates.push({ id: `notice-${notice.id}`, kind: "notice", title: notice.title, summary: notice.summary, source: notice.sourceLabel, href: notice.link || "/app/avisos", external: Boolean(notice.link), searchable: `${notice.title} ${notice.summary} ${notice.author || ""} ${notice.courseCode || ""} ${notice.courseName || ""}` }));
  return candidates;
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function notesCandidates(workspace?: NotesWorkspace | null): SearchCandidate[] {
  if (!Array.isArray(workspace?.notebooks)) return [];
  const candidates: SearchCandidate[] = [];
  workspace.notebooks.forEach((notebookValue) => {
    if (!notebookValue || typeof notebookValue !== "object") return;
    const notebook = notebookValue as Record<string, unknown>;
    const notebookId = stringValue(notebook.id);
    const notebookName = stringValue(notebook.name) || "Caderno sem nome";
    const code = stringValue(notebook.code);
    const professor = stringValue(notebook.professor);
    candidates.push({
      id: `notebook-${notebookId || normalize(notebookName)}`,
      kind: "note",
      title: notebookName,
      summary: [code, professor, "Caderno do Notes Campus"].filter(Boolean).join(" · "),
      source: "Notes Campus",
      href: "/app/notas",
      searchable: `${notebookName} ${code} ${professor} caderno módulos notas anotações`,
    });
    const modules = Array.isArray(notebook.modules) ? notebook.modules : [];
    modules.forEach((moduleValue) => {
      if (!moduleValue || typeof moduleValue !== "object") return;
      const moduleRecord = moduleValue as Record<string, unknown>;
      const moduleName = stringValue(moduleRecord.name);
      const notes = Array.isArray(moduleRecord.notes) ? moduleRecord.notes : [];
      notes.forEach((noteValue) => {
        if (!noteValue || typeof noteValue !== "object") return;
        const note = noteValue as Record<string, unknown>;
        const title = stringValue(note.title) || "Nota sem título";
        const plainText = stripHtml(stringValue(note.html)).slice(0, 4_000);
        candidates.push({
          id: `note-${stringValue(note.id) || normalize(`${notebookName}-${moduleName}-${title}`)}`,
          kind: "note",
          title,
          summary: `${notebookName}${moduleName ? ` · ${moduleName}` : ""}${plainText ? ` · ${plainText.slice(0, 180)}` : ""}`,
          source: "Notes Campus",
          href: "/app/notas",
          searchable: `${title} ${notebookName} ${code} ${professor} ${moduleName} ${plainText}`,
        });
      });
    });
  });
  return candidates;
}

function candidateScore(candidate: SearchCandidate, plan: QueryPlan) {
  if (!intentKinds[plan.intent].includes(candidate.kind)) return 0;
  const haystack = normalize(`${candidate.title} ${candidate.summary} ${candidate.searchable || ""}`);
  const title = normalize(candidate.title);
  const matched = plan.entityTokens.filter((token) => haystack.split(" ").some((word) => word === token || (token.length >= 4 && word.startsWith(token))));
  const codeMatch = plan.courseCode ? haystack.replace(/\s/g, "").includes(plan.courseCode.toLowerCase()) : false;
  if ((plan.entityTokens.length || plan.courseCode) && !matched.length && !codeMatch) return 0;
  const coverage = plan.entityTokens.length ? matched.length / plan.entityTokens.length : 1;
  if (plan.entityTokens.length > 1 && coverage < 0.6 && !codeMatch) return 0;
  if (candidate.kind === "web" && coverage < 0.6 && !codeMatch) return 0;
  const preferredKind = intentKinds[plan.intent][0] === candidate.kind;
  let value = preferredKind ? 50 : 25;
  value += Math.round(coverage * 35);
  if (codeMatch) value += 60;
  const phrase = plan.entityTokens.join(" ");
  if (phrase && title.includes(phrase)) value += 35;
  else if (phrase && haystack.includes(phrase)) value += 18;
  if (candidate.kind === "service" && plan.normalized.length >= 3 && haystack.includes(plan.normalized)) value += 50;
  if (candidate.kind === "service" && plan.normalized.length >= 3 && title.includes(plan.normalized)) value += 35;
  return value;
}

function ranked(candidates: SearchCandidate[], plan: QueryPlan, limit: number) {
  const scored = candidates.map((candidate) => ({ ...candidate, score: candidateScore(candidate, plan) })).filter((candidate) => candidate.score > 0).sort((a, b) => b.score - a.score);
  const cutoff = scored[0] ? Math.max(25, scored[0].score * 0.42) : Infinity;
  return scored.filter((candidate) => candidate.score >= cutoff).slice(0, limit).map((candidate) => ({
    id: candidate.id, kind: candidate.kind, title: candidate.title, summary: candidate.summary,
    source: candidate.source, href: candidate.href, external: candidate.external, score: candidate.score,
  }));
}

function stripHtml(value: string) {
  return cheerio.load(`<div>${value}</div>`)("div").text().replace(/\s+/g, " ").trim();
}

async function portalSearch(query: string): Promise<SearchCandidate[]> {
  const params = new URLSearchParams({ search: query, per_page: "12", _fields: "id,link,title,excerpt" });
  const response = await fetch(`${CAMPUS_CONFIG.sources.portalPostsUrl}?${params}`, { next: { revalidate: 60 * 15 }, signal: AbortSignal.timeout(12_000) });
  if (!response.ok) return [];
  const posts = await response.json() as WordpressPost[];
  return posts.map((post) => ({ id: `portal-${post.id}`, kind: "web", title: stripHtml(post.title.rendered), summary: stripHtml(post.excerpt.rendered).replace(/…\s*leia mais.*$/i, "") || "Publicação oficial da instituição.", source: CAMPUS_CONFIG.institutionName, href: post.link, external: true, searchable: `${stripHtml(post.title.rendered)} ${stripHtml(post.excerpt.rendered)}` }));
}

async function officialWebSearch(query: string): Promise<SearchCandidate[]> {
  const params = new URLSearchParams({ format: "rss", q: `site:${CAMPUS_CONFIG.sources.institutionDomain} ${query}` });
  const response = await fetch(`https://www.bing.com/search?${params}`, { headers: { "user-agent": "Mozilla/5.0 (compatible; CampusRural/2.0)" }, next: { revalidate: 60 * 15 }, signal: AbortSignal.timeout(12_000) });
  if (!response.ok) return [];
  const $ = cheerio.load(await response.text(), { xml: true });
  const results: SearchCandidate[] = [];
  $("item").each((index, item) => {
    const href = $(item).find("link").text().trim();
    try { if (!OFFICIAL_HOST.test(new URL(href).hostname)) return; } catch { return; }
    const title = $(item).find("title").text().trim();
    const summary = stripHtml($(item).find("description").text()) || "Página oficial da instituição.";
    results.push({ id: `web-${index}-${Buffer.from(href).toString("base64url").slice(0, 20)}`, kind: "web", title, summary, source: new URL(href).hostname, href, external: true, searchable: `${title} ${summary}` });
  });
  return results;
}

function matchesEntity(plan: QueryPlan, code: string, name: string, extra = "") {
  if (plan.courseCode && normalize(code).replace(/\s/g, "") === plan.courseCode.toLowerCase()) return true;
  if (!plan.entityTokens.length && !plan.courseCode) return true;
  const haystack = normalize(`${code} ${name} ${extra}`);
  return plan.entityTokens.every((token) => haystack.split(" ").some((word) => word === token || (token.length >= 4 && word.startsWith(token))));
}

function parseAcademicDate(value: string) {
  const match = value.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return match ? new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1])).getTime() : Number.MAX_SAFE_INTEGER;
}

function intentAnswer(plan: QueryPlan, snapshot: AcademicSnapshot | undefined, results: UniversitySearchResult[]) {
  if (snapshot && plan.intent === "professor") {
    const items = snapshot.courses.filter((item) => matchesEntity(plan, item.code, item.name, item.professor));
    const professors = [...new Set(items.map((item) => item.professor).filter((value): value is string => Boolean(value)))];
    if (professors.length) return { answer: professors.length === 1 ? `${professors[0]} aparece como docente de ${items[0].code} · ${items[0].name}.` : `Encontrei ${professors.length} docentes relacionados: ${professors.join(", ")}.`, source: "Suas disciplinas" };
  }
  if (snapshot && plan.intent === "schedule") {
    const items = snapshot.courses.filter((item) => matchesEntity(plan, item.code, item.name, item.professor) && item.meetings?.length);
    if (items.length) return { answer: items.slice(0, 4).map((item) => `${item.code} · ${item.name}: ${meetingsLabel(item.meetings)}`).join(" | "), source: "Suas disciplinas" };
  }
  if (snapshot && plan.intent === "calendar") {
    const now = Date.now() - 86_400_000;
    const events = snapshot.calendarEvents.filter((event) => matchesEntity(plan, "", event.title, event.description) && parseAcademicDate(event.endDate) >= now).sort((a, b) => parseAcademicDate(a.startDate) - parseAcademicDate(b.startDate));
    if (events.length) return { answer: events.slice(0, 4).map((event) => `${event.title}: ${event.startDate}${event.endDate !== event.startDate ? ` a ${event.endDate}` : ""}`).join(" | "), source: events[0].source };
  }
  const first = results[0];
  if (first) return { answer: `${first.title}: ${first.summary}`, source: first.source };
  const subject = plan.entityTokens.length || plan.courseCode ? ` para “${plan.courseCode || plan.entityTokens.join(" ")}”` : "";
  return { answer: `Não encontrei informação compatível com ${intentLabels[plan.intent]}${subject}. Tente informar outro termo, serviço ou o nome completo.` };
}

export async function searchUniversity(query: string, snapshot?: AcademicSnapshot, options: SearchOptions = {}): Promise<UniversitySearchResponse> {
  const plan = interpret(query);
  const local = ranked([...snapshotCandidates(snapshot), ...notesCandidates(options.notesWorkspace)], plan, options.quick ? 8 : 18);
  const services = ranked(directory, plan, 8);
  const searchPublicWeb = !options.quick && !plan.personal && ["professor", "calendar", "notice", "location", "service", "general"].includes(plan.intent) && Boolean(plan.publicTerms);
  const publicCandidates = searchPublicWeb
    ? (await Promise.allSettled([portalSearch(plan.publicTerms), officialWebSearch(plan.publicTerms)])).flatMap((result) => result.status === "fulfilled" ? result.value : [])
    : [];
  const web = ranked(publicCandidates, plan, 12);
  const seen = new Set<string>();
  const combined = [...local, ...services, ...web].sort((a, b) => b.score - a.score);
  const bestScore = combined[0]?.score || 0;
  const results = combined.filter((result) => {
    if (result.score < Math.max(25, bestScore * 0.38)) return false;
    const key = result.external ? result.href : result.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, options.quick ? 8 : 24);
  const answer = intentAnswer(plan, snapshot, results);
  return {
    query,
    interpretation: plan.interpretation,
    answer: answer.answer,
    answerSource: answer.source,
    answered: Boolean(answer.source),
    searchedPublicWeb: searchPublicWeb,
    results,
    groups: {
      academic: results.filter((result) => ["course", "offering", "professor", "curriculum", "event", "notice"].includes(result.kind) && !result.external).length,
      services: results.filter((result) => result.kind === "service").length,
      web: results.filter((result) => result.kind === "web" || result.external).length,
    },
  };
}
