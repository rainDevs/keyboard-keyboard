import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  base: "/keyboard-keyboard/",
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["app_icon.png", "icons.svg"],
      manifestFilename: "site.webmanifest",
      manifest: {
        name: "Keyboard Keyboard",
        short_name: "Keyboard",
        description:
          "Play piano with mouse, touch or computer keyboard - 10 instruments, 7 effects, no music knowledge needed.",
        theme_color: "#0a1110",
        background_color: "#0a1110",
        display: "standalone",
        scope: "/keyboard-keyboard/",
        start_url: "/keyboard-keyboard/",
        icons: [
          {
            src: "app_icon.png",
            sizes: "any",
            type: "image/png",
            purpose: "any maskable",
          },
          {
            src: "app_icon.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "app_icon.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "app_icon.png",
            sizes: "1024x800",
            type: "image/png",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  test: {
    environment: "jsdom",
    globals: true,
    include: ["src/**/*.{test,spec}.{js,jsx,ts,tsx}"],
  },
});
