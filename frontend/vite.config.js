import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// API URL as seen from INSIDE the frontend container (Docker network).
const API_PROXY_TARGET = process.env.API_PROXY_TARGET || "http://api:8000";

// Vite config: dev server needs to listen on 0.0.0.0 inside Docker,
// otherwise the container's port won't be reachable from the host.
export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 5173,
    // Docker on Windows: the project folder (bind mount) doesn't notify the container
    // when a file changes, so Vite has to "ask" at every interval
    // (polling) for hot-reload to work.
    // Performance (2026-12-06): the default asks about every file every
    // 100 ms (and the old dist/ too). In a OneDrive folder this left the
    // container at ~50% CPU while idle and kept Node so busy that the proxy's
    // /api calls got queued: the 5 calls of a page change
    // took ~2 s through Vite versus <0.1 s directly on the API. 1 s still reloads
    // right after saving, with ~10x less work.
    watch: {
      usePolling: true,
      interval: 1000,
      binaryInterval: 3000,
      ignored: ["**/dist/**"],
    },
    // E01: the browser calls relative paths (/api/...) on the frontend
    // itself and Vite forwards them to the API, stripping the /api prefix.
    // No fixed URL (localhost:8000) and no dependence on CORS day to day.
    proxy: {
      "/api": {
        target: API_PROXY_TARGET,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
  // `vite preview` (local test of the build) uses the same proxy.
  preview: {
    proxy: {
      "/api": {
        target: API_PROXY_TARGET,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
