/** Une pose, écrite comme une feuille de réglages : pour chaque os, trois angles. Les couches (marche, attaque, coup reçu…) s'ajoutent. */
import { mix } from "./motion";

/** Angles autour de x, y et z. x positif : penche vers l'avant. y positif : tourne à gauche. z positif : monte le côté gauche. */
export type Turn = [x: number, y: number, z: number];
/**
 * Le nom d'un os, ou l'une de ces lignes : « move » (décalage du corps), « whole » (hauteur, bascule sur le côté, demi-tour sur soi),
 * « shape » (étirement, largeur et taille en plus), « face » (paupières fermées, bouche ouverte), « paw-fl »… (décalage d'un pied).
 */
export type Sheet = Record<string, Turn>;

export function put(sheet: Sheet, name: string, [x, y, z]: Turn): void {
  const known = sheet[name];
  if (known) { known[0] += x; known[1] += y; known[2] += z; } else sheet[name] = [x, y, z];
}
/** Le même mouvement des deux côtés, en miroir. */
export function pair(sheet: Sheet, name: string, [x, y, z]: Turn): void {
  put(sheet, name.replace("*", "l"), [x, y, z]);
  put(sheet, name.replace("*", "r"), [x, -y, -z]);
}
const FLAT: Turn = [0, 0, 0];
/** Passe d'une pose à l'autre. */
export function between(from: Sheet, to: Sheet, t: number): Sheet {
  if (t >= 1) return to;
  const made: Sheet = {};
  for (const name of new Set([...Object.keys(from), ...Object.keys(to)])) { const a = from[name] ?? FLAT, b = to[name] ?? FLAT; made[name] = [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; }
  return made;
}
