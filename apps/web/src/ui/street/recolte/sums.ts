/** Les calculs de la pêche, fabriqués selon la classe et la force du poisson. Règles pures : le hasard est donné en paramètre. */
import type { Level } from "../missions";

export type Roll = () => number;
export interface Sum { a: number; b: number; op: "+" | "−" | "×"; answer: number }

const pick = (roll: Roll, low: number, high: number): number => low + Math.floor(roll() * (high - low + 1));
const add = (a: number, b: number): Sum => ({ a, b, op: "+", answer: a + b });
const less = (a: number, b: number): Sum => ({ a, b, op: "−", answer: a - b });
const times = (a: number, b: number): Sum => ({ a, b, op: "×", answer: a * b });

type Maker = (roll: Roll) => Sum;
/** Trois paliers par classe : poissons des niveaux 1 à 3, 4 à 7, 8 à 10. */
const MAKERS: Readonly<Record<Level, readonly (readonly Maker[])[]>> = {
  cp: [
    [(r) => add(pick(r, 1, 5), pick(r, 1, 4)), (r) => { const a = pick(r, 4, 9); return less(a, pick(r, 1, a - 1)); }],
    [(r) => add(pick(r, 5, 9), pick(r, 2, 9)), (r) => less(pick(r, 10, 15), pick(r, 1, 5))],
    [(r) => add(10 * pick(r, 1, 4), pick(r, 2, 9)), (r) => add(pick(r, 11, 25), pick(r, 3, 9)), (r) => less(pick(r, 13, 20), pick(r, 3, 9))],
  ],
  ce1: [
    [(r) => add(pick(r, 8, 25), pick(r, 4, 15)), (r) => less(pick(r, 15, 30), pick(r, 3, 12)), (r) => times(2, pick(r, 3, 10))],
    [(r) => add(pick(r, 18, 49), pick(r, 12, 40)), (r) => less(pick(r, 40, 70), pick(r, 11, 35)), (r) => times(pick(r, 2, 5), pick(r, 3, 10))],
    [(r) => add(pick(r, 35, 59), pick(r, 25, 40)), (r) => less(pick(r, 70, 99), pick(r, 25, 59)), (r) => times(pick(r, 3, 6), pick(r, 4, 10))],
  ],
  college: [
    [(r) => times(pick(r, 4, 9), pick(r, 6, 9)), (r) => add(pick(r, 45, 180), pick(r, 38, 99)), (r) => less(pick(r, 100, 200), pick(r, 27, 89))],
    [(r) => times(pick(r, 3, 9), pick(r, 11, 25)), (r) => add(pick(r, 120, 480), pick(r, 95, 390)), (r) => less(pick(r, 300, 700), pick(r, 125, 290))],
    [(r) => times(pick(r, 11, 25), pick(r, 11, 25)), (r) => times(pick(r, 6, 9), pick(r, 35, 99)), (r) => less(pick(r, 600, 999), pick(r, 255, 590))],
  ],
};
export const sumFor = (grade: Level, strength: number, roll: Roll): Sum => {
  const makers = MAKERS[grade][strength <= 3 ? 0 : strength <= 7 ? 1 : 2] ?? [], make = makers[Math.floor(roll() * makers.length)];
  return make ? make(roll) : add(1, 1);
};
/** Tiges du boulier utiles à cette classe. */
export const rodsFor = (grade: Level): number => (grade === "college" ? 3 : 2);
/** Le premier nombre est déjà posé : l'enfant ajoute ou enlève, comme avec un vrai boulier. Une multiplication part de zéro. */
export const startOf = ({ a, op }: Sum): number => (op === "×" ? 0 : a);
export const wordsOf = ({ a, b, op }: Sum): string => `${a} ${op} ${b}`;
