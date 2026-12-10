// Mode mise à jour des cliquets, après remboursement de dette (retirer des entrées) ou création d'un nouveau cliquet.
// Usage : pnpm check:arch:update   (équivaut à ARCH_UPDATE_BASELINES=1 node --test --test-concurrency=1 scripts/arch/*.test.mjs)
// En PR, ratchet-shrink-only.mjs refuse toute entrée ajoutée : ce mode ne sert pas à « autoriser » une nouvelle dette.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.test.mjs')).map((f) => path.join(dir, f));
const run = spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...files], {
  stdio: 'inherit',
  env: { ...process.env, ARCH_UPDATE_BASELINES: '1' },
});
process.exit(run.status ?? 1);
