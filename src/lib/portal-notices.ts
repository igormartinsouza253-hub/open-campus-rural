import "server-only";
import { CAMPUS_CONFIG } from "@/lib/campus-config";

import * as cheerio from "cheerio";
import type { AcademicNotice, NoticeCategory } from "@/lib/academic-types";

const PORTAL_POSTS_URL = `${CAMPUS_CONFIG.sources.portalPostsUrl}?per_page=15&_embed`;
const CACHE_TTL_MS = 30 * 60 * 1000;

type WpEmbeddedMedia = { source_url?: string };
type WpPost = {
  id: number;
  date_gmt?: string;
  date?: string;
  link?: string;
  title?: { rendered?: string };
  excerpt?: { rendered?: string };
  _embedded?: { "wp:featuredmedia"?: WpEmbeddedMedia[] };
};

let cache: { notices: AcademicNotice[]; expiresAt: number } | null = null;

function stripHtml(html?: string) {
  if (!html) return "";
  return cheerio.load(html).text().replace(/\s+/g, " ").trim();
}

function classifyPortalNotice(title: string, summary: string): NoticeCategory {
  const text = `${title} ${summary}`.toLocaleLowerCase("pt-BR");
  if (/matrícula|rematrícula|inscrição|edital/.test(text)) return "enrollment";
  if (/prazo|calendário|prorroga/.test(text)) return "deadline";
  if (/evento|semana|seminário|palestra|congresso/.test(text)) return "event";
  return "institutional";
}

export async function getPortalNotices(): Promise<AcademicNotice[]> {
  if (cache && cache.expiresAt > Date.now()) return cache.notices;
  const response = await fetch(PORTAL_POSTS_URL, {
    signal: AbortSignal.timeout(8_000),
    headers: { accept: "application/json", "user-agent": "CampusRural/1.0 (+public portal)" },
  });
  if (!response.ok) return cache?.notices ?? [];
  const posts = (await response.json()) as WpPost[];
  const notices: AcademicNotice[] = posts
    .filter((post) => post.id && post.title?.rendered)
    .map((post) => {
      const title = stripHtml(post.title?.rendered);
      const summary = stripHtml(post.excerpt?.rendered);
      const imageUrl = post._embedded?.["wp:featuredmedia"]?.[0]?.source_url;
      return {
        id: `portal-${post.id}`,
        title,
        summary: summary || title,
        publishedAt: post.date_gmt ? `${post.date_gmt}Z` : (post.date || new Date().toISOString()),
        source: "university",
        sourceLabel: CAMPUS_CONFIG.institutionName,
        category: classifyPortalNotice(title, summary),
        link: post.link,
        imageUrl,
      };
    });
  cache = { notices, expiresAt: Date.now() + CACHE_TTL_MS };
  return notices;
}
