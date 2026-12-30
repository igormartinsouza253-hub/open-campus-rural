import * as cheerio from "cheerio";
import { requireAppUser } from "@/lib/auth";
import { isAuthError } from "@/lib/api-helpers";

type WordpressPost = {
  id: number;
  content?: { rendered?: string };
  _embedded?: { "wp:featuredmedia"?: Array<{ source_url?: string }> };
};

function officialImage(post: WordpressPost) {
  const featured = post._embedded?.["wp:featuredmedia"]?.[0]?.source_url;
  const contentImage = post.content?.rendered ? cheerio.load(post.content.rendered)("img").first().attr("src") : undefined;
  const candidate = featured || contentImage;
  if (!candidate) return undefined;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" && /(^|\.)ufrrj\.br$/i.test(url.hostname) ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export async function GET(request: Request) {
  try {
    await requireAppUser();
    const requested = new URL(request.url).searchParams.get("ids")?.split(",") || [];
    const ids = [...new Set(requested.map((value) => value.match(/^ufrrj-(\d+)$/)?.[1]).filter((value): value is string => Boolean(value)))].slice(0, 30);
    if (!ids.length) return Response.json({ images: {} });
    const params = new URLSearchParams({
      include: ids.join(","),
      per_page: String(ids.length),
      _embed: "wp:featuredmedia",
      _fields: "id,content,_embedded",
    });
    const response = await fetch(`https://portal.ufrrj.br/wp-json/wp/v2/posts?${params}`, {
      next: { revalidate: 60 * 30 },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return Response.json({ images: {} });
    const posts = await response.json() as WordpressPost[];
    const images = Object.fromEntries(posts.map((post) => [`ufrrj-${post.id}`, officialImage(post)]).filter((entry): entry is [string, string] => Boolean(entry[1])));
    return Response.json({ images }, { headers: { "cache-control": "private, max-age=1800" } });
  } catch (error) {
    return Response.json({ images: {} }, { status: isAuthError(error) ? 401 : 500 });
  }
}
