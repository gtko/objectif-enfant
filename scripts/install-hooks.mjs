// Installe le hook pre-commit (.githooks/) : lancé par « prepare » à chaque pnpm install, sous Windows comme sous Unix.
// Hors d'un dépôt git (archive, image Docker), il ne fait rien et n'échoue pas.
import { spawnSync } from 'node:child_process';

const run = spawnSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' });
if (run.status !== 0) console.log('prepare : pas de dépôt git, hook pre-commit non installé.');
