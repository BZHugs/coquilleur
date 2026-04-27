import { defineConfig } from "vite";

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? "/",
  test: {
    exclude: ["node_modules/**", "dist/**", "tests/e2e/**"],
  },
  build: {
    chunkSizeWarningLimit: 1200,
  },
});

