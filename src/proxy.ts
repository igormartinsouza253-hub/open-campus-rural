import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function isAllowedOrigin(request: Request): boolean {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) return true;
  const origin = request.headers.get("origin");
  if (!origin) return true; // Same-origin/non-browser clients without Origin header
  try {
    const originHost = new URL(origin).host;
    const requestHost = request.headers.get("x-forwarded-host") || request.headers.get("host");
    if (requestHost && originHost === requestHost) return true;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (appUrl && new URL(appUrl).host === originHost) return true;
    return false;
  } catch {
    return false;
  }
}

export default clerkMiddleware((_auth, request) => {
  if (request.nextUrl.pathname.startsWith("/api/") && !isAllowedOrigin(request)) {
    return NextResponse.json({ error: "Origem da solicitação não autorizada." }, { status: 403 });
  }
  return NextResponse.next();
}, {
  signInUrl: "/entrar",
  signUpUrl: "/cadastro",
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
