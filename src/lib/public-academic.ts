import "server-only";
import { CAMPUS_CONFIG } from "@/lib/campus-config";

import * as cheerio from "cheerio";
import { extractText } from "unpdf";
import type {
  AcademicEvent,
  AcademicEventCategory,
  CurriculumComponent,
  WorkloadCategory,
} from "@/lib/academic-types";

const CALENDAR_URL = CAMPUS_CONFIG.sources.calendarUrl;
const CURRICULUM_URL = CAMPUS_CONFIG.sources.curriculumUrl;
const ACADEMIC_CALENDAR_INDEX = CAMPUS_CONFIG.sources.academicCalendarIndexUrl;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

const CURRICULUM_PREREQUISITES: Record<string, string[]> = {
  IC242: ["IC241"], IC596: ["IC592"], IC597: ["IC595"], IC598: ["IC596"], IC599: ["IC593"],
  IC805: ["IC596"], IC811: ["IC596"], IC808: ["IC598"], IC809: ["IC599", "IC811"], IC812: ["IC807"],
  IC816: ["IC811"], IC813: ["IC809"], IC817: ["IC804", "IC598"], IC818: ["IC816"], IC819: ["IC811", "IC812"],
  IC820: ["IC806", "IC507"], IC821: ["IC813"], IC822: ["IC812"], IC823: ["IC812"], IC824: ["IC807"],
  IC825: ["IC819", "IC816"], IC827: ["IC823"], IC828: ["IC824"], IC829: ["IC825"], IC831: ["IC823"],
};

const MONTHS: Record<string, number> = {
  JANEIRO: 1, FEVEREIRO: 2, MARÇO: 3, ABRIL: 4, MAIO: 5, JUNHO: 6,
  JULHO: 7, AGOSTO: 8, SETEMBRO: 9, OUTUBRO: 10, NOVEMBRO: 11, DEZEMBRO: 12,
};

