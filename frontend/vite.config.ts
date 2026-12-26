import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// In development, /api is proxied to the FastAPI backend so the browser sees one origin.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "http://127.0.0.1:8000",
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    // Threads start faster than processes on Windows; more workers time out on a busy laptop.
    pool: "threads",
    maxWorkers: 2,
  },
});
