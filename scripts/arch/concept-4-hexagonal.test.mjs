// Concept 4 — Architecture hexagonale : le métier au centre, l'infrastructure dans des adaptateurs nommés.
// API (apps/api/src) : réseau, D1, R2, framework HTTP (hono), types du runtime Workers et modules node: seulement dans
//   platform/, http/, les fichiers *-routes.ts / *-middleware.ts et la racine de src/ (composition : worker.ts…).
//   Le métier déclare des ports (interfaces) ; la composition y branche les adaptateurs.
// Web (apps/web/src) : réseau seulement sous data/ ; la logique n'importe pas l'interface (ui/, pages/).
// Partout : aucun module node: hors adaptateurs de l'API.
import test from 'node:test';

import { contextGraphs } from './graph.mjs';
import { extractStaticImports, hasNetworkCall, stripJsCommentsAndStrings } from './helpers.mjs';
import { WEB_NETWORK_DIRS, WEB_UI_DIRS, isApiAdapter, listRatchet, readRepoFile, sourceFiles } from './repo.mjs';

const isApi = (f) => f.startsWith('apps/api/src/');
const isWeb = (f) => f.startsWith('apps/web/src/');
const code = (f) => stripJsCommentsAndStrings(readRepoFile(f));
const imports = (f) => extractStaticImports(readRepoFile(f));

test('concept 4 (hexagonal) : API — réseau seulement dans les adaptateurs', () => {
  const violations = sourceFiles().filter((f) => isApi(f) && !isApiAdapter(f) && hasNetworkCall(code(f)));
  listRatchet('hexa-api-network', 'apps/api : appel réseau hors adaptateurs (platform/, http/, *-routes.ts)', violations);
});

test('concept 4 (hexagonal) : API — hono seulement dans la couche HTTP', () => {
  const violations = sourceFiles().filter((f) => isApi(f) && !isApiAdapter(f) && imports(f).some((s) => s === 'hono' || s.startsWith('hono/')));
  listRatchet('hexa-api-hono', 'apps/api : hono importé hors de la couche HTTP (*-routes.ts, *-middleware.ts, http/)', violations);
});

const RUNTIME_RE = /\b(D1Database|D1PreparedStatement|R2Bucket|R2Object|ScheduledController|ScheduledEvent|ExecutionContext|KVNamespace)\b|\.prepare\s*\(\s*[`'"]/;

test('concept 4 (hexagonal) : API — D1, R2 et runtime Workers seulement dans les adaptateurs', () => {
  const violations = sourceFiles().filter((f) => isApi(f) && !isApiAdapter(f) && RUNTIME_RE.test(code(f)));
  listRatchet('hexa-api-storage', 'apps/api : D1/R2/Workers utilisés hors platform/ (déclarer un port dans le domaine)', violations);
});

test('concept 4 (hexagonal) : modules node: seulement dans les adaptateurs de l’API', () => {
  const violations = sourceFiles().filter((f) => !(isApi(f) && isApiAdapter(f)) && imports(f).some((s) => s.startsWith('node:')));
  listRatchet('hexa-node-builtins', 'Modules node: hors adaptateurs', violations);
});

test('concept 4 (hexagonal) : web — réseau seulement sous data/', () => {
  const violations = sourceFiles().filter((f) => isWeb(f) && !WEB_NETWORK_DIRS.some((d) => f.startsWith(d)) && hasNetworkCall(code(f)));
  listRatchet('hexa-web-network', `apps/web : appel réseau hors ${WEB_NETWORK_DIRS.join(', ')}`, violations);
});

test('concept 4 (hexagonal) : web — la logique n’importe pas l’interface (ui/, pages/)', () => {
  const web = contextGraphs().find((c) => c.name === 'web');
  const violations = [];
  for (const [file, targets] of web?.graph ?? []) {
    const isUi = (f) => WEB_UI_DIRS.some((d) => f.startsWith(d));
    if (isUi(file) || web.domainOf(file) === '<racine>') continue;
    if ([...targets].some(isUi)) violations.push(file);
  }
  listRatchet('hexa-web-logic-imports-ui', 'apps/web : logique qui importe ui/ ou pages/ (inverser : l’interface importe la logique)', violations);
});
