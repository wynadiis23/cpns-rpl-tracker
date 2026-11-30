import react from "@vitejs/plugin-react";
import type { Connect, Plugin } from "vite";
import { defineConfig } from "vite";
import { fetchAndBuildBknSnapshot } from "./src/lib/formasi.ts";

function attachLocalSyncMiddleware(middlewares: Connect.Server): void {
  middlewares.use("/api/sync", async (req, res, next) => {
    if (req.method !== "GET" && req.method !== "POST") {
      next();
      return;
    }

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");

    try {
      const snapshot = await fetchAndBuildBknSnapshot();
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, snapshot }));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.statusCode = 502;
      res.end(JSON.stringify({ ok: false, error: message }));
    }
  });
}

function localSyncApiPlugin(): Plugin {
  return {
    name: "local-bkn-sync-api",
    configureServer(server) {
      attachLocalSyncMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachLocalSyncMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), localSyncApiPlugin()],
  build: {
    outDir: "dist",
  },
});
