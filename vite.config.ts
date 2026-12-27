import { defineConfig } from "vite";

export default defineConfig({
  server: {
    watch: {
      // Avoid caching a temporarily empty module during a Windows file save.
      awaitWriteFinish: { stabilityThreshold: 180, pollInterval: 30 },
    },
  },
});
