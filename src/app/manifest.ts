import type { MetadataRoute } from "next";

/** Lets people "Add to Home Screen" so Sidequest opens like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sidequest",
    short_name: "Sidequest",
    description: "Deadlines and projects for freelance creatives.",
    id: "/board",
    start_url: "/board",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#f7f6f3",
    theme_color: "#f7f6f3",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
