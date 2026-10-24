import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rolldownOptions: {
      onwarn(warning, defaultHandler) {
        // React Router keeps this marker for React Server Component consumers.
        // Vite builds this app as a browser-only SPA, where the marker is inert.
        if (warning.code === "MODULE_LEVEL_DIRECTIVE" && warning.message.includes("use client")) return;
        defaultHandler(warning);
      },
    },
  },
});
