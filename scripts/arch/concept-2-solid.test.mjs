// Concept 2 — SOLID (responsabilité unique) : des fichiers et des fonctions courts.
// Fonctions : ≤ 80 lignes, ≤ 4 paramètres, imbrication ≤ 4, complexité cyclomatique ≤ 15, callbacks imbriqués ≤ 4
// (règles dans solid.oxlintrc.json). Fichiers : ≤ 800 lignes.
// Plafond par fichier = nombre de fonctions hors limites aujourd'hui ; un nouveau fichier doit être à zéro.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';

import { localBin } from './bin.mjs';
import { countLines } from './helpers.mjs';
import { REPO_ROOT, SOURCE_ROOTS, ceilingRatchet, readRepoFile, sourceFiles } from './repo.mjs';

const MAX_FILE_LINES = 800;

test(`concept 2 (SOLID) : fichiers source ≤ ${MAX_FILE_LINES} lignes`, () => {
  const sizes = Object.fromEntries(sourceFiles().map((f) => [f, countLines(readRepoFile(f))]));
  ceilingRatchet('file-size-ceilings', 'Taille des fichiers', sizes, { max: MAX_FILE_LINES, hint: 'découper le fichier' });
});

test('concept 2 (SOLID) : taille et complexité des fonctions', () => {
  const out = spawnSync(localBin('oxlint'), ['-c', 'scripts/arch/solid.oxlintrc.json', '--format', 'json', ...SOURCE_ROOTS], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    shell: process.platform === 'win32',
  });
  if (!out.stdout) throw new Error(`oxlint n'a rien renvoyé : ${out.stderr}`);
  const { diagnostics } = JSON.parse(out.stdout);
  const perFile = {};
  for (const d of diagnostics) {
    const file = path.relative(REPO_ROOT, path.resolve(REPO_ROOT, d.filename)).replace(/\\/g, '/');
    perFile[file] = (perFile[file] ?? 0) + 1;
  }
  const detail = diagnostics.map((d) => `${d.filename}:${d.labels?.[0]?.span?.line ?? '?'} ${d.message}`).join('\n');
  try {
    ceilingRatchet('function-complexity-ceilings', 'Fonctions trop longues ou trop complexes (par fichier)', perFile, { hint: 'découper la fonction' });
  } catch (err) {
    err.message += `\n\nDétail oxlint :\n${detail}`;
    throw err;
  }
});
