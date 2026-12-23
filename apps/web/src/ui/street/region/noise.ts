/** Hasard et bruit toujours pareils : l'île est la même pour tout le monde. */

export function dice(seed: number): () => number {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
/** Un nombre fixe entre 0 et 1 pour chaque case entière. */
export function hash(x: number, y: number, salt = 0): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(salt, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const smooth = (t: number): number => t * t * (3 - 2 * t);
/** Bruit doux de -1 à 1, une bosse par unité. `wrap` : répétition, pour les textures qui se raccordent. */
export function noise(x: number, y: number, salt = 0, wrap = 0): number {
  const ix = Math.floor(x), iy = Math.floor(y), u = smooth(x - ix), v = smooth(y - iy);
  const at = (dx: number, dy: number): number => (wrap ? hash((((ix + dx) % wrap) + wrap) % wrap, (((iy + dy) % wrap) + wrap) % wrap, salt) : hash(ix + dx, iy + dy, salt));
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * u, low = at(0, 1) + (at(1, 1) - at(0, 1)) * u;
  return (top + (low - top) * v) * 2 - 1;
}
export const step01 = (from: number, to: number, v: number): number => smooth(Math.min(1, Math.max(0, (v - from) / (to - from))));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
