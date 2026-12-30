import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { requireNotesStorageSession } from "@/lib/auth";
import { createOneDriveState, ONEDRIVE_STATE_COOKIE, ONEDRIVE_VERIFIER_COOKIE, oneDriveAuthorizeUrl } from "@/lib/onedrive";

export async function GET() {
  try {
    const session = await requireNotesStorageSession();
    const state = createOneDriveState(session.userId, randomBytes(32).toString("base64url"));
    const verifier = randomBytes(64).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const redirectUri = process.env.ONEDRIVE_REDIRECT_URI;
    if (!redirectUri) throw new Error("ONEDRIVE_REDIRECT_URI não configurada");
    const response = NextResponse.redirect(oneDriveAuthorizeUrl(redirectUri, state, challenge));
    const cookie = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/api/integrations/onedrive", maxAge: 10 * 60 };
    response.cookies.set(ONEDRIVE_STATE_COOKIE, state, cookie);
    response.cookies.set(ONEDRIVE_VERIFIER_COOKIE, verifier, cookie);
    return response;
  } catch {
    return NextResponse.redirect(new URL("/app/configuracoes?onedrive=unavailable", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"));
  }
}
