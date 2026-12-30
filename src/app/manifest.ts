import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Campus Rural",
    short_name: "Campus Rural",
    description: "Sua vida acadêmica, em qualquer universidade, organizada em um só lugar.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: "#f8faf8",
    theme_color: "#176b43",
    orientation: "any",
    categories: ["education", "productivity"],
    shortcuts: [
      {
        name: "Notes Campus",
        short_name: "Notas",
        description: "Abrir seus cadernos e anotações",
        url: "/app/notas",
        icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon-192.svg", sizes: "192x192", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-512.svg", sizes: "512x512", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
