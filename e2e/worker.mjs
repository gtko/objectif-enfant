// Démarre le vrai Worker en local (wrangler dev, Miniflare) avec une base D1 neuve dans un dossier temporaire et le
// build de production du web (apps/web/dist) servi par le binding ASSETS. Aucun réseau externe.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** @param {string} root racine du dépôt @param {number} port */
export async function startWorker(root, port) {
  const api = join(root, 'apps', 'api');
  const wrangler = join(api, 'node_modules', '.bin', process.platform === 'win32' ? 'wrangler.cmd' : 'wrangler');
  const state = mkdtempSync(join(tmpdir(), 'oe-e2e-'));
  const opts = { cwd: api, shell: process.platform === 'win32', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } };
  const migrate = spawnSync(wrangler, ['d1', 'migrations', 'apply', 'objectif-enfant-db', '--local', '--persist-to', state], { ...opts, encoding: 'utf8' });
  if (migrate.status !== 0) throw new Error(`migrations D1 : ${migrate.stdout}${migrate.stderr}`);
  const child = spawn(wrangler, ['dev', '--local', '--ip', '127.0.0.1', '--port', String(port), '--persist-to', state, '--show-interactive-dev-session=false'], {
    ...opts,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(`${base}/api/health`)).ok) break;
    } catch {
      /* pas encore prêt */
    }
    if (child.exitCode !== null) throw new Error(`wrangler dev s'est arrêté :\n${log}`);
    await new Promise((r) => setTimeout(r, 500));
    if (i === 119) throw new Error(`wrangler dev ne répond pas :\n${log}`);
  }
  return {
    base,
    stop() {
      child.kill('SIGTERM');
      rmSync(state, { recursive: true, force: true });
    },
  };
}
