/** Les attaques, bête par bête. Le temps va de 0 à 3 : 0 à 1 elle se prépare, 1 à 2 elle frappe, 2 à 3 elle se remet. */
import { keyed } from "./motion";
import { pair, put, type Sheet, type Turn } from "./sheet";
import type { SpeciesId } from "./species";

type Marks = readonly (readonly [at: number, value: number])[];
/** Un os, un axe (0, 1, 2) et ses repères. Une étoile dans le nom : les deux côtés en miroir. */
type Track = readonly [part: string, axis: 0 | 1 | 2, marks: Marks];
/** Un tremblement : os, axe, début, fin, battements par seconde, force. */
type Shiver = readonly [part: string, axis: 0 | 1 | 2, from: number, to: number, rate: number, force: number];
export interface Act { tracks: readonly Track[]; shivers?: readonly Shiver[] }

/** Se ramasse, frappe, garde un instant, puis revient. */
const blow = (back: number, hit: number, strike = 1.4): Marks => [[0, 0], [0.55, back], [0.95, back * 1.12], [strike, hit * 1.08], [strike + 0.22, hit * 0.8], [2.1, hit * 0.88], [3, 0]];
/** Reste ainsi pendant toute l'attaque. */
const hold = (ready: number, during: number): Marks => [[0, 0], [0.6, ready], [1, ready], [1.15, during], [2, during], [2.6, 0]];
const only = (from: number, top: number, to: number, value: number): Marks => [[from, 0], [top, value], [to, 0]];

const SMASH: Act = {
  tracks: [
    ["arm-*", 0, [[0, 0], [0.6, -2.75], [0.95, -2.95], [1.4, -0.75], [2.1, -0.7], [3, 0]]], ["arm-*2", 0, [[0, 0], [0.6, -0.45], [1, -0.5], [1.35, -0.05], [2.1, -0.1], [3, 0]]], ["arm-*", 2, [[0, 0], [0.6, -0.12], [1.4, -0.28], [3, 0]]],
    ["chest", 0, blow(-0.32, 0.62)], ["body", 0, blow(-0.1, 0.26)], ["head", 0, blow(-0.15, -0.3)], ["move", 1, blow(0.04, -0.13)], ["move", 2, blow(-0.06, 0.14)], ["face", 1, only(0.8, 1.2, 2.4, 0.9)],
  ],
};
const LOB: Act = {
  tracks: [["chest", 0, blow(-0.3, 0.42, 1.3)], ["head", 0, blow(-0.32, 0.3, 1.25)], ["body", 0, blow(-0.08, 0.14)], ["move", 1, blow(-0.05, 0.03, 1.25)], ["shape", 0, blow(-0.12, 0.13, 1.25)], ["shape", 1, blow(0.1, -0.07, 1.25)], ["arm-*", 0, blow(0.7, -0.9)], ["face", 1, only(0.9, 1.15, 2.3, 1.4)]],
  shivers: [["head", 2, 0.45, 1, 13, 0.03]],
};
const LEAP: Act = {
  tracks: [["shape", 0, [[0, 0], [0.7, -0.3], [1, -0.36], [1.12, 0.3], [1.5, 0.08], [1.85, 0.2], [2, 0.1], [2.25, -0.3], [2.6, 0.1], [3, 0]]], ["shape", 1, [[0, 0], [0.7, 0.18], [1, 0.22], [1.12, -0.14], [1.5, -0.04], [2, -0.06], [2.25, 0.22], [2.6, -0.06], [3, 0]]]],
};

