/** Les mini-cours de calcul : comment marche le boulier, puis ajouter, enlever et multiplier. Règles pures : une scène se calcule à partir du temps écoulé. */
import type { Level } from "../missions";
import { type Board, boardOf, type Row, touch } from "./abacus";
import type { Sum } from "./sums";

export const TOPICS = ["boulier", "plus", "moins", "fois"] as const;
export type Topic = (typeof TOPICS)[number];
export const TOPIC_NAMES: Readonly<Record<Topic, string>> = { boulier: "Le boulier", plus: "Ajouter", moins: "Enlever", fois: "Multiplier" };
export const TOPIC_SIGNS: Readonly<Record<Topic, string>> = { boulier: "123", plus: "+", moins: "−", fois: "×" };
const TOPIC_OF: Readonly<Record<Sum["op"], Topic>> = { "+": "plus", "−": "moins", "×": "fois" };
/** Le cours qui explique ce calcul. */
export const topicOf = (op: Sum["op"]): Topic => TOPIC_OF[op];

type Touch = readonly [rod: number, row: Row, bead: number];
/** Des myrtilles rangées par paquets. */
export interface Heap { packs: readonly number[]; /** Combien sont mangées, en partant de la fin. */ gone?: number; /** À partir de laquelle elles appartiennent au second nombre. */ second?: number }
interface Shown { heap: Heap | null; /** Le calcul écrit. */ sum: string; /** La barre du milieu brille. */ beam: boolean }
interface Step extends Partial<Shown> { /** Secondes depuis le début de la phrase. */ at: number; touch?: Touch }
export interface Beat { /** Fichier de voix, sans le préfixe. */ id: string; text: string; /** Durée de la voix. */ secs: number; /** Nombre posé au début de la phrase ; sinon le boulier reste tel quel. */ start?: number; /** Trop difficile pour les CP. */ big?: true; steps: readonly Step[] }
export interface Exercise { id: string; text: string; sum: string; start: number; goal: number }

const UNIT = (bead: number): Touch => [0, "ones", bead], FIVE = (bead: number): Touch => [0, "fives", bead], TEN = (bead: number): Touch => [1, "ones", bead];
const berries = (...packs: number[]): Heap => ({ packs });

