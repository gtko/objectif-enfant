// e2e des parcours clés (concept 8, pyramide de tests) : vrai Worker local (wrangler dev, D1 neuve) qui sert le build de
// production du web, piloté dans Chromium headless. Parcours : un parent crée l'espace famille → ajoute un enfant →
// retire un point pour une règle → la tablette de l'enfant s'appaire et voit ses 49 points.
// Aucun réseau externe : seule l'origine du Worker local est autorisée.
//
// Usage : pnpm --filter web build && pnpm e2e   (CHROME_PATH pour choisir le navigateur, sinon Chrome du système)
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

import { startWorker } from './worker.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8799;
const STEP_TIMEOUT_MS = 15_000;
/** La tablette dessine « Aventure » et « Héros » en 3D ; sans carte graphique (CI), préparer la scène bloque la page plus de 10 s. */
const TABLET_TIMEOUT_MS = 45_000;
const CHROME = process.env.CHROME_PATH ?? ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync);

if (!existsSync(join(root, 'apps', 'web', 'dist', 'index.html'))) {
  console.error('apps/web/dist/index.html absent : lancer `pnpm --filter web build` avant les parcours e2e.');
  process.exit(2);
}

const failures = [];
let step = 0;
async function check(name, fn) {
  step++;
  try {
    await fn();
    console.log(`OK   ${step}. ${name}`);
  } catch (err) {
    console.log(`FAIL ${step}. ${name} : ${err.message.split('\n')[0]}`);
    failures.push(name);
    throw err;
  }
}

/** Contexte isolé (un appareil) qui bloque toute requête hors du Worker local. */
async function device(browser, base, viewport, timeout = STEP_TIMEOUT_MS) {
  const ctx = await browser.newContext({ viewport, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
  ctx.setDefaultTimeout(timeout);
  await ctx.route('**/*', (route) => (route.request().url().startsWith(base) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  return ctx.newPage();
}

const server = await startWorker(root, PORT);
let browser;
try {
  browser = await chromium.launch({ headless: true, ...(CHROME ? { executablePath: CHROME } : {}) });
  const parent = await device(browser, server.base, { width: 412, height: 915 });
  let code = '';
  let tablet;
  /** Ouvre un onglet de la tablette (elle démarre sur « Aventure »). */
  const kidTab = (name) => tablet.getByRole('navigation', { name: 'Navigation enfant' }).getByRole('button', { name, exact: true }).click();

  await check('un parent crée l’espace famille', async () => {
    await parent.goto(server.base);
    await parent.getByText('Je suis un parent').click();
    await parent.getByRole('button', { name: 'Pas encore de compte ?' }).click();
    await parent.getByLabel('Ton prénom').fill('Papa');
    await parent.getByLabel('E-mail').fill('papa@exemple.fr');
    await parent.getByLabel('Mot de passe').fill('motdepasse');
    await parent.getByLabel('Confirmation').fill('motdepasse');
    await parent.getByRole('button', { name: 'Créer mon compte' }).click();
    await parent.getByRole('button', { name: /Ajouter un enfant/ }).waitFor();
  });

  await check('il ajoute un enfant et ouvre sa fiche', async () => {
    await parent.getByRole('button', { name: /Ajouter un enfant/ }).click();
    await parent.getByLabel('Prénom').fill('Léo');
    await parent.getByRole('button', { name: 'Ajouter', exact: true }).click();
    await parent.getByRole('heading', { name: 'Léo' }).click();
    await parent.getByRole('heading', { name: /Règle pas respectée/ }).waitFor();
  });

  await check('un appui sur une règle retire 1 point', async () => {
    await parent.locator('button.tap.rule').filter({ hasText: 'Chambre pas rangée' }).click();
    await parent.getByText('49', { exact: false }).first().waitFor();
    await parent.getByRole('button', { name: /Connecter sa tablette/ }).click();
    const big = parent.locator('.big-number');
    await big.filter({ hasText: /^\d{6}$/ }).waitFor();
    code = (await big.textContent())?.trim() ?? '';
  });

  await check('la tablette de l’enfant s’appaire et voit ses 49 points', async () => {
    tablet = await device(browser, server.base, { width: 1024, height: 768 }, TABLET_TIMEOUT_MS);
    await tablet.goto(server.base);
    await tablet.getByText('Je suis un enfant').click();
    await tablet.getByPlaceholder('••••••').fill(code);
    await tablet.getByRole('button', { name: "C'est parti !" }).click();
    await tablet.getByRole('heading', { name: 'Léo !' }).waitFor();
    await kidTab('Moi');
    await tablet.getByLabel('49 sur 50').waitFor();
  });

  await check('la famille passe à 10 points par jour et le parent valide la journée', async () => {
    parent.on('dialog', (dialog) => dialog.accept());
    const nav = parent.getByRole('navigation', { name: 'Navigation principale' });
    await parent.getByRole('button', { name: 'Fermer' }).click();
    await nav.getByRole('button', { name: 'Réglages' }).click();
    await parent.getByLabel('Les points se gagnent').selectOption('day');
    await parent.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await parent.getByText('Réglages enregistrés, bilan fait pour 1 enfant(s)').waitFor();
    await nav.getByRole('button', { name: 'Enfants' }).click();
    await parent.getByRole('button', { name: 'Valider la journée' }).click();
    await parent.getByText('Journée validée : Léo +10').waitFor();
    await parent.getByText('Journée validée, à demain !').waitFor();
    await tablet.reload();
    await kidTab('Moi');
    await tablet.getByLabel('10 sur 10').waitFor();
    await tablet.getByLabel('Ma cagnotte : 59 points').waitFor();
  });
  await check('le parent rouvre la journée et la valide de nouveau', async () => {
    await parent.getByRole('button', { name: 'Rouvrir la journée' }).click();
    await parent.getByText('Journée rouverte').waitFor();
    await parent.getByRole('button', { name: 'Valider la journée' }).click();
    await parent.getByText('Journée validée : Léo +10').waitFor();
    await tablet.reload();
    await tablet.getByLabel('Ma cagnotte : 59 points').waitFor();
  });
  await check('l’enfant choisit son héros, le nourrit et gagne son premier combat', async () => {
    await kidTab('Héros');
    await tablet.getByRole('radio', { name: /Ninja/ }).click();
    await tablet.getByLabel('Son nom').fill('Kaze');
    await tablet.getByRole('button', { name: "Commencer l'aventure" }).click();
    await tablet.getByRole('button', { name: 'Donner à manger' }).click();
    await tablet.getByRole('meter', { name: 'Repas' }).getByText(/8[45] %/).waitFor();
    await tablet.getByRole('button', { name: 'Combattre' }).click();
    const attack = tablet.getByRole('button', { name: 'Attaquer !' });
    for (let i = 0; i < 18 && (await attack.isEnabled()); i++) await attack.click();
    await tablet.getByText('1 monstre battu', { exact: false }).waitFor();
    await tablet.getByLabel('Ma cagnotte : 59 points').waitFor();
  });
} finally {
  await browser?.close();
  server.stop();
}
if (failures.length > 0) process.exit(1);
console.log('Parcours e2e : tous verts.');
