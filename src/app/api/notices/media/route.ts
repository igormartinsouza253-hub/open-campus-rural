import * as cheerio from "cheerio";
import { requireAppUser } from "@/lib/auth";
import { isAuthError } from "@/lib/api-helpers";
import { CAMPUS_CONFIG } from "@/lib/campus-config";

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
    const domain = CAMPUS_CONFIG.sources.institutionDomain;
    return url.protocol === "https:" && (url.hostname === domain || url.hostname.endsWith(`.${domain}`)) ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export async function GET(request: Request) {
  try {
    await requireAppUser();
    const requested = new URL(request.url).searchParams.get("ids")?.split(",") || [];
    const ids = [...new Set(requested.map((value) => value.match(/^(?:institution|portal)-(\d+)$/)?.[1]).filter((value): value is string => Boolean(value)))].slice(0, 30);
    if (!ids.length) return Response.json({ images: {} });
    const params = new URLSearchParams({
      include: ids.join(","),
      per_page: String(ids.length),
      _embed: "wp:featuredmedia",
      _fields: "id,content,_embedded",
    });
    const response = await fetch(`${CAMPUS_CONFIG.sources.portalPostsUrl}?${params}`, {
      next: { revalidate: 60 * 30 },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return Response.json({ images: {} });
    const posts = await response.json() as WordpressPost[];
    const images = Object.fromEntries(posts.flatMap((post) => {
      const image = officialImage(post);
      return image ? [[`portal-${post.id}`, image], [`institution-${post.id}`, image]] : [];
    }));
    return Response.json({ images }, { headers: { "cache-control": "private, max-age=1800" } });
  } catch (error) {
    return Response.json({ images: {} }, { status: isAuthError(error) ? 401 : 500 });
  }
}
