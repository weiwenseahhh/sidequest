import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // One fixed page for every project, date and client (it reads the id from
  // the address), so the offline copy saved on the device works for all of
  // them. /projects/new and /dates/new are real pages and are matched first.
  async rewrites() {
    return [
      { source: "/projects/:id", destination: "/view/project" },
      { source: "/projects/:id/edit", destination: "/view/project-edit" },
      { source: "/dates/:id/edit", destination: "/view/date-edit" },
      { source: "/clients/:id/edit", destination: "/view/client-edit" },
    ];
  },
  async headers() {
    return [
      {
        // Always check for a newer service worker.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
