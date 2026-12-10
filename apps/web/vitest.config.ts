import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Tests du front : Node pour la logique pure (*.test.ts), happy-dom pour les composants React (*.test.tsx).
export default defineConfig({
  plugins: [react()],
  test: {
    projects: [
      { extends: true, test: { name: "logique", include: ["test/**/*.test.ts"], environment: "node" } },
      { extends: true, test: { name: "composants", include: ["test/**/*.test.tsx"], environment: "happy-dom" } },
    ],
  },
});
