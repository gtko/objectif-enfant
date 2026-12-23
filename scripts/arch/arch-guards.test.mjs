// Gardes d'hygiène, actives dès le premier commit :
// - actions GitHub épinglées par SHA complet (une étiquette peut être déplacée par un attaquant) ;
// - variables d'environnement lues à un seul endroit par application (le Worker reçoit les siennes en bindings) ;
// - noms de fichiers distincts sans regarder les majuscules (Windows, d'où part la mise en ligne, confond Shop.tsx et shop.ts) ;
// - clés de stockage local préfixées « oe. » (pas de collision, purge facile).
import test from 'node:test';

import { assertExactRatchet, extractLocalStorageKeys, findUnpinnedWorkflowActions, hasProcessEnvUsage, stripJsCommentsAndStrings, walkFiles } from './helpers.mjs';
import { REPO_ROOT, listRatchet, readRepoFile, sourceFiles } from './repo.mjs';

export const STORAGE_PREFIX = 'oe.';
// Seul fichier autorisé à lire l'environnement : l'adaptateur réseau du web (import.meta.env.VITE_API_URL).
// L'API n'en lit aucun : le Worker reçoit ses ressources en bindings (Env), passés par la composition.
const ENV_READERS = new Set(['apps/web/src/data/api.ts']);

test('hygiène : actions GitHub épinglées par SHA de 40 caractères', () => {
  const violations = [];
  for (const wf of walkFiles(REPO_ROOT, '.github/workflows', { extensions: ['.yml', '.yaml'] })) {
    for (const hit of findUnpinnedWorkflowActions(readRepoFile(wf))) violations.push(`${wf}:${hit.line} :: ${hit.ref}`);
  }
  assertExactRatchet({ label: 'Actions GitHub non épinglées par SHA (remplacer @vX par @<sha> # vX)', actual: violations, baseline: [] });
});

test('hygiène : process.env et import.meta.env lus à un seul endroit par application', () => {
  const violations = sourceFiles().filter((f) => {
    if (ENV_READERS.has(f)) return false;
    const src = readRepoFile(f);
    return hasProcessEnvUsage(src) || /\bimport\.meta\.env\b/.test(stripJsCommentsAndStrings(src));
  });
  listRatchet('env-outside-config', `Environnement lu hors de ${[...ENV_READERS].join(', ')}`, violations);
});

test(`hygiène : clés de stockage local préfixées « ${STORAGE_PREFIX} »`, () => {
  const violations = [];
  for (const file of sourceFiles()) {
    for (const key of extractLocalStorageKeys(readRepoFile(file))) {
      if (!key.startsWith(STORAGE_PREFIX)) violations.push(`${file} :: ${key}`);
    }
  }
  listRatchet('storage-keys-without-prefix', `Clés localStorage sans le préfixe ${STORAGE_PREFIX}`, violations);
});

test('hygiène : deux fichiers sources ne diffèrent jamais que par la majuscule', () => {
  const seen = new Map(), violations = [];
  for (const f of sourceFiles()) {
    const stem = f.replace(/\.[^./]+$/, ''), twin = seen.get(stem.toLowerCase());
    if (twin && twin !== stem) violations.push(`${twin} / ${stem}`);
    seen.set(stem.toLowerCase(), stem);
  }
  assertExactRatchet({ label: 'Noms confondus par Windows (renommer un des deux fichiers)', actual: violations, baseline: [] });
});
