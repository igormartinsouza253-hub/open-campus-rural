import { getPool } from "@/db";
import { loadUserAcademicSnapshot } from "@/lib/academic-manual-store";
import { isAuthError } from "@/lib/api-helpers";
import { requireAppUser } from "@/lib/auth";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { searchUniversity } from "@/lib/university-search";

export async function GET(request: Request) {
  try {
    const session = await requireAppUser();
    const limit = checkRateLimit(`search:query:${session.userId}`, { limit: 40, windowMs: 60_000 });
    if (!limit.ok) return rateLimitResponse(limit.retryAfterSeconds);
    const searchParams = new URL(request.url).searchParams;
    const query = searchParams.get("q")?.trim() || "";
    const quick = searchParams.get("quick") === "1";
    if (query.length < 2) return Response.json({ error: "Digite pelo menos dois caracteres." }, { status: 400 });
    if (query.length > 160) return Response.json({ error: "A pergunta é muito longa." }, { status: 400 });
    const pool = getPool();
    const [{ snapshot }, notesResult] = await Promise.all([
      loadUserAcademicSnapshot(session.userId),
      pool.query<{ data: { notebooks?: unknown[] } }>(
        "SELECT data FROM notes_workspaces WHERE user_id = $1",
        [session.userId],
      ),
    ]);
    const searchResult = await searchUniversity(query, snapshot, { quick, notesWorkspace: notesResult.rows[0]?.data });
    return Response.json({ ...searchResult, feedbackRecorded: false }, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    if (isAuthError(error)) return Response.json({ error: "Acesso não autorizado." }, { status: 401 });
    return Response.json({ error: "Não foi possível realizar a busca agora." }, { status: 500 });
  }
}
