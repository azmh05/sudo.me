import type { MetadataRoute } from "next";
import { APP_FULL_NAME, APP_NAME } from "@/lib/config";

// Lets you install the Hub as an app (laptop: Chrome/Edge "Install"; phone: Add to Home Screen).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_FULL_NAME,
    short_name: APP_NAME,
    description: "Private personal, records and finance manager.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f1e9e4",
    theme_color: "#4e4643",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
