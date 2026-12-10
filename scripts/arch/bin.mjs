// Localise un exécutable installé par le gestionnaire de paquets (dossier du projet d'abord, puis racine du dépôt).
import fs from 'node:fs';
import path from 'node:path';

import { REPO_ROOT } from './repo.mjs';

/**
 * @param {string} name ex. 'tsc', 'oxlint', 'stryker'
 * @param {string} [project] dossier relatif au dépôt
 * @returns {string}
 */
export function localBin(name, project = '.') {
  const file = process.platform === 'win32' ? `${name}.cmd` : name;
  const candidates = [path.join(REPO_ROOT, project, 'node_modules', '.bin', file), path.join(REPO_ROOT, 'node_modules', '.bin', file)];
  const found = candidates.find((c) => fs.existsSync(c));
  if (!found) throw new Error(`${name} introuvable (${candidates.join(', ')}) : lancer pnpm install à la racine.`);
  return found;
}
