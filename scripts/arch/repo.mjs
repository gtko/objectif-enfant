// Outils communs aux gardes d'architecture : carte du dépôt, périmètre du code source, cliquets.
// Mise à jour des listes d'exceptions (uniquement pour RETIRER des entrées obsolètes ou créer un nouveau cliquet) :
//   ARCH_UPDATE_BASELINES=1 node --test --test-concurrency=1 scripts/arch/*.test.mjs
// En PR, ratchet-shrink-only.mjs refuse toute entrée ajoutée, tout plafond relevé et tout plancher baissé.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertExactRatchet, walkFiles } from './helpers.mjs';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const JS_TS_EXTS = ['.ts', '.tsx', '.js', '.jsx', '.mts', '.mjs', '.cts', '.cjs'];
export const BASELINES_FILE = 'scripts/arch/baselines.json';
const BASELINES_PATH = path.join(REPO_ROOT, BASELINES_FILE);
const UPDATE = process.env.ARCH_UPDATE_BASELINES === '1';

// ---------------------------------------------------------------------------------------------------------------
// Carte du dépôt (validée avec le propriétaire du projet) : un seul endroit à modifier si l'organisation change.
// ---------------------------------------------------------------------------------------------------------------

/** Packages du monorepo : aucun ne lit les fichiers d'un autre par chemin relatif (concept 1). */
export const PACKAGES = ['packages/core', 'apps/api', 'apps/web', 'apps/tauri'];

/** Contextes délimités : un domaine = premier dossier sous src/ (concept 1). */
export const BOUNDED_CONTEXTS = [
  { name: 'core', root: 'packages/core/src' },
  { name: 'api', root: 'apps/api/src' },
  { name: 'web', root: 'apps/web/src' },
];

/** Projets TypeScript vérifiés en mode durci (concept 3) : chacun a un tsconfig.strict.json. */
export const STRICT_PROJECTS = ['packages/core', 'apps/api', 'apps/web'];

/**
 * Zones « cœur pur » (concepts 5 et 9) : tout packages/core, et tout fichier core.ts / *-core.ts / *Core.ts ailleurs.
 * @param {string} file
 */
export const isCoreFile = (file) => file.startsWith('packages/core/src/') || /(^|\/|-)core\.tsx?$|Core\.tsx?$/.test(file);

/**
 * Adaptateurs de l'API (concept 4) : seuls endroits où l'on parle au réseau, à D1/R2, à l'environnement, au framework HTTP.
 * @param {string} file
 */
export const isApiAdapter = (file) =>
  /^apps\/api\/src\/(platform|http)\//.test(file) ||
  /^apps\/api\/src\/[^/]+\.ts$/.test(file) || // racine de src/ : composition (worker.ts, app.ts…)
  /(^|[/-])routes?\.ts$|(^|[/-])middleware\.ts$/.test(file);

/** Adaptateurs du web (concept 4) : seul src/data/ appelle le réseau. */
export const WEB_NETWORK_DIRS = ['apps/web/src/data/'];

/** Couche interface du web (composants et écrans React) : la logique (data/, et tout autre domaine) ne l'importe pas (concept 4). */
export const WEB_UI_DIRS = ['apps/web/src/ui/', 'apps/web/src/pages/'];

/** Modèles TLA+ (concept 10) : spec/<nom>/<Nom>.tla + <Nom>.cfg. */
export const SPEC_ROOT = 'spec';

/** Parcours e2e (concept 8) : chaque appel check('…') d'un fichier .mjs de ce dossier est une étape. */
export const E2E_DIR = 'e2e';

// ---------------------------------------------------------------------------------------------------------------

const TEST_FILE_RE = /\.(test|spec)\.[cm]?[jt]sx?$/;
export const isTestSide = (file) => TEST_FILE_RE.test(file) || /(^|\/)(tests?|__tests__|__mocks__)\//.test(file);
export const isDeclaration = (file) => /\.d\.[cm]?ts$/.test(file);
/** Test d'intégration : runtime réel (Workers + D1 en mémoire). Nommé *.integration.test.ts ou rangé sous test/integration/. */
export const isIntegrationTest = (file) => /\.integration\.test\.[cm]?[jt]sx?$/.test(file) || /(^|\/)tests?\/integration\//.test(file);

const SOURCE_ROOTS = BOUNDED_CONTEXTS.map((c) => c.root);
export { SOURCE_ROOTS };

