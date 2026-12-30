import { requireNotesStorageSession } from "@/lib/auth";
import { ONEDRIVE_CHUNK_BYTES, verifyUploadToken } from "@/lib/onedrive";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export const maxDuration = 60;

export async function PUT(request: Request) {
  try {
    const session = await requireNotesStorageSession();
    const limit = checkRateLimit(`onedrive-chunk:${session.userId}`, { limit: 300, windowMs: 60_000 });
    if (!limit.ok) return rateLimitResponse(limit.retryAfterSeconds);
    const token = request.headers.get("x-upload-token") || "";
    const contentRange = request.headers.get("content-range") || "";
    const payload = verifyUploadToken(token, session.userId);
    if (!/^bytes \d+-\d+\/\d+$/.test(contentRange)) return Response.json({ error: "Faixa do arquivo inválida." }, { status: 400 });
    const bytes = Buffer.from(await request.arrayBuffer());
    if (!bytes.length || bytes.length > ONEDRIVE_CHUNK_BYTES) return Response.json({ error: "O fragmento excede o limite seguro." }, { status: 413 });
    const graph = await fetch(payload.uploadUrl, { method: "PUT", headers: { "content-length": String(bytes.length), "content-range": contentRange }, body: bytes, cache: "no-store" });
    const headers = new Headers({ "cache-control": "no-store" });
    const retryAfter = graph.headers.get("retry-after");
    if (retryAfter) headers.set("retry-after", retryAfter);
    if (!graph.ok) {
      await graph.text().catch(() => "");
      return Response.json({ error: "Não foi possível enviar este fragmento." }, { status: graph.status >= 400 && graph.status < 600 ? graph.status : 502, headers });
    }
    const data = await graph.json().catch(() => ({})) as { id?: string; nextExpectedRanges?: string[] };
    return Response.json({ id: data.id, nextExpectedRanges: data.nextExpectedRanges }, { status: graph.status, headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return Response.json({ error: /TOKEN/.test(message) ? "A sessão de envio expirou. Tente novamente." : "Não foi possível enviar este fragmento." }, { status: /TOKEN/.test(message) ? 401 : 500 });
  }
}
