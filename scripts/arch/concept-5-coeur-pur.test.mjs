// Concept 5 — Functional Core, Imperative Shell : le cœur est pur (mêmes entrées → mêmes sorties).
// Cœur : tout packages/core/src, et tout fichier core.ts / *-core.ts / *Core.ts ailleurs.
// Interdit dans le cœur : réseau, horloge, hasard, minuteries, console, process, stockage, DOM, modules node:,
// et imports de la coquille (platform/, http/, routes, data/, ui/, hono, react). L'heure et le hasard se passent en paramètre.
import test from 'node:test';

import { extractStaticImports, stripJsCommentsAndStrings } from './helpers.mjs';
import { isCoreFile, listRatchet, readRepoFile, sourceFiles } from './repo.mjs';

const EFFECTS = [
  ['réseau', /(?<![.\w])fetch\s*\(|\bWebSocket\b|\bXMLHttpRequest\b|\bEventSource\b/],
  ['horloge', /\bDate\.now\s*\(|\bnew\s+Date\s*\(\s*\)|\bperformance\.now\s*\(/],
  ['hasard', /\bMath\.random\s*\(|\bcrypto\.(getRandomValues|randomUUID)\s*\(/],
  ['minuterie', /(?<![.\w])(setTimeout|setInterval|setImmediate|queueMicrotask|requestAnimationFrame)\s*\(/],
  ['console', /(?<![.\w])console\./],
  ['process', /(?<![.\w])process\./],
  ['stockage', /\b(localStorage|sessionStorage|indexedDB|caches)\b/],
  ['DOM', /(?<![.\w])(document|window|navigator|location)\./],
];
const SHELL_IMPORT_RE = /^node:|^(hono|react|react-dom|@tauri-apps\/.*)$|^hono\/|(^|\/)(platform|http|data|ui)\/|-routes(\.[jt]s)?$/;

test('concept 5 (cœur pur) : aucun effet de bord dans le cœur', () => {
  const violations = [];
  for (const file of sourceFiles().filter(isCoreFile)) {
    const code = stripJsCommentsAndStrings(readRepoFile(file));
    for (const [name, re] of EFFECTS) if (re.test(code)) violations.push(`${file} :: ${name}`);
    for (const spec of extractStaticImports(readRepoFile(file))) {
      if (SHELL_IMPORT_RE.test(spec)) violations.push(`${file} :: import ${spec}`);
    }
  }
  listRatchet('pure-core-effects', 'Effets de bord dans le cœur pur (passer la dépendance en paramètre)', violations);
});
