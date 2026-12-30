import { z } from "zod";
import { requireNotesStorageSession } from "@/lib/auth";
import { createOneDriveUploadSession } from "@/lib/onedrive";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export const maxDuration = 60;

const schema = z.object({
  fileName: z.string().min(1).max(240),
  sizeBytes: z.number().int().positive().max(2 * 1024 * 1024 * 1024),
  courseCode: z.string().min(1).max(80),
  courseName: z.string().min(1).max(240),
  period: z.string().min(1).max(40),
  kind: z.enum(["recording", "material"]).default("recording"),
  folderName: z.string().max(240).optional(),
});

export async function POST(request: Request) {
  try {
    const session = await requireNotesStorageSession();
    const limit = checkRateLimit(`onedrive-uploads:${session.userId}`, { limit: 20, windowMs: 60_000 });
    if (!limit.ok) return rateLimitResponse(limit.retryAfterSeconds);
    const input = schema.parse(await request.json());
    return Response.json(await createOneDriveUploadSession(session.userId, input), { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "UNKNOWN_ERROR";
    console.error("[onedrive/uploads]", message);
    const disconnected = message === "ONEDRIVE_NOT_CONNECTED" || /invalid_grant|AADSTS70008|AADSTS700082/i.test(message);
    const status = error instanceof z.ZodError ? 400 : disconnected ? 409 : 500;
    return Response.json({ error: disconnected ? "A autorização do OneDrive expirou. Reconecte sua conta nas Configurações e tente novamente." : status === 400 ? "Dados do arquivo inválidos." : /Microsoft Graph respondeu 403/.test(message) ? "O OneDrive recusou o acesso à pasta do aplicativo. Reconecte sua conta para renovar a permissão." : "Não foi possível preparar a pasta no OneDrive. Tente novamente; o áudio permanece neste aparelho." }, { status });
  }
}
