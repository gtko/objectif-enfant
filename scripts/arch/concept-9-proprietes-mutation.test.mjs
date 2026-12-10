// Concept 9 — Propriétés et mutation : des tests qui attrapent vraiment les bugs.
// - chaque fichier du cœur pur (concept 5) avec de la logique a un test fast-check qui l'importe directement ;
// - le nombre de propriétés (fc.property / fc.asyncProperty) ne baisse pas ;
// - mutation : scripts/arch/mutation-pr.mjs (Stryker sur les fichiers du cœur modifiés par la PR), planchers par fichier
//   dans « mutation-score-floors » (80 % pour un nouveau fichier).
import test from 'node:test';

import { extractStaticImports, hasRuntimeLogic, resolveRelativeImport } from './helpers.mjs';
import { floorRatchet, isCoreFile, listRatchet, packageFiles, readRepoFile, sourceFiles, testFiles } from './repo.mjs';

const usesFastCheck = (src) => /from\s+['"]fast-check['"]/.test(src);

test('concept 9 (propriétés) : chaque fichier du cœur pur a un test fast-check', () => {
  const fileSet = new Set(packageFiles());
  const covered = new Set();
  for (const file of testFiles()) {
    const src = readRepoFile(file);
    if (!usesFastCheck(src)) continue;
    for (const spec of extractStaticImports(src)) {
      const resolved = resolveRelativeImport(file, spec, fileSet);
      if (resolved) covered.add(resolved);
    }
  }
  const missing = sourceFiles().filter((f) => isCoreFile(f) && !covered.has(f) && hasRuntimeLogic(readRepoFile(f)));
  listRatchet('core-without-property-tests', 'Fichiers du cœur pur sans test de propriétés (fast-check)', missing);
});

test('concept 9 (propriétés) : le nombre de propriétés ne baisse pas', () => {
  const count = testFiles()
    .map((f) => readRepoFile(f))
    .filter(usesFastCheck)
    .map((src) => src.match(/\bfc\.(?:property|asyncProperty)\s*\(/g)?.length ?? 0)
    .reduce((a, b) => a + b, 0);
  floorRatchet('fast-check-properties', count, 'Propriétés fast-check');
});
