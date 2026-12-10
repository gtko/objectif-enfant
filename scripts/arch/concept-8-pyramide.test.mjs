// Concept 8 — Pyramide de tests : beaucoup d'unitaires, des tests d'intégration, quelques parcours e2e.
// - forme : unitaires > intégration > étapes e2e ;
// - planchers (« floors ») : aucun des trois étages ne peut perdre de tests.
// Intégration : *.integration.test.ts ou test/integration/ (runtime Workers réel, D1 en mémoire).
// E2e : chaque check('…') des fichiers .mjs de e2e/ (vrai Worker local + build de production du web, Chromium headless,
// aucun réseau externe).
import assert from 'node:assert/strict';
import test from 'node:test';

import { walkFiles } from './helpers.mjs';
import { E2E_DIR, REPO_ROOT, floorRatchet, isIntegrationTest, readRepoFile, testFiles } from './repo.mjs';

export function pyramid() {
  const tests = testFiles().filter((f) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(f));
  const integration = tests.filter(isIntegrationTest).length;
  const unit = tests.length - integration;
  const e2e = walkFiles(REPO_ROOT, E2E_DIR, { extensions: ['.mjs'] })
    .map((f) => readRepoFile(f).match(/\bcheck\(\s*["'`]/g)?.length ?? 0)
    .reduce((a, b) => a + b, 0);
  return { unit, integration, e2e };
}

test('concept 8 (pyramide) : unitaires > intégration > e2e, et aucun étage ne perd de tests', () => {
  const { unit, integration, e2e } = pyramid();
  assert.ok(e2e > 0 && integration > e2e && unit > integration, `pyramide inversée ou incomplète : ${unit} unitaires, ${integration} intégration, ${e2e} étapes e2e`);
  floorRatchet('unit-test-files', unit, 'Fichiers de tests unitaires');
  floorRatchet('integration-test-files', integration, "Fichiers de tests d'intégration");
  floorRatchet('e2e-steps', e2e, 'Étapes e2e');
});
