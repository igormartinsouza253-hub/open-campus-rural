
import type { NextConfig } from "next";
import { CAMPUS_CONFIG } from "./src/lib/campus-config";

const institutionPortalOrigin = new URL(CAMPUS_CONFIG.sources.portalBaseUrl).origin;
const academicPortalOrigin = new URL(CAMPUS_CONFIG.sources.academicPortalBaseUrl).origin;

const APP_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.clerk.accounts.dev https://*.clerk.com https://clerk.campusrural.live https://challenges.cloudflare.com https://*.protect.clerk.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https: https://img.clerk.com",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  `connect-src 'self' https://*.clerk.accounts.dev https://*.clerk.com https://clerk.campusrural.live https://*.protect.clerk.com:* ${institutionPortalOrigin} ${academicPortalOrigin} https://graph.microsoft.com https://login.microsoftonline.com https://tile.openstreetmap.org`,
  "frame-src 'self' https://www.openstreetmap.org https://*.clerk.accounts.dev https://*.clerk.com https://clerk.campusrural.live https://challenges.cloudflare.com https://*.protect.clerk.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/app/horarios", destination: "/app/academico/grade", permanent: false },
      { source: "/app/turmas", destination: "/app/academico/turmas", permanent: false },
      { source: "/app/curso/horas-complementares", destination: "/app/academico/progresso/horas-complementares", permanent: false },
      { source: "/app/curso", destination: "/app/academico/progresso", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), geolocation=(self), microphone=(self)" },
          { key: "Content-Security-Policy", value: APP_CSP },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
