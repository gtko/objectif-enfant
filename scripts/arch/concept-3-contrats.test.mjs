// Concept 3 — Design by Contract : tout le code est en TypeScript, et les types sont des contrats vérifiés.
// tsconfig.strict.json de chaque projet : strict, noUncheckedIndexedAccess, noImplicitReturns, noFallthroughCasesInSwitch,
// noImplicitOverride. Plafond d'erreurs par fichier (« strict-type-errors ») ; un nouveau fichier compile à zéro.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { localBin } from './bin.mjs';
import { REPO_ROOT, STRICT_PROJECTS, ceilingRatchet, listRatchet, sourceFiles } from './repo.mjs';

test('concept 3 (contrats) : aucun fichier source JavaScript (écrire en TypeScript)', () => {
  listRatchet('js-source-files', 'Fichiers source .js (écrire en .ts)', sourceFiles().filter((f) => /\.[cm]?jsx?$/.test(f)));
});

const REQUIRED_FLAGS = ['strict', 'noUncheckedIndexedAccess', 'noImplicitReturns', 'noFallthroughCasesInSwitch', 'noImplicitOverride'];

test('concept 3 (contrats) : chaque projet a un tsconfig.strict.json avec les options durcies', () => {
  const problems = [];
  for (const project of STRICT_PROJECTS) {
    const file = path.join(REPO_ROOT, project, 'tsconfig.strict.json');
    if (!fs.existsSync(file)) {
      problems.push(`${project}/tsconfig.strict.json absent`);
      continue;
    }
    const options = JSON.parse(fs.readFileSync(file, 'utf8')).compilerOptions ?? {};
    for (const flag of REQUIRED_FLAGS) if (options[flag] !== true) problems.push(`${project}/tsconfig.strict.json : ${flag} doit valoir true`);
  }
  if (problems.length) throw new Error(problems.join('\n'));
});

test('concept 3 (contrats) : erreurs TypeScript en mode durci, par fichier, en baisse seulement', () => {
  const perFile = {};
  const lines = [];
  for (const project of STRICT_PROJECTS) {
    const cwd = path.join(REPO_ROOT, project);
    const out = spawnSync(localBin('tsc', project), ['-p', 'tsconfig.strict.json', '--noEmit', '--pretty', 'false'], {
      cwd,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      shell: process.platform === 'win32',
    });
    for (const line of `${out.stdout}${out.stderr}`.split('\n')) {
      const m = /^(.+?)\(\d+,\d+\): error TS\d+/.exec(line);
      if (!m) continue;
      const file = path.posix.normalize(`${project}/${m[1].replace(/\\/g, '/')}`);
      perFile[file] = (perFile[file] ?? 0) + 1;
      lines.push(`${project}/${line}`);
    }
    if (out.status !== 0 && lines.length === 0) throw new Error(`tsc a échoué dans ${project} :\n${out.stdout}${out.stderr}`);
  }
  try {
    ceilingRatchet('strict-type-errors', 'Erreurs TypeScript en mode durci (par fichier)', perFile, { hint: 'typer correctement' });
  } catch (err) {
    err.message += `\n\nErreurs :\n${lines.join('\n')}`;
    throw err;
  }
});
