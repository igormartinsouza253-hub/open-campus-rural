import { isAuthError } from "@/lib/api-helpers";
import { requireAppUser } from "@/lib/auth";
import { analyzeCertificatePdf } from "@/lib/certificate-analyzer";
import { DEFAULT_COMPLEMENTARY_CATALOG } from "@/lib/complementary-catalog";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const session = await requireAppUser();
    const limit = checkRateLimit(`complementary:analyze:${session.userId}`, { limit: 10, windowMs: 60_000 });
    if (!limit.ok) return rateLimitResponse(limit.retryAfterSeconds);
    const formData = await request.formData();
    const file = formData.get("certificate");
    if (!(file instanceof File)) return Response.json({ error: "Selecione um certificado em PDF." }, { status: 400 });
    if (file.type !== "application/pdf" && !file.name.toLocaleLowerCase("pt-BR").endsWith(".pdf")) {
      return Response.json({ error: "O arquivo precisa estar no formato PDF." }, { status: 415 });
    }
    if (file.size > 4 * 1024 * 1024) return Response.json({ error: "O PDF deve ter no máximo 4 MB." }, { status: 413 });
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") return Response.json({ error: "O arquivo enviado não é um PDF válido." }, { status: 415 });
    const analysis = await analyzeCertificatePdf(bytes, DEFAULT_COMPLEMENTARY_CATALOG);
    return Response.json({ analysis });
  } catch (error) {
    if (isAuthError(error)) {
      return Response.json({ error: "Acesso não autorizado." }, { status: 401 });
    }
    return Response.json({ error: "Não foi possível analisar o certificado." }, { status: 422 });
  }
}
