// Concept 6 — CQRS + monolithe modulaire : une lecture n'écrit jamais.
// - méthodes nommées comme des requêtes (get*, list*, find*, count*, has*, load*, read*, search*, is*) : ni SQL d'écriture
//   ni appel de commande (this.create*, this.update*, this.delete*, this.save*, this.set*, this.record*, this.mark*…) ;
// - routes GET : ni SQL d'écriture ni appel de commande.
// Une lecture qui doit écrire (compteur, cache) se renomme en commande et passe en POST.
// Le monolithe modulaire est tenu par le concept 1 (carte des domaines, aucun cycle).
import test from 'node:test';

import { findQueriesThatWrite } from './helpers.mjs';
import { listRatchet, readRepoFile, sourceFiles } from './repo.mjs';

test('concept 6 (CQRS) : les requêtes et les routes GET n’écrivent pas', () => {
  const violations = [];
  for (const file of sourceFiles()) {
    for (const unit of findQueriesThatWrite(readRepoFile(file))) violations.push(`${file} :: ${unit}`);
  }
  listRatchet('cqrs-queries-that-write', 'Lectures qui écrivent (renommer en commande ou séparer lecture et écriture)', violations);
});
