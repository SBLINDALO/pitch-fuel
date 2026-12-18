import type { MetadataRoute } from "next";

/**
 * Web app manifest (Next.js `manifest.ts` file convention, served at
 * `/manifest.webmanifest` and linked automatically in `<head>`).
 *
 * Icons are SVG on purpose: the repository stays free of binary assets.
 * Android/Chrome accept SVG manifest icons (`sizes: "any"`); the maskable
 * variant is full-bleed with the glyph inside the safe zone so adaptive
 * icon masks never crop it. iOS ignores manifest icons for the home
 * screen and uses the `apple-touch-icon` instead, which `apple-icon.tsx`
 * generates as a real 180x180 PNG at build time.
 *
 * There is deliberately no service worker: the app is a single page whose
 * data lives in localStorage, so installability + standalone display is
 * all we need, without cache-invalidation risks on every deploy.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pitch Fuel",
    short_name: "Pitch Fuel",
    description:
      "Tracker adattivo di calorie, macro, pasti e peso per allenamento ibrido calcio + pesi.",
    lang: "it",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f8fafc",
    theme_color: "#059669",
    categories: ["health", "fitness", "sports"],
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