const fileCache = new Map();

/** @param {string} relPath */
export function readRepoFile(relPath) {
  let content = fileCache.get(relPath);
  if (content === undefined) {
    content = fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
    fileCache.set(relPath, content);
  }
  return content;
}

export function loadBaselines() {
  return JSON.parse(fs.readFileSync(BASELINES_PATH, 'utf8'));
}

/** @param {string} key @param {unknown} value */
function writeBaseline(key, value) {
  const all = loadBaselines();
  all[key] = value;
  const sorted = Object.fromEntries(Object.keys(all).sort().map((k) => [k, all[k]]));
  fs.writeFileSync(BASELINES_PATH, `${JSON.stringify(sorted, null, 2)}\n`);
}

/**
 * Cliquet exact sur une liste : aucune nouvelle entrée, et toute entrée qui ne se reproduit plus doit être retirée.
 * @param {string} key clé dans baselines.json
 * @param {string} label message d'erreur
 * @param {Iterable<string>} actual
 */
export function listRatchet(key, label, actual) {
  const sorted = [...new Set(actual)].sort();
  if (UPDATE) return writeBaseline(key, sorted);
  assertExactRatchet({ label, actual: sorted, baseline: loadBaselines()[key] ?? [] });
}

/**
 * Cliquet à plafonds : chaque entrée a une valeur (taille, nombre d'erreurs…) qui ne peut pas monter.
 * Une entrée absente de la base doit valoir au plus `max` ; une entrée revenue sous `max` doit être retirée.
 * @param {string} key
 * @param {string} label
 * @param {Record<string, number>} actual
 * @param {{ max?: number, hint?: string }} [opts]
 */
export function ceilingRatchet(key, label, actual, { max = 0, hint = '' } = {}) {
  const over = Object.fromEntries(Object.entries(actual).filter(([, v]) => v > max).sort(([a], [b]) => a.localeCompare(b)));
  if (UPDATE) return writeBaseline(key, over);
  const ceilings = loadBaselines()[key] ?? {};
  const problems = [];
  for (const [item, value] of Object.entries(over)) {
    const ceiling = ceilings[item];
    if (ceiling === undefined) problems.push(`+ ${item} : ${value} (max ${max})${hint ? ` — ${hint}` : ''}`);
    else if (value > ceiling) problems.push(`+ ${item} : ${value}, plafond ${ceiling} — ne doit plus augmenter${hint ? ` (${hint})` : ''}`);
  }
  for (const item of Object.keys(ceilings)) {
    if (!(item in over)) problems.push(`- ${item} : revenu à ${actual[item] ?? 0} (≤ ${max}), retirer l'entrée de ${BASELINES_FILE}`);
  }
  assert.deepEqual(problems, [], `${label} :\n${problems.join('\n')}`);
}

let sourceCache = null;
/** Code source (hors tests, déclarations) de tous les contextes délimités. */
export function sourceFiles() {
  sourceCache ??= SOURCE_ROOTS.flatMap((root) => walkFiles(REPO_ROOT, root, { extensions: JS_TS_EXTS })).filter(
    (f) => !isTestSide(f) && !isDeclaration(f),
  );
  return sourceCache;
}

let allCache = null;
/** Tous les fichiers JS/TS des packages (sources et tests), pour résoudre les imports des tests. */
export function packageFiles() {
  allCache ??= PACKAGES.flatMap((root) => walkFiles(REPO_ROOT, root, { extensions: JS_TS_EXTS }));
  return allCache;
}

let testCache = null;
export function testFiles() {
  testCache ??= packageFiles().filter(isTestSide);
  return testCache;
}

/**
 * Plancher : une mesure (nombre de tests, de propriétés, de modèles…) ne peut pas descendre sous sa valeur
 * enregistrée dans baselines.json (« floors »). En mode mise à jour, le plancher monte à la valeur actuelle.
 * @param {string} name
 * @param {number} actual
 * @param {string} label
 */
export function floorRatchet(name, actual, label) {
  const floors = loadBaselines().floors ?? {};
  if (UPDATE) return writeBaseline('floors', { ...floors, [name]: Math.max(actual, floors[name] ?? 0) });
  const floor = floors[name] ?? 0;
  assert.ok(actual >= floor, `${label} : ${actual} < plancher ${floor} (on ne retire pas de tests)`);
}
