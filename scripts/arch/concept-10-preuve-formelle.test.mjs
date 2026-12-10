// Concept 10 — Preuve formelle : chaque modèle TLA+ de spec/<nom>/ a sa configuration TLC (<Nom>.cfg, vérifiée en CI par
// formal-check.mjs) et un test de conformité marqué « @spec <Nom> » qui rejoue ses actions et ses invariants sur le vrai
// code. Au moins un modèle ; le nombre de modèles et d'invariants prouvés ne baisse pas.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { REPO_ROOT, SPEC_ROOT, floorRatchet, readRepoFile, testFiles } from './repo.mjs';

export function specs() {
  const root = path.join(REPO_ROOT, SPEC_ROOT);
  if (!fs.existsSync(root)) return [];
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) =>
      fs
        .readdirSync(path.join(root, d.name))
        .filter((f) => f.endsWith('.tla') && !f.startsWith('MC'))
        .map((f) => ({ dir: `${SPEC_ROOT}/${d.name}`, name: f.slice(0, -4) })),
    );
}

/** Invariants listés dans un .cfg (bloc INVARIANT / INVARIANTS). @param {string} cfg */
export function countInvariants(cfg) {
  let n = 0;
  for (const m of cfg.matchAll(/^INVARIANTS?\b([\s\S]*?)(?=^[A-Z_]+\b|$(?![\s\S]))/gm)) {
    n += m[1].split(/\s+/).filter((w) => /^[A-Za-z]\w*$/.test(w)).length;
  }
  return n;
}

test('concept 10 (preuve formelle) : chaque modèle TLA+ a sa config TLC et un test de conformité', () => {
  const conformance = testFiles().map((f) => readRepoFile(f));
  const all = specs();
  const problems = all.length === 0 ? [`aucun modèle TLA+ dans ${SPEC_ROOT}/`] : [];
  let invariants = 0;
  for (const { dir, name } of all) {
    const cfg = path.join(REPO_ROOT, dir, `${name}.cfg`);
    if (!fs.existsSync(cfg)) problems.push(`${dir}/${name}.tla : pas de ${name}.cfg`);
    else invariants += countInvariants(fs.readFileSync(cfg, 'utf8'));
    if (!conformance.some((src) => new RegExp(`@spec\\s+${name}\\b`).test(src))) problems.push(`${dir}/${name}.tla : aucun test « @spec ${name} »`);
  }
  assert.deepEqual(problems, [], problems.join('\n'));
  floorRatchet('formal-models', all.length, 'Modèles formels TLA+');
  floorRatchet('formal-invariants', invariants, 'Invariants prouvés par TLC');
});
