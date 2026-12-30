import * as cheerio from "cheerio";
import type { CampusAlert, CampusAlertCategory, CampusData, CampusPublication } from "@/lib/campus-types";

type WordpressPost = {
  id: number;
  date: string;
  link: string;
  title: { rendered: string };
  excerpt: { rendered: string };
  content?: { rendered: string };
};

const POSTS_URL = "https://portal.ufrrj.br/wp-json/wp/v2/posts";
const ALERT_MAX_AGE_MS = 14 * 86_400_000;
const MENU_MAX_AGE_MS = 21 * 86_400_000;

function textFromHtml(html: string) {
  return cheerio.load(`<div>${html}</div>`)("div").text().replace(/\s+/g, " ").trim();
}

function plainPost(post: WordpressPost) {
  return {
    id: post.id,
    title: textFromHtml(post.title.rendered),
    summary: textFromHtml(post.excerpt.rendered).replace(/…\s*leia mais.*$/i, "").trim(),
    content: textFromHtml(post.content?.rendered || ""),
    publishedAt: new Date(`${post.date}-03:00`).toISOString(),
    url: post.link,
  };
}

function isRecent(value: string, maximumAge: number) {
  const publishedAt = new Date(`${value}-03:00`).getTime();
  return Number.isFinite(publishedAt) && Date.now() - publishedAt <= maximumAge;
}

async function searchPosts(search: string, limit = 20) {
  const params = new URLSearchParams({
    per_page: String(limit),
    search,
    _fields: "id,date,link,title,excerpt,content",
  });
  const response = await fetch(`${POSTS_URL}?${params}`, {
    next: { revalidate: 60 * 30 },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) return [];
  return response.json() as Promise<WordpressPost[]>;
}

function alertCategory(value: string): CampusAlertCategory {
  if (/água|abastecimento|hidrául/i.test(value)) return "water";
  if (/energia|elétric/i.test(value)) return "energy";
  if (/ônibus|transporte|fantasminha/i.test(value)) return "transport";
  if (/restaurante universitário|cardápio|\bRU\b/i.test(value)) return "restaurant";
  return "operations";
}

function relevantAlert(value: string) {
  return /interrup|suspens|abastecimento|paralisa|sem (?:água|energia)|expediente|alteração (?:de|no) funcionamento|funcionamento (?:alterado|suspenso)|manutenção emergencial/i.test(value);
}

function section(text: string, label: RegExp, next: RegExp) {
  const match = text.match(new RegExp(`${label.source}\\s*[:\\-–]?\\s*(.+?)(?=${next.source}|$)`, "i"));
  return match?.[1]?.trim().slice(0, 280);
}

function menuPublication(post: WordpressPost): CampusPublication {
  const item = plainPost(post);
  const source = `${item.title}. ${item.content || item.summary}`;
  return {
    title: item.title,
    summary: item.summary,
    publishedAt: item.publishedAt,
    url: item.url,
    lunch: section(source, /almoço/, /jantar|opção vegetariana|opção vegana|vegetariano|vegano/),
    dinner: section(source, /jantar/, /opção vegetariana|opção vegana|vegetariano|vegano/),
    vegetarian: section(source, /opção vegetariana|opção vegana|vegetariano|vegano/, /almoço|jantar/),
  };
}

export async function getCampusData(): Promise<CampusData> {
  const results = await Promise.allSettled([
    searchPosts("cardápio", 10),
    searchPosts("restaurante universitário", 15),
    searchPosts("interrupção campus Seropédica", 20),
    searchPosts("suspensão campus Seropédica", 20),
    searchPosts("transporte campus Seropédica", 10),
  ]);
  const postMap = new Map<number, WordpressPost>();
  for (const result of results) {
    if (result.status === "fulfilled") {
      for (const post of result.value) postMap.set(post.id, post);
    }
  }
  const posts = [...postMap.values()].sort((a, b) => b.date.localeCompare(a.date));
  const menuPost = posts.find((post) => isRecent(post.date, MENU_MAX_AGE_MS)
    && /cardápio/i.test(textFromHtml(post.title.rendered))
    && /restaurante|\bRU\b/i.test(`${textFromHtml(post.title.rendered)} ${textFromHtml(post.content?.rendered || "")}`));
  const alerts: CampusAlert[] = posts
    .filter((post) => isRecent(post.date, ALERT_MAX_AGE_MS))
    .map(plainPost)
    .filter((post) => relevantAlert(`${post.title} ${post.summary}`))
    .slice(0, 8)
    .map((post) => ({
      id: `campus-${post.id}`,
      title: post.title,
      summary: post.summary || "Comunicado oficial publicado pela UFRRJ.",
      publishedAt: post.publishedAt,
      url: post.url,
      category: alertCategory(`${post.title} ${post.summary}`),
    }));

  return {
    updatedAt: new Date().toISOString(),
    restaurant: {
      hours: [
        { meal: "Café da manhã", weekdays: "06:30–08:00", weekends: "07:00–08:00", price: "R$ 0,70" },
        { meal: "Almoço", weekdays: "11:00–13:00", weekends: "11:00–12:00", price: "R$ 1,45" },
        { meal: "Jantar", weekdays: "17:00–19:00", weekends: "17:00–18:00", price: "R$ 1,45" },
      ],
      latestPublication: menuPost ? menuPublication(menuPost) : undefined,
      instagramProfile: "https://www.instagram.com/ru.ufrrj/",
      officialPage: "https://portal.ufrrj.br/pro-reitoria-de-assuntos-estudantis/tiquetes-para-o-ru/",
    },
    transport: {
      name: "Fantasminha",
      description: "O circular percorre os institutos e os principais pontos do campus. O trajeto costuma durar de 20 a 25 minutos e, em alguns horários, se estende ao centro de Seropédica.",
      scheduleUrl: "https://drive.google.com/file/d/1Yn8esJcL5ijcv-FGyGyGRHfwTZI6a2KJ/view?usp=drive_link",
      officialPage: "https://institucional.ufrrj.br/prefeiturauniversitaria/itinerario-circular/",
      updatedAt: "2025-12-02T12:00:00-03:00",
    },
    alerts,
  };
}