const clean = (value?: string | null) => (value || "").replace(/\s+/g, " ").trim();
const dateString = (day: number, month: number, year: number) => `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;

function eventCategory(title: string, kind: AcademicEvent["kind"] = "calendar"): AcademicEventCategory {
  if (kind === "activity") return "activity";
  if (/matrícula|rematrícula|re-matrícula/i.test(title)) return "enrollment";
  if (/prova|avaliação|exame/i.test(title)) return "exam";
  if (/prazo|lançamento|cancelar|solicitação/i.test(title)) return "deadline";
  if (/feriado|ponto facultativo|corpus christi|desfile cívico/i.test(title)) return "holiday";
  if (/recesso|semana rural/i.test(title)) return "recess";
  return "academic";
}

function eventDescription(title: string, category: AcademicEventCategory) {
  const descriptions: Record<AcademicEventCategory, string> = {
    enrollment: "Janela oficial da instituição para solicitar ou ajustar disciplinas.",
    academic: "Marco do calendário letivo oficial da instituição.",
    deadline: "Prazo acadêmico importante. Recomenda-se concluir a solicitação antes da data final.",
    holiday: "Data sem expediente ou com funcionamento acadêmico alterado, conforme o calendário oficial.",
    exam: "Período reservado para avaliações ou lançamento dos resultados acadêmicos.",
    recess: "Período de recesso ou atividade institucional especial previsto pela instituição.",
    activity: "Atividade acadêmica registrada.",
    assignment: "Trabalho registrado no planejamento da disciplina.",
  };
  if (/início.*período letivo/i.test(title)) return "Primeiro dia de aulas do período letivo indicado.";
  if (/término.*período letivo/i.test(title)) return "Último dia previsto para as atividades deste período letivo.";
  return descriptions[category];
}

function academicEvent(event: Omit<AcademicEvent, "category" | "description">): AcademicEvent {
  const category = eventCategory(event.title, event.kind);
  return { ...event, category, description: eventDescription(event.title, category) };
}

async function getCourseCalendar(): Promise<AcademicEvent[]> {
  const response = await fetch(CALENDAR_URL, { next: { revalidate: 60 * 60 * 6 }, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error("O calendário oficial não respondeu.");
  const $ = cheerio.load(await response.text());
  const events: AcademicEvent[] = [];
  const seen = new Set<string>();
  $("#listagem_tabela tr, table tr, main li, #corpo li").each((_, row) => {
    const text = clean($(row).text());
    const dates = text.match(/\d{2}\/\d{2}\/\d{4}/g) || [];
    if (!dates.length) return;
    const startDate = dates[0]!;
    let title = text;
    dates.forEach((date) => { title = title.replace(date, ""); });
    title = clean(title.replace(/^.*?→\s*/, "").replace(/^(?:(?:à|a|até|[-–—])\s*)+/i, ""));
    const key = `${startDate}|${dates[1] || startDate}|${title}`;
    if (!title || seen.has(key)) return;
    seen.add(key);
    events.push(academicEvent({ startDate, endDate: dates[1] || startDate, title, source: `Calendário ${CAMPUS_CONFIG.institutionName}`, kind: "calendar" }));
  });
  return events;
}

async function getDetailedAcademicCalendar(): Promise<AcademicEvent[]> {
  const year = new Date().getFullYear();
  const index = await fetch(ACADEMIC_CALENDAR_INDEX, { next: { revalidate: 60 * 60 * 6 }, signal: AbortSignal.timeout(20_000) });
  if (!index.ok) return [];
  const $ = cheerio.load(await index.text());
  const link = $("a").filter((_, element) => {
    const label = clean($(element).text());
    return label.toLocaleLowerCase("pt-BR") === `calendário acadêmico ${year}`.toLocaleLowerCase("pt-BR");
  }).first().attr("href");
  if (!link) return [];
  const response = await fetch(new URL(link, ACADEMIC_CALENDAR_INDEX), { next: { revalidate: 60 * 60 * 6 }, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) return [];
  const document = await extractText(new Uint8Array(await response.arrayBuffer()));
  const events: AcademicEvent[] = [];

  for (const page of document.text) {
    if (!/CALENDÁRIO (?:ACADÊMICO|ESCOLAR)/i.test(page)) continue;
    let month = 0;
    let lastEvent: AcademicEvent | undefined;
    for (const rawLine of page.split("\n")) {
      const line = clean(rawLine);
      const monthMatch = line.match(/^●\s*([A-ZÇÃÉ]+)$/i);
      if (monthMatch) {
        month = MONTHS[monthMatch[1].toLocaleUpperCase("pt-BR")] || 0;
        lastEvent = undefined;
        continue;
      }
      if (!month || !line || /^(?:Dias úteis|Dias excluídos|UNIVERSIDADE|CONSELHO|SECRETARIA|ANEXO|MUNICÍPIOS)/i.test(line)) continue;
      const single = line.match(/^(\d{2})\s+\([^)]+\)\s*[–—-]\s*(.+)$/);
      const fullRange = line.match(/^(\d{2})\/(\d{2})\s+a\s+(\d{2})\/(\d{2})\s*[–—-]\s*(.+)$/i);
      const shortRange = line.match(/^(\d{2})\s+a\s+(\d{2})\/(\d{2})\s*[–—-]\s*(.+)$/i);
      if (fullRange) {
        lastEvent = academicEvent({ startDate: dateString(Number(fullRange[1]), Number(fullRange[2]), year), endDate: dateString(Number(fullRange[3]), Number(fullRange[4]), year), title: clean(fullRange[5]), source: `Calendário Acadêmico ${CAMPUS_CONFIG.institutionName}`, kind: "calendar" });
        events.push(lastEvent);
      } else if (shortRange) {
        lastEvent = academicEvent({ startDate: dateString(Number(shortRange[1]), month, year), endDate: dateString(Number(shortRange[2]), Number(shortRange[3]), year), title: clean(shortRange[4]), source: `Calendário Acadêmico ${CAMPUS_CONFIG.institutionName}`, kind: "calendar" });
        events.push(lastEvent);
      } else if (single) {
        lastEvent = academicEvent({ startDate: dateString(Number(single[1]), month, year), endDate: dateString(Number(single[1]), month, year), title: clean(single[2]), source: `Calendário Acadêmico ${CAMPUS_CONFIG.institutionName}`, kind: "calendar" });
        events.push(lastEvent);
      } else if (lastEvent && !/^●/.test(line)) {
        lastEvent.title = clean(`${lastEvent.title} ${line}`);
      }
    }
  }
  return events;
}

let officialCalendarCache: { value: AcademicEvent[]; expiresAt: number } | null = null;

export async function getOfficialCalendar(): Promise<AcademicEvent[]> {
  if (officialCalendarCache && officialCalendarCache.expiresAt > Date.now()) {
    return officialCalendarCache.value;
  }
  const [course, detailed] = await Promise.all([getCourseCalendar().catch(() => []), getDetailedAcademicCalendar().catch(() => [])]);
  const events = [...detailed, ...course];
  const dateValue = (value: string) => new Date(`${value.split("/").reverse().join("-")}T12:00:00-03:00`).getTime();
  const signature = (event: AcademicEvent) => {
    const title = event.title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const semester = title.match(/2026[.]([12])/)?.[1] || (/primeiro|1º|1o/.test(title) ? "1" : /segundo|2º|2o/.test(title) ? "2" : "");
    if (/inicio.*periodo letivo/.test(title)) return `inicio-periodo-${semester}`;
    if (/termino.*periodo letivo/.test(title)) return `termino-periodo-${semester}`;
    return title.replace(/\b(?:do|da|de|para|o|a|no|na)\b/g, "").replace(/[^a-z0-9]/g, "");
  };
  const merged: AcademicEvent[] = [];
  [...events].sort((a, b) => dateValue(a.startDate) - dateValue(b.startDate)).forEach((event) => {
    const duplicate = merged.find((candidate) => signature(candidate) === signature(event) && dateValue(event.startDate) <= dateValue(candidate.endDate) + 86_400_000 && dateValue(event.endDate) >= dateValue(candidate.startDate) - 86_400_000);
    if (!duplicate) {
      merged.push({ ...event });
      return;
    }
    if (dateValue(event.startDate) < dateValue(duplicate.startDate)) duplicate.startDate = event.startDate;
    if (dateValue(event.endDate) > dateValue(duplicate.endDate)) duplicate.endDate = event.endDate;
    if (event.title.length > duplicate.title.length) duplicate.title = event.title;
    duplicate.description = eventDescription(duplicate.title, duplicate.category);
  });
  if (merged.length) {
    officialCalendarCache = { value: merged, expiresAt: Date.now() + CACHE_TTL_MS };
  }
  return merged;
}

let publicCurriculumCache: { value: { components: CurriculumComponent[]; workload: WorkloadCategory[] }; expiresAt: number } | null = null;

async function fetchPublicPage(url: string, init: RequestInit = {}, cookies?: Map<string, string>) {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(20_000),
    headers: {
      "user-agent": "CampusRural/1.0 (+public academic client)",
      accept: "text/html,application/xhtml+xml",
      "accept-language": "pt-BR,pt;q=0.9",
      ...(cookies?.size ? { cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join("; ") } : {}),
      ...init.headers,
    },
  });
  if (!response.ok) throw new Error(`Falha ao consultar página pública (${response.status}).`);
  const setCookies = (response.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie?.() ?? [];
  if (cookies) {
    for (const raw of setCookies) {
      const pair = raw.split(";", 1)[0];
      const sep = pair.indexOf("=");
      if (sep > 0) cookies.set(pair.slice(0, sep), pair.slice(sep + 1));
    }
  }
  return { url: response.url || url, html: await response.text() };
}

export async function getPublicCurriculum(): Promise<{ components: CurriculumComponent[]; workload: WorkloadCategory[] }> {
  if (publicCurriculumCache && publicCurriculumCache.expiresAt > Date.now()) {
    return publicCurriculumCache.value;
  }
  const cookies = new Map<string, string>();
  const listing = await fetchPublicPage(CURRICULUM_URL, {}, cookies);
  let $ = cheerio.load(listing.html);
  const row = $("#table_lt tr, table tr").filter((_, element) => clean($(element).text()).includes("00440") && clean($(element).text()).toLowerCase().includes("ativa")).first();
  const link = row.find('a[title*="Visualizar Estrutura"]').first();
  const onclick = link.attr("onclick") || "";
  const command = onclick.match(/\{'([^']+)':'[^']+','id':'([^']+)'/) || onclick.match(/\{'([^']+)':'[^']+'/);
  if (command) {
    const form = $("form#formCurriculosCurso").first();
    const body = new URLSearchParams();
    form.find("input[name]").each((_, element) => { const name = $(element).attr("name"); if (name) body.set(name, $(element).attr("value") || ""); });
    body.set(command[1], command[1]);
    if (command[2]) body.set("id", command[2]);
    const detail = await fetchPublicPage(
      new URL(form.attr("action") || listing.url, listing.url).toString(),
      { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", referer: listing.url }, body },
      cookies,
    );
    $ = cheerio.load(detail.html);
  }
  const components: CurriculumComponent[] = [];
  $("#tabs-semestres .yui-content > div").each((_, group) => {
    const caption = clean($(group).find("caption").first().text());
    const level = caption.match(/(\d+)º?\s*(?:Nível|Nivel)/i);
    const period = level ? `${level[1]}º período` : caption;
    $(group).find("tr.linhaPar, tr.linhaImpar").each((__, rowElement) => {
      const cells = $(rowElement).find("td");
      const match = clean(cells.eq(0).text()).match(/^([A-Z]{2,5}\d{2,5})\s*-\s*(.*?)\s*-\s*(\d+)h$/i);
      if (match) components.push({ code: match[1], name: clean(match[2]), hours: Number(match[3]), period, type: clean(cells.eq(1).text()) || caption, prerequisites: CURRICULUM_PREREQUISITES[match[1]] || [] });
    });
  });
  const allText = clean($("body").text());
  const definitions: Array<[string, RegExp]> = [
    ["Obrigatória", /Carga Horária Obrigatória[\s\S]{0,250}?Total:\s*(\d+)h/i],
    ["Optativa", /Carga Horária Optativa Mínima:\s*(\d+)h/i],
    ["Complementar", /Carga Horária Complementar Mínima:\s*(\d+)h/i],
  ];
  const workload = definitions.flatMap(([name, pattern]) => {
    const match = allText.match(pattern);
    return match ? [{ name, completedHours: 0, requiredHours: Number(match[1]) }] : [];
  });
  const value = { components, workload };
  publicCurriculumCache = { value, expiresAt: Date.now() + CACHE_TTL_MS };
  return value;
}
