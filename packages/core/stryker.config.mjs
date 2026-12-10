// Concept 9 — tests de mutation (Stryker) : on modifie le code (mutants) et on vérifie que les tests le remarquent.
// Périmètre : le cœur pur (src/). En CI sur PR, seuls les fichiers du cœur modifiés sont mutés
// (scripts/arch/mutation-pr.mjs) ; le score minimal par fichier est figé dans scripts/arch/baselines.json.
export default {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  coverageAnalysis: 'perTest',
  mutate: ['src/**/*.ts', '!src/index.ts', '!src/**/types.ts'],
  reporters: ['clear-text', 'json'],
  jsonReporter: { fileName: 'reports/mutation/mutation.json' },
  thresholds: { high: 90, low: 70, break: null },
  ignoreStatic: true,
  concurrency: 4,
  timeoutMS: 10000,
  // TypeScript 7 n'a plus d'API JS : on empêche Stryker de réécrire le tsconfig (fichier volontairement inexistant).
  tsconfigFile: 'tsconfig.stryker-absent.json',
  // Bac à sable à la racine du dépôt (.stryker-tmp/sandbox-x/) : le « extends: ../../tsconfig.base.json » du paquet reste valide.
  tempDirName: '../../.stryker-tmp',
  cleanTempDir: 'always',
};
