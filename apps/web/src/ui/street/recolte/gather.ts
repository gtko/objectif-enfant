/** Récolter : quelques coups, au bon moment pour en avoir plus, puis la plante repousse. Règles pures, sans position. */
import { type Resource, resourceOf } from "./catalogue";

export interface Growth { /** Coups déjà donnés. */ hits: number; /** Coups donnés au bon moment. */ neat: number; /** Secondes avant la repousse ; 0 = prête. */ rest: number }
export const RIPE: Growth = { hits: 0, neat: 0, rest: 0 };

/** L'aiguille traverse le cadran dans ce temps, puis revient ; la zone dorée est au milieu. */
export const SWEEP = 1.5, GOLDEN = 0.17;
/** Position de l'aiguille, de 0 à 1. */
export const needleAt = (clock: number): number => 1 - Math.abs(((clock / SWEEP) % 2) - 1);
export const isNeat = (needle: number): boolean => Math.abs(needle - 0.5) <= GOLDEN;

export const canGather = (resource: Resource, level: number): boolean => level >= resource.level;
export const grow = (growth: Growth, dt: number): Growth => (growth.rest > 0 ? { ...growth, rest: Math.max(0, growth.rest - dt) } : growth);

/** Un coup. Même à côté, il avance : le bon moment ne fait qu'ajouter une pièce. `got` reste à 0 tant que ce n'est pas fini. */
export function strike(growth: Growth, id: string, neat: boolean): { growth: Growth; got: number } {
  const resource = resourceOf(id);
  if (!resource || growth.rest > 0) return { growth, got: 0 };
  const hits = growth.hits + 1, sum = growth.neat + (neat ? 1 : 0);
  if (hits < resource.hits) return { growth: { hits, neat: sum, rest: 0 }, got: 0 };
  return { growth: { hits: 0, neat: 0, rest: resource.rest }, got: 1 + sum };
}
