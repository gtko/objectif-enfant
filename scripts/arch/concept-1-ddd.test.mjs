// Concept 1 — DDD : chaque domaine (premier dossier sous src/) a des dépendances explicites.
// - La carte des flèches autorisées entre domaines est figée (« domain-dependencies ») : une nouvelle flèche échoue,
//   une flèche disparue doit être retirée de la carte.
// - Aucun cycle entre domaines (Tarjan, « inter-domain-scc »).
// - Aucun package ne lit les fichiers d'un autre par chemin relatif : passer par le nom du package (@objectif-enfant/core).
// Les fichiers à la racine de src/ (points d'entrée, composition) importent ce qu'ils veulent.
import test from 'node:test';

import { contextGraphs } from './graph.mjs';
import { extractStaticImports, findInterDomainSCCs } from './helpers.mjs';
import { PACKAGES, listRatchet, readRepoFile, sourceFiles } from './repo.mjs';

test('concept 1 (DDD) : les dépendances entre domaines suivent la carte figée', () => {
  const edges = new Set();
  for (const { name, graph, domainOf: dom } of contextGraphs()) {
    for (const [file, targets] of graph) {
      const from = dom(file);
      if (from === '<racine>') continue;
      for (const target of targets) {
        const to = dom(target);
        if (to !== from) edges.add(`${name}: ${from} -> ${to}`);
      }
    }
  }
  listRatchet('domain-dependencies', 'Dépendances entre domaines (nouvelle flèche interdite : passer par un domaine déjà autorisé ou revoir le découpage)', edges);
});

test('concept 1 (DDD) : aucun cycle entre domaines (Tarjan)', () => {
  const cycles = contextGraphs().flatMap(({ name, graph, domainOf: dom }) =>
    findInterDomainSCCs(graph, dom).map((s) => `${name}: ${s.signature}`),
  );
  listRatchet('inter-domain-scc', 'Cycles entre domaines (casser le cycle : extraire la partie commune ou inverser une dépendance)', cycles);
});

test('concept 1 (DDD) : aucun import relatif d’un package vers un autre', () => {
  const ownerOf = (file) => PACKAGES.find((p) => file === p || file.startsWith(`${p}/`));
  const violations = [];
  for (const file of sourceFiles()) {
    const owner = ownerOf(file);
    for (const spec of extractStaticImports(readRepoFile(file))) {
      if (!spec.startsWith('.')) continue;
      const target = new URL(spec, `file:///${file}`).pathname.slice(1);
      if (ownerOf(target) !== owner) violations.push(`${file} -> ${spec}`);
    }
  }
  listRatchet('cross-package-relative-imports', 'Imports relatifs entre packages (importer par nom de package)', violations);
});