/** Les bêtes à charge : la course vient de la marche, il reste l'élan et le coup de tête. */
const RAM: Act = {
  tracks: [
    ["head", 0, [[0, 0], [0.5, 0.42], [1, 0.5], [1.7, 0.42], [2.05, -0.5], [2.5, 0.12], [3, 0]]], ["chest", 0, hold(0.14, 0.1)], ["body", 0, [[0, 0], [0.6, 0.06], [1, 0.1], [2, 0.05], [2.2, -0.12], [3, 0]]], ["move", 1, hold(-0.06, -0.04)], ["move", 2, [[0, 0], [0.85, -0.12], [1.1, 0.04], [2, 0], [2.15, 0.1], [3, 0]]],
    ["paw-fl", 2, [[0, 0], [0.14, 0.16], [0.3, -0.16], [0.42, 0.16], [0.58, -0.16], [0.7, 0], [3, 0]]], ["paw-fl", 1, [[0, 0], [0.08, 0.14], [0.18, 0], [0.32, 0], [0.37, 0.14], [0.45, 0], [3, 0]]],
  ],
  shivers: [["head", 2, 0.1, 0.8, 2.4, 0.12]],
};

const SHOW: Partial<Readonly<Record<SpeciesId | "geant" | "roi", Act>>> = {
  slime: LEAP,
  crapaud: { tracks: [["chest", 0, [[0, 0], [0.7, 0.12], [1, 0.1], [1.2, -0.45], [1.75, 0.2], [2, 0.12], [3, 0]]], ["move", 1, [[0, 0], [0.7, -0.12], [1, -0.14], [1.15, 0.08], [2, 0.02], [2.2, -0.12], [3, 0]]], ["jaw", 0, only(0.1, 0.8, 1.2, 0.35)], ["shape", 0, [[0, 0], [2, 0], [2.2, -0.14], [2.6, 0.04], [3, 0]]]] },
  taupe: SMASH,
  momie: { tracks: [...SMASH.tracks.filter(([part]) => !part.startsWith("arm")), ["arm-*", 0, [[0, 0], [0.5, -1.4], [1, -1.75], [1.35, -0.7], [2.1, -0.9], [3, 0]]], ["arm-*", 1, blow(0.45, -0.35)], ["arm-*2", 0, blow(-0.5, -0.1)], ["body", 2, blow(0.14, -0.05)]], shivers: [["head", 2, 0, 1, 3, 0.09]] },
  golem: SMASH,
  geant: { tracks: [...SMASH.tracks, ["paw-l", 1, only(0.35, 0.8, 1.35, 0.22)], ["body", 2, only(0.3, 0.8, 1.3, -0.1)]] },
  souche: { tracks: [["arm-r", 0, [[0, 0], [0.6, -2.3], [1, -2.6], [1.4, 0.1], [2.1, 0], [3, 0]]], ["arm-r2", 0, blow(-0.8, -0.1)], ["arm-l", 2, blow(0.5, 0.2)], ["chest", 1, blow(-0.55, 0.65)], ["head", 1, blow(-0.3, 0.45)], ["chest", 0, blow(-0.16, 0.35)], ["body", 0, blow(-0.06, 0.2)], ["face", 1, hold(0.4, 0.9)]] },
  epouvantail: { tracks: [["body", 1, [[0, 0], [0.7, -1], [1, -1.15], [1.75, Math.PI * 2], [3, Math.PI * 2]]], ["arm-*", 2, blow(0.35, 0.1)], ["arm-*2", 1, blow(0.3, -0.3)], ["body", 0, blow(-0.12, 0.16)], ["head", 0, blow(-0.2, 0.15)], ["whole", 0, [[0, 0], [1, 0], [1.35, 0.3], [1.8, 0], [3, 0]]]] },
  crabe: { tracks: [["arm-l", 1, blow(0.75, -0.55)], ["arm-l", 0, blow(-0.55, 0.1)], ["arm-l3", 1, blow(0.35, -0.2)], ["claw-l", 1, [[0, 0], [0.6, -0.85], [1.25, -0.9], [1.45, 0.15], [3, 0]]], ["arm-r", 0, blow(-0.5, -0.2)], ["body", 1, blow(0.3, -0.35)], ["move", 2, blow(-0.1, 0.24)], ["move", 1, blow(0.06, -0.06)], ["face", 1, hold(0.3, 0.8)]], shivers: [["claw-r", 1, 0, 1, 5, 0.4]] },
  boar: RAM,
  loup: { tracks: [["neck", 0, [[0, 0], [0.6, 0.55], [1, 0.62], [1.3, 0.2], [2, 0.05], [3, 0]]], ["head", 0, [[0, 0], [0.6, -0.5], [1, -0.55], [1.4, -0.15], [2, 0], [3, 0]]], ["jaw", 0, [[0, 0], [0.5, 0.25], [1, 0.3], [1.6, 0.55], [1.95, 0.6], [2.05, 0], [3, 0]]], ["ear-*", 0, hold(-0.75, -0.6)], ["move", 1, hold(-0.13, -0.02)], ["move", 2, only(0.2, 0.9, 1.15, -0.09)], ["tail", 0, hold(-0.25, 0.2)], ["face", 0, hold(0.3, 0.1)]], shivers: [["jaw", 0, 0.4, 1, 9, 0.05]] },
  croco: { tracks: [["jaw", 0, [[0, 0], [0.7, 0.62], [1, 0.75], [1.12, 0.05], [3, 0]]], ["head", 0, [[0, 0], [0.7, -0.38], [1, -0.42], [1.15, 0], [2, 0], [3, 0]]], ["chest", 0, hold(-0.1, 0)], ["move", 1, hold(-0.04, 0.02)], ["tail", 1, [[0, 0], [0.35, 0.35], [0.7, -0.35], [1, 0.2], [2, 0], [3, 0]]]], shivers: [["jaw", 0, 1.1, 2, 2.2, 0.42], ["head", 1, 1.1, 2, 2.2, 0.1]] },
  scorpion: { tracks: [["tail", 0, [[0, 0], [0.7, -0.2], [1, -0.26], [1.8, 0.15], [2.05, 0.5], [2.4, 0.1], [3, 0]]], ["tail2", 0, [[0, 0], [0.7, -0.28], [1, -0.3], [1.8, 0.1], [2.05, 0.35], [3, 0]]], ["tail3", 0, [[0, 0], [0.7, -0.25], [1.8, 0], [2.05, 0.1], [3, 0]]], ["arm-*", 1, hold(0.45, -0.1)], ["arm-*", 0, hold(-0.4, -0.15)], ["claw-*", 1, hold(-0.7, -0.3)], ["move", 1, hold(-0.04, 0)], ["body", 0, hold(-0.1, 0.06)]], shivers: [["claw-*", 1, 0.2, 1, 5, 0.3], ["tail4", 0, 0.5, 1, 11, 0.08], ["tail", 0, 1.1, 1.9, 2.6, 0.2]] },
  guepe: { tracks: [["tail", 0, [[0, 0], [0.7, -0.35], [1, -0.4], [1.3, -0.9], [2, -0.8], [3, 0]]], ["tail2", 0, hold(-0.2, -0.45)], ["tail3", 0, hold(-0.15, -0.35)], ["body", 0, [[0, 0], [0.7, -0.4], [1, -0.45], [1.25, 0.15], [2, -0.2], [3, 0]]], ["whole", 0, [[0, 0], [0.8, 0.42], [1, 0.45], [1.5, -0.3], [2, -0.05], [3, 0]]], ["ear-*", 0, hold(-0.4, -0.7)]] },
  chauvesouris: { tracks: [["body", 0, [[0, 0], [0.7, -0.45], [1, -0.5], [1.25, 0.75], [1.6, 0.4], [2, -0.3], [3, 0]]], ["whole", 0, [[0, 0], [0.8, 0.5], [1, 0.55], [1.5, -0.4], [2, 0], [3, 0]]], ["wing-*", 1, [[0, 0], [1, 0], [1.2, -0.7], [1.6, -0.5], [2, 0], [3, 0]]], ["ear-*", 0, hold(0.15, -0.5)], ["face", 1, hold(0.4, 1.1)]] },
  champignon: LOB,
  feufollet: { tracks: [["shape", 0, blow(-0.24, 0.24, 1.25)], ["shape", 1, blow(0.18, -0.12, 1.25)], ["arm-*", 1, blow(-0.9, 0.7)], ["arm-*2", 1, blow(-0.4, 0.4)], ["body", 0, blow(-0.22, 0.32, 1.25)], ["face", 1, only(0.85, 1.15, 2.2, 1)]], shivers: [["body", 2, 0.4, 1, 12, 0.04]] },
  roi: { tracks: [["arm-r", 0, [[0, 0], [0.6, -1.5], [1, -1.65], [1.5, 0.05], [2.1, 0], [3, 0]]], ["arm-l", 0, [[0, 0], [0.7, -1.1], [1, -1.2], [1.4, -1.3], [2.1, -0.8], [3, 0]]], ["arm-l2", 0, blow(-0.4, 0)], ["chest", 0, blow(-0.24, 0.28)], ["head", 0, blow(-0.25, 0.1)], ["whole", 0, [[0, 0], [0.9, 0.2], [1.4, -0.05], [3, 0]]]] },
  araignee: { tracks: [["body", 0, blow(-0.42, 0.12, 1.25)], ["move", 1, blow(0.08, -0.06, 1.25)], ["tail", 0, blow(-0.45, -0.1, 1.25)], ["tail2", 0, blow(-0.45, -0.1, 1.25)], ["paw-l1", 1, blow(0.5, 0, 1.25)], ["paw-r1", 1, blow(0.5, 0, 1.25)], ["paw-l1", 2, blow(0.16, 0.05, 1.25)], ["paw-r1", 2, blow(0.16, 0.05, 1.25)]], shivers: [["paw-l1", 1, 0.3, 1, 5, 0.05], ["paw-r1", 1, 0.3, 1, 5, -0.05], ["tail2", 1, 0.3, 1, 7, 0.1]] },
  serpent: { tracks: [["neck", 0, blow(-0.45, 0.55, 1.22)], ["neck2", 0, blow(-0.35, 0.45, 1.22)], ["neck3", 0, blow(0.4, 0.05, 1.22)], ["head", 0, blow(0.45, -0.75, 1.22)], ["tongue", 0, blow(0, 0.2)]], shivers: [["tail4", 1, 0, 1, 9, 0.12], ["tail5", 1, 0, 1, 9, 0.28], ["neck2", 1, 0, 1, 1.6, 0.14]] },
  cactus: { tracks: [...LOB.tracks.filter(([part]) => !part.startsWith("arm")), ["arm-*", 2, blow(-0.45, 0.6, 1.2)], ["arm-*2", 2, blow(0.4, -0.35, 1.2)], ["chest", 0, blow(-0.06, 0.02)]], shivers: [["body", 2, 0.35, 1, 13, 0.035], ["arm-*", 2, 0.35, 1, 13, 0.05]] },
  dragonnet: { tracks: [["chest", 0, blow(-0.28, 0.4, 1.25)], ["head", 0, blow(-0.4, 0.12, 1.25)], ["body", 0, blow(-0.1, 0.16)], ["wing-*", 2, blow(0.55, -0.25, 1.3)], ["wing-*2", 2, blow(0.3, -0.2, 1.3)], ["arm-*", 0, blow(0.5, -0.6)], ["shape", 1, blow(0.07, -0.04, 1.2)], ["tail", 0, blow(0.25, -0.15)], ["move", 2, blow(-0.08, 0.12, 1.25)]], shivers: [["head", 2, 0.5, 1, 11, 0.03]] },
};
/** L'attaque de cette bête ; un animal n'en a pas. */
export const actOf = (kind: string): Act | undefined => (SHOW as Readonly<Record<string, Act | undefined>>)[kind];

const along = (axis: 0 | 1 | 2, value: number): Turn => [axis === 0 ? value : 0, axis === 1 ? value : 0, axis === 2 ? value : 0];
/** Ajoute l'attaque à la pose. `at` va de 0 à 3, `clock` en secondes. */
export function play(act: Act, sheet: Sheet, at: number, clock: number): void {
  const add = (part: string, turn: Turn): void => (part.includes("*") ? pair : put)(sheet, part, turn);
  for (const [part, axis, marks] of act.tracks) add(part, along(axis, keyed(at, marks)));
  for (const [part, axis, from, to, rate, force] of act.shivers ?? []) if (at > from && at < to) add(part, along(axis, Math.sin(clock * rate * 2 * Math.PI) * force * Math.min(1, (at - from) * 6, (to - at) * 6)));
}
