import { defineConfig } from "vite";

export default defineConfig({
  test: {
    exclude: ["node_modules/**", "dist/**", "tests/e2e/**"],
  },
  build: {
    chunkSizeWarningLimit: 1200,
  },
});

