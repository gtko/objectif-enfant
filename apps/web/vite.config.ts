import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/** Compresse les décors du jeu une fois copiés dans dist : le serveur ne le fait pas pour ce type de fichier. Lecture : src/data/pack.ts. */
function packScenery(): Plugin {
  let folder = "";
  return {
    name: "pack-scenery",
    apply: "build",
    configResolved: ({ root, build }) => { folder = join(root, build.outDir, "rue"); },
    closeBundle: () => {
      for (const name of readdirSync(folder).filter((n) => n.endsWith(".glb"))) writeFileSync(join(folder, name), gzipSync(readFileSync(join(folder, name)), { level: 9 }));
    },
  };
}

// En dev, /api est relayé vers le Worker local (wrangler dev sur 8787).
export default defineConfig({
  plugins: [react(), packScenery()],
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    host: process.env.TAURI_DEV_HOST || false,
    proxy: { "/api": "http://localhost:8787" },
  },
  envPrefix: ["VITE_", "TAURI_ENV_"],
  build: { target: "es2022", sourcemap: false },
});
