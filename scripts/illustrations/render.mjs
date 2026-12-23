// Dessine les illustrations 3D de l'interface et les écrit dans apps/web/src/assets/art/*.webp (256 × 256, fond transparent).
// Usage : node scripts/illustrations/render.mjs [clé…]   (CHROME_PATH pour choisir le navigateur)
import { existsSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, '..', '..', 'apps', 'web');
const { createServer } = await import(pathToFileURL(createRequire(join(web, 'package.json')).resolve('vite')).href);
const CHROME = process.env.CHROME_PATH ?? ['/usr/bin/google-chrome', '/usr/bin/chromium', '/opt/pw-browsers/chromium'].find(existsSync);

const server = await createServer({
  root: web, configFile: false, logLevel: 'error',
  resolve: { alias: { three: join(web, 'node_modules', 'three') } },
  server: { port: 5198, fs: { allow: [join(here, '..', '..')] } },
});
await server.listen();
const browser = await chromium.launch({ headless: true, ...(CHROME ? { executablePath: CHROME } : {}) });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.route('**/atelier', (r) => r.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }));
  await page.goto('http://localhost:5198/atelier');
  const wanted = process.argv.slice(2);
  const keys = await page.evaluate(async (path) => Object.keys((window.art = await import(path)).MODELS), `/@fs${join(here, 'models.js')}`);
  for (const key of keys.filter((k) => wanted.length === 0 || wanted.includes(k))) {
    // Rendu en 1024, réduit en 256 : arêtes nettes sans crénelage.
    const url = await page.evaluate(async (name) => {
      const img = new Image();
      img.src = window.art.draw(name, 1024);
      await img.decode();
      const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, 256, 256);
      return c.toDataURL('image/webp', 0.9);
    }, key);
    writeFileSync(join(web, 'src', 'assets', 'art', `${key}.webp`), Buffer.from(url.split(',')[1], 'base64'));
    console.log(key);
  }
} finally {
  await browser.close();
  await server.close();
}
