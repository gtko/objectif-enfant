import { defineConfig } from "vitest/config";

export default defineConfig({
  // Les tests d'intégration rejouent des semaines entières : avec la couverture, une machine de CI chargée dépasse 5 s.
  test: { testTimeout: 20_000 },
});
