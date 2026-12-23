/** Le sac : combien de chaque chose. L'album : ce qui a déjà été trouvé un jour, même vendu depuis. Règles pures. */
import { thingOf } from "./catalogue";

export type Bag = Readonly<Record<string, number>>;
/** Pour un poisson, le plus grand en centimètres ; pour une ressource, 1. */
export type Album = Readonly<Record<string, number>>;
/** Nombre d'objets que contient le sac de départ. */
export const ROOM = 60;

export const countOf = (bag: Bag, id: string): number => bag[id] ?? 0;
export const loadOf = (bag: Bag): number => Object.values(bag).reduce((sum, n) => sum + n, 0);
export const spaceOf = (bag: Bag, room = ROOM): number => Math.max(0, room - loadOf(bag));
const put = (bag: Bag, id: string, count: number): Bag => Object.fromEntries(Object.entries({ ...bag, [id]: count }).filter(([, n]) => n > 0));

/** Range une récolte ou un poisson ; ce qui dépasse la place est laissé. Un nom inconnu ne change rien. */
export function addTo(bag: Bag, id: string, count = 1, room = ROOM): Bag {
  const kept = Math.min(Math.max(0, count), spaceOf(bag, room));
  return thingOf(id) && kept > 0 ? put(bag, id, countOf(bag, id) + kept) : bag;
}
export const hasAll = (bag: Bag, needs: Bag): boolean => Object.entries(needs).every(([id, n]) => countOf(bag, id) >= n);
/** Donne tout ce qui est demandé, ou rien. */
export const giveAll = (bag: Bag, needs: Bag): Bag | null => (hasAll(bag, needs) ? Object.entries(needs).reduce((left, [id, n]) => put(left, id, countOf(left, id) - n), bag) : null);
/** Vend jusqu'à `count` exemplaires ; `coins` : écus gagnés. */
export function sell(bag: Bag, id: string, count: number): { bag: Bag; coins: number } {
  const sold = Math.min(Math.max(0, count), countOf(bag, id));
  return { bag: put(bag, id, countOf(bag, id) - sold), coins: sold * (thingOf(id)?.price ?? 0) };
}
/** Note une trouvaille dans l'album et garde le record. */
export const noteIn = (album: Album, id: string, cm = 1): Album => (thingOf(id) && cm > (album[id] ?? 0) ? { ...album, [id]: cm } : album);
/** Relit un sac ou un album gardé sur l'appareil ; ce qui est inconnu ou abîmé est laissé de côté. */
export function readCounts(raw: unknown): Bag {
  if (typeof raw !== "object" || raw === null) return {};
  return Object.fromEntries(Object.entries(raw).filter((e): e is [string, number] => thingOf(e[0]) !== undefined && Number.isInteger(e[1]) && e[1] > 0));
}
