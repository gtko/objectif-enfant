// Concept 7 — TDD : tout fichier source qui contient de la logique est importé DIRECTEMENT par au moins un test
// (un vi.mock ne compte pas comme un test), aucun test n'est désactivé, et sur PR 90 % des lignes exécutables ajoutées
// ou modifiées sont couvertes (diff-coverage.mjs en CI).
import test from 'node:test';

import { extractStaticImports, hasRuntimeLogic, resolveRelativeImport, stripJsComments } from './helpers.mjs';
import { ceilingRatchet, listRatchet, packageFiles, readRepoFile, sourceFiles, testFiles } from './repo.mjs';

/** Imports statiques et import() dynamiques littéraux (pas vi.mock). */
function directTargets(src) {
  const specs = new Set(extractStaticImports(src));
  for (const m of stripJsComments(src).matchAll(/(?<![.\w])import\s*\(\s*(['"])([^'"\n]+)\1/g)) specs.add(m[2]);
  return [...specs];
}

test('concept 7 (TDD) : chaque fichier source avec de la logique est importé par un test', () => {
  const fileSet = new Set(packageFiles());
  const tested = new Set();
  for (const file of testFiles()) {
    for (const spec of directTargets(readRepoFile(file))) {
      const resolved = resolveRelativeImport(file, spec, fileSet);
      if (resolved) tested.add(resolved);
    }
  }
  const untested = sourceFiles().filter((f) => !tested.has(f) && hasRuntimeLogic(readRepoFile(f)));
  listRatchet('untested-files', 'Fichiers source sans test qui les importe directement (écrire le test)', untested);
});

test('concept 7 (TDD) : aucun test désactivé (skip, only, todo, skipIf, runIf)', () => {
  const re = /\b(?:it|test|describe|suite|bench)\.(?:skip|only|todo|skipIf|runIf|fails)\b|\bx(?:it|describe)\s*\(/g;
  const perFile = {};
  for (const file of testFiles()) {
    const n = stripJsComments(readRepoFile(file)).match(re)?.length ?? 0;
    if (n > 0) perFile[file] = n;
  }
  ceilingRatchet('disabled-tests', 'Tests désactivés', perFile, { hint: 'réparer le test au lieu de le désactiver ; installer la dépendance manquante en CI' });
});
