// Graphe des imports relatifs de chaque contexte délimité (concepts 1 et 4). Un domaine = premier dossier sous src/.
import { extractStaticImports, resolveRelativeImport, walkFiles } from './helpers.mjs';
import { BOUNDED_CONTEXTS, JS_TS_EXTS, REPO_ROOT, isTestSide, readRepoFile } from './repo.mjs';

/** @param {string} file @param {string} root */
function domainOf(file, root) {
  const parts = file.slice(root.length + 1).split('/');
  return parts.length > 1 ? parts[0] : '<racine>';
}

let graphCache = null;
/** Graphe des imports relatifs (hors tests) de chaque contexte délimité. */
export function contextGraphs() {
  graphCache ??= BOUNDED_CONTEXTS.map(({ name, root }) => {
    const files = walkFiles(REPO_ROOT, root, { extensions: JS_TS_EXTS }).filter((f) => !isTestSide(f));
    const fileSet = new Set(files);
    const graph = new Map();
    for (const file of files) {
      const targets = new Set();
      for (const spec of extractStaticImports(readRepoFile(file))) {
        const target = resolveRelativeImport(file, spec, fileSet);
        if (target) targets.add(target);
      }
      graph.set(file, targets);
    }
    return { name, root, graph, domainOf: (f) => domainOf(f, root) };
  });
  return graphCache;
}

