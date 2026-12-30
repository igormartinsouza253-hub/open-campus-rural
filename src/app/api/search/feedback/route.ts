import { z } from "zod";
import { isAuthError } from "@/lib/api-helpers";
import { requireAppUser } from "@/lib/auth";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const feedbackSchema = z.object({
  question: z.string().trim().min(2).max(160),
  interpretation: z.string().trim().min(1).max(240),
  resultCount: z.number().int().min(0).max(100),
});

export async function POST(request: Request) {
  try {
    const session = await requireAppUser();
    const limit = checkRateLimit(`search:feedback:${session.userId}`, { limit: 20, windowMs: 60_000 });
    if (!limit.ok) return rateLimitResponse(limit.retryAfterSeconds);
    feedbackSchema.parse(await request.json());
    return Response.json({ ok: true });
  } catch (error) {
    if (isAuthError(error)) return Response.json({ error: "Acesso não autorizado." }, { status: 401 });
    if (error instanceof z.ZodError) {
      return Response.json({ error: "Feedback inválido." }, { status: 400 });
    }
    return Response.json({ error: "Não foi possível registrar o feedback." }, { status: 500 });
  }
}
