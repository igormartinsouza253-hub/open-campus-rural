import "server-only";

import { z } from "zod";

export const uuidParamSchema = z.string().uuid();

export function isAuthError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return ["UNAUTHENTICATED", "FORBIDDEN", "EMAIL_REQUIRED", "DEVICE_REQUIRED"].includes(error.message);
}

export function handleApiError(error: unknown, fallbackMessage: string) {
  if (isAuthError(error)) {
    return Response.json({ error: "Acesso não autorizado." }, { status: 401 });
  }
  if (error instanceof z.ZodError) {
    return Response.json({ error: error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  }
  const pgCode = typeof error === "object" && error !== null && "code" in error ? String((error as { code?: unknown }).code) : "";
  if (pgCode === "23505") {
    return Response.json({ error: "Registro duplicado." }, { status: 409 });
  }
  if (pgCode === "23503") {
    return Response.json({ error: "Referência inválida." }, { status: 400 });
  }
  return Response.json({ error: fallbackMessage }, { status: 500 });
}