export const COURSES: Readonly<Record<Topic, readonly Beat[]>> = {
  boulier: [
    { id: "boulier-1", text: "Voici ton boulier chinois. Il t'aide à compter sans te tromper.", secs: 3.8, start: 0, steps: [] },
    { id: "boulier-2", text: "Une boule compte seulement quand elle touche la barre du milieu.", secs: 3.4, steps: [{ at: 1.9, touch: UNIT(0) }, { at: 2.3, beam: true, sum: "1" }] },
    { id: "boulier-3", text: "En bas, chaque boule compte pour 1. Regarde : 1, 2, 3.", secs: 3.7, start: 0, steps: [{ at: 0, beam: false, sum: "" }, { at: 2.5, touch: UNIT(0), sum: "1" }, { at: 2.9, touch: UNIT(1), sum: "2" }, { at: 3.3, touch: UNIT(2), sum: "3" }] },
    { id: "boulier-4", text: "En haut, une boule est plus forte : elle vaut 5.", secs: 2.6, start: 0, steps: [{ at: 0, sum: "" }, { at: 1.7, touch: FIVE(0), sum: "5" }] },
    { id: "boulier-5", text: "Et pour faire 6 ? 5 et 1, ça fait 6.", secs: 2.7, start: 0, steps: [{ at: 0, sum: "6 = ?" }, { at: 1, touch: FIVE(0), sum: "5" }, { at: 1.6, touch: UNIT(0), sum: "5 + 1 = 6" }] },
    { id: "boulier-6", text: "À gauche, ce sont les dizaines. Ici, une boule compte pour 10.", secs: 3.8, start: 0, steps: [{ at: 0, sum: "" }, { at: 2.5, touch: TEN(0), sum: "10" }] },
    { id: "boulier-7", text: "10, et encore 2, ça fait 12.", secs: 2.1, steps: [{ at: 0.8, touch: UNIT(1), sum: "10 + 2 = 12" }] },
  ],
  plus: [
    { id: "plus-1", text: "Additionner, c'est mettre ensemble. Voici 7 myrtilles, et en voici 5.", secs: 4.8, start: 0, steps: [{ at: 2.5, heap: berries(7), sum: "7" }, { at: 4.1, heap: { packs: [7, 5], second: 7 }, sum: "7 + 5 = ?" }] },
    { id: "plus-2", text: "Voici une astuce : je complète d'abord à 10. 7 et 3, ça fait 10.", secs: 4.8, steps: [{ at: 2.6, heap: { packs: [10, 2], second: 7 }, sum: "7 + 3 = 10" }] },
    { id: "plus-3", text: "Il en reste 2. 10 et 2, ça fait 12.", secs: 2.8, steps: [{ at: 1.3, sum: "10 + 2 = ?" }, { at: 2.2, sum: "10 + 2 = 12" }] },
    { id: "plus-4", text: "Sur le boulier, je pose 7. Pour ajouter 5, je descends une boule de 5.", secs: 4.7, start: 0, steps: [{ at: 0, sum: "7 + 5 = ?" }, { at: 1, touch: FIVE(0) }, { at: 1.4, touch: UNIT(1) }, { at: 3.3, touch: FIVE(1) }] },
    { id: "plus-5", text: "5 et 5, ça fait 10. Je remonte les deux boules, et je pousse une dizaine.", secs: 4.9, steps: [{ at: 2.5, touch: FIVE(0) }, { at: 3.8, touch: TEN(0) }] },
    { id: "plus-6", text: "Une dizaine et deux unités : 7 + 5, ça fait 12.", secs: 3.6, steps: [{ at: 3, sum: "7 + 5 = 12" }] },
  ],
  moins: [
    { id: "moins-1", text: "Soustraire, c'est enlever. J'ai 8 myrtilles, et j'en mange 3.", secs: 3.7, start: 0, steps: [{ at: 1.7, heap: berries(8), sum: "8" }, { at: 2.9, heap: { packs: [8], gone: 3 }, sum: "8 − 3 = ?" }] },
    { id: "moins-2", text: "Je compte celles qui restent. 8 − 3, ça fait 5.", secs: 3.4, steps: [{ at: 2.7, sum: "8 − 3 = 5" }] },
    { id: "moins-3", text: "Sur le boulier, 8 est posé. Pour enlever 3, j'écarte trois boules du bas.", secs: 4.3, start: 8, steps: [{ at: 0, sum: "8 − 3 = ?" }, { at: 3.1, touch: UNIT(0), sum: "8 − 3 = 5" }] },
    { id: "moins-4", text: "Et 12 − 5 ? J'échange la dizaine contre deux boules de 5.", secs: 4.1, start: 12, steps: [{ at: 0, heap: null, sum: "12 − 5 = ?" }, { at: 2.1, touch: TEN(0) }, { at: 3, touch: FIVE(1) }] },
    { id: "moins-5", text: "Maintenant, j'enlève une boule de 5. 12 − 5, ça fait 7.", secs: 4.3, steps: [{ at: 0.9, touch: FIVE(1) }, { at: 3.6, sum: "12 − 5 = 7" }] },
  ],
  fois: [
    { id: "fois-1", text: "Multiplier, c'est ajouter plusieurs fois le même nombre.", secs: 3.3, start: 0, steps: [{ at: 1.5, heap: berries(4) }, { at: 2, heap: berries(4, 4) }, { at: 2.5, heap: berries(4, 4, 4) }] },
    { id: "fois-2", text: "3 × 4, ce sont 3 paquets de 4. On compte : 4, 8, 12.", secs: 4.7, steps: [{ at: 0.2, sum: "3 × 4 = ?" }, { at: 3.1, sum: "4" }, { at: 3.6, sum: "4 + 4 = 8" }, { at: 4, sum: "4 + 4 + 4 = 12" }] },
    { id: "fois-3", text: "Et avec 4 paquets de 3 ? Ça fait 12 aussi !", secs: 2.9, steps: [{ at: 0.4, heap: berries(3, 3, 3, 3), sum: "4 × 3 = ?" }, { at: 2.1, sum: "4 × 3 = 12" }] },
    { id: "fois-4", text: "Sur le boulier, je pose le résultat : une dizaine, et deux unités.", secs: 3.8, start: 0, steps: [{ at: 2.1, touch: TEN(0) }, { at: 2.9, touch: UNIT(1) }] },
    { id: "fois-5", text: "Quand le nombre est grand, je le coupe. 6 × 14, c'est 6 × 10, et 6 × 4.", secs: 5.6, start: 0, big: true, steps: [{ at: 0, heap: null, sum: "" }, { at: 1.8, sum: "6 × 14 = ?" }, { at: 3.5, sum: "6 × 10 = 60" }, { at: 4.4, sum: "60 et 6 × 4 = 24" }] },
    { id: "fois-6", text: "Je pose 60, puis j'ajoute 24. Ça fait 84.", secs: 4.6, big: true, steps: [{ at: 0.5, touch: [1, "fives", 0] }, { at: 0.9, touch: TEN(0), sum: "60" }, { at: 1.9, touch: TEN(2) }, { at: 2.4, touch: UNIT(3), sum: "60 + 24 = 84" }, { at: 3.4, sum: "6 × 14 = 84" }] },
  ],
};
export const EXERCISES: Readonly<Record<Topic, Exercise>> = {
  boulier: { id: "boulier-toi", text: "À toi de jouer ! Pose le nombre 8 sur le boulier.", sum: "8", start: 0, goal: 8 },
  plus: { id: "plus-toi", text: "À toi de jouer ! Tu as déjà 6. Ajoute 3.", sum: "6 + 3", start: 6, goal: 9 },
  moins: { id: "moins-toi", text: "À toi de jouer ! Tu as déjà 9. Enlève 4.", sum: "9 − 4", start: 9, goal: 5 },
  fois: { id: "fois-toi", text: "À toi de jouer ! 2 × 3 : pose le résultat sur le boulier.", sum: "2 × 3", start: 0, goal: 6 },
};
/** Tiges montrées pendant les cours. */
export const RODS = 2;
/** Silence après chaque phrase, pour laisser le temps de regarder. */
const REST = 0.7;
/** Le doigt arrive un peu avant de pousser la boule, et reste un peu après. */
const BEFORE = 0.6, AFTER = 0.7;

