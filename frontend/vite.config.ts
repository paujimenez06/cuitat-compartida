import { resolve } from "node:path";
import { defineConfig } from "vite";

// Two pages are published: the game (index.html) and the 3D model of the real Lleida (lleida.html).
// The dev-only harness pages (dev.html, civic-preview.html, ui-preview.html) stay out of the build.
export default defineConfig({
  build: {
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        lleida: resolve(import.meta.dirname, "lleida.html"),
      },
    },
    chunkSizeWarningLimit: 2000,
  },
});