export const beatsOf = (topic: Topic, grade: Level): readonly Beat[] => COURSES[topic].filter((b) => !b.big || grade !== "cp");
export const lastsOf = (beats: readonly Beat[]): number => beats.reduce((sum, b) => sum + b.secs + REST, 0);

export interface Scene extends Shown { /** Numéro de la phrase ; égal au nombre de phrases quand le cours est fini. */ beat: number; board: Board; /** Boule que montre le doigt. */ finger: Touch | null }

/** Ce qu'on voit à cet instant du cours. */
export function sceneAt(beats: readonly Beat[], clock: number): Scene {
  const scene: Scene = { beat: 0, board: boardOf(0, RODS), finger: null, heap: null, sum: "", beam: false };
  let left = clock;
  for (const { start, steps, secs } of beats) {
    if (start !== undefined) scene.board = boardOf(start, RODS);
    scene.finger = null;
    for (const { at, touch: bead, ...shown } of steps) {
      if (bead && left >= at - BEFORE && left < at + AFTER) scene.finger = bead;
      if (left < at) continue;
      if (bead) scene.board = touch(scene.board, ...bead);
      Object.assign(scene, shown);
    }
    if (left < secs + REST) return scene;
    left -= secs + REST;
    scene.beat += 1;
  }
  return { ...scene, finger: null };
}

export interface Berry { /** Colonne et rangée, en largeurs de myrtille. */ x: number; y: number; gone: boolean; second: boolean }
/** Largeur du plateau de myrtilles. */
export const TRAY = 11;
/** Place de chaque myrtille : par rangées de cinq, ou de deux pour les petits paquets. Une myrtille garde son numéro, donc elle glisse d'un paquet à l'autre. */
export function berriesOf({ packs, gone = 0, second = Number.POSITIVE_INFINITY }: Heap): Berry[] {
  const wide = (n: number): number => Math.min(n, n > 4 ? 5 : 2), total = packs.reduce((sum, n) => sum + n, 0);
  let x = (TRAY - packs.reduce((sum, n) => sum + wide(n) + 1, -1)) / 2;
  return packs.flatMap((n) => {
    const from = x;
    x += wide(n) + 1;
    return Array.from({ length: n }, (_, i) => ({ x: from + (i % wide(n)), y: Math.floor(i / wide(n)) }));
  }).map((place, i) => ({ ...place, gone: i >= total - gone, second: i >= second }));
}

const KEY = "oe.rue.cours";
const seenList = (): string[] => (localStorage.getItem(KEY) ?? "").split(",");
/** L'enfant a-t-il déjà ouvert ce cours sur cet appareil ? */
export const seen = (topic: Topic): boolean => seenList().includes(topic);
export const markSeen = (topic: Topic): void => { if (!seen(topic)) localStorage.setItem(KEY, [...seenList(), topic].filter(Boolean).join(",")); };
