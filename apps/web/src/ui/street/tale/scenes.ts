/** Les cinématiques, plan par plan. Les positions des plans se comptent depuis un repère : la Flamme, la tanière ou la ville. Des données seulement. */
import type { Npc } from "../missions";
import type { TownId } from "../region/atlas";
import type { Teller } from "../voice";
import { SCENES_2 } from "./chapter2";
import { SCENES_3 } from "./chapter3";
import { SCENES_4 } from "./chapter4";
import { SCENES_5 } from "./chapter5";
import { SCENES_6 } from "./chapter6";
import { SCENES_7 } from "./chapter7";
import { SCENES_8 } from "./chapter8";
import { SCENES_9 } from "./chapter9";
import { SCENES_10 } from "./chapter10";
import type { Place } from "./chapters";

export type SceneId = "ouverture" | "nuit" | "sanglier" | "etincelle" | "aube" | keyof typeof SCENES_2 | keyof typeof SCENES_3 | keyof typeof SCENES_4 | keyof typeof SCENES_5 | keyof typeof SCENES_6 | keyof typeof SCENES_7 | keyof typeof SCENES_8 | keyof typeof SCENES_9 | keyof typeof SCENES_10;
/** Caméra : où elle est, puis ce qu'elle regarde. */
export type View = readonly [x: number, y: number, z: number, lookX: number, lookY: number, lookZ: number];
/** Ce qui change pendant le plan. off : la Flamme s'éteint. on : elle se rallume. ombre : le dragon passe. fuite : la bête s'en va. lueur : l'étincelle apparaît. sort : la bête bondit de sa cachette. file : elle s'enfuit sans rien laisser. ailes, coince : le moulin tourne, puis se bloque. envol : cent lanternes montent dans le ciel. pont : le vieux pont sort de l'eau. ville : la ville enfouie sort du sable. lune : la fresque du temple se met à briller. vol : Braise passe dans le ciel, en couleurs. */
export type Effect = "off" | "on" | "ombre" | "lueur" | "fuite" | "roi" | "coup" | "sort" | "file" | "ailes" | "coince" | "envol" | "pont" | "ville" | "lune" | "vol";
export interface Shot { from: View; to: View; /** Durée au moins, en secondes. */ secs: number; who?: Teller; text?: string; fx?: Effect; /** Repère propre à ce plan. */ at?: readonly [x: number, z: number]; /** Ce plan se passe la nuit. */ night?: boolean }
export interface Scene {
  /** Repère des positions ; sans lui, celles du monde. */
  near?: Place;
  /** Toute la scène se passe la nuit. */
  night?: boolean;
  shots: readonly Shot[];
  /** Où se tiennent les habitants, autour du repère. */
  crowd?: Readonly<Partial<Record<Npc, readonly [x: number, z: number]>>>;
  /** Place du héros. */
  hero?: readonly [x: number, z: number];
  /** Chef ou bête montrés pendant la scène, et leur place. */
  beast?: readonly [boss: string, x: number, z: number];
  /** Où brille l'étincelle ; sinon dans la main de Mélusine. */
  spark?: readonly [x: number, y: number, z: number];
  /** Flamme rallumée pendant la scène ; sinon celle de Valdoré. */
  flame?: TownId;
}
const PARTY = { mayor: [-1.9, 2.6], mage: [2.3, 2.4], lison: [-3.4, 3.8], colin: [-4.2, 2.6], baker: [3.9, 3.2], lady: [4.6, 1.4], gardener: [-4.6, 0.6], hunter: [5.2, 4.4] } as const;

export const SCENES: Readonly<Record<SceneId, Scene>> = {
  ouverture: { hero: [0, 19.5], shots: [
    { from: [-210, 46, 210, -60, 8, 90], to: [-120, 34, 170, -20, 4, 60], secs: 6.5, who: "conteur", text: "Il était une fois un royaume plein de couleurs." },
    { from: [40, 26, 120, 0, 6, 30], to: [22, 17, 92, 0, 4, 20], secs: 6, who: "conteur", text: "Cinq Flammes veillaient sur lui : une pour chaque région." },
    { from: [0, 5, 58, 0, 4, 26], to: [0, 2.6, 34, 0, 3, 0], secs: 6, who: "conteur", text: "À Valdoré, la ville des Boulangers, on préparait la fête du pain." },
    { from: [2.4, 1.2, 15.4, 0, 1, 19.5], to: [1.2, 1.3, 16.6, 0, 1, 19.5], secs: 5, who: "conteur", text: "Et ce soir-là, la ville allait avoir besoin d'un héros." },
  ] },
  nuit: { near: "flamme", crowd: PARTY, hero: [0.2, 5], shots: [
    { from: [7, 3.4, 10, 0, 1.8, 0], to: [4.5, 2.6, 8, 0, 1.8, 0], secs: 4, who: "mayor", text: "Mes amis, que la fête du pain commence !" },
    { from: [-5.5, 1.6, 5.5, 0, 2.2, 0], to: [-3.6, 1.7, 4.2, 0, 2.5, 0], secs: 5, who: "conteur", text: "Mais soudain, un vent glacé souffla sur la place.", fx: "off" },
    { from: [-2.2, 1.1, 1.8, -3.5, 0.95, 3.8], to: [-2.4, 1.1, 2.1, -3.5, 0.95, 3.8], secs: 3.2, who: "lison", text: "Oh ! La Flamme s'est éteinte !" },
    { from: [1, 1.2, 11, 0, 7, -14], to: [-1, 1.4, 10, 0, 9, -14], secs: 6.5, who: "conteur", text: "Les couleurs s'effacèrent, et une grande ombre passa dans le ciel.", fx: "ombre" },
    { from: [-0.4, 1.6, 0.8, -1.9, 1.5, 2.6], to: [-0.7, 1.6, 1.1, -1.9, 1.5, 2.6], secs: 4.5, who: "mayor", text: "C'est Braise, le vieux dragon ! C'est lui, le voleur !" },
    { from: [0.9, 1.6, 0.8, 2.3, 1.5, 2.4], to: [1.2, 1.6, 1.1, 2.3, 1.5, 2.4], secs: 6, who: "mage", text: "Je n'en suis pas si sûre. Pour rallumer la Flamme, il nous faut une étincelle." },
  ] },
  sanglier: { near: "taniere", crowd: { hunter: [2.2, 11.5] }, hero: [0, 11], beast: ["grand-sanglier", 0, 0], shots: [
    { from: [6, 1, 7, 0, 1.1, 0], to: [3.4, 1.2, 5, 0, 1.2, 0], secs: 4.6, who: "hunter", text: "Le voilà ! Quand il gratte le sol, il va charger.", fx: "coup" },
    { from: [-2, 2.2, 15, 0, 1, 0], to: [-1, 1.9, 14, 0, 1, 0], secs: 4.4, who: "hunter", text: "Écarte-toi, et frappe quand il est étourdi !" },
  ] },
  etincelle: { near: "taniere", hero: [0, 5], beast: ["grand-sanglier", 0, 0], shots: [
    { from: [4, 1.6, 4.5, 0, 1, 0], to: [5, 1.8, 3, 0, 1, 0], secs: 5.5, who: "conteur", text: "La Grisaille s'envola, et le sanglier retrouva sa mousse bien verte." },
    { from: [2, 1.2, 3.4, 0, 0.8, 0], to: [1, 1, 2.2, 0, 0.8, 0], secs: 6, who: "conteur", text: "Il s'enfuit dans les bois, et laissa derrière lui une petite étincelle.", fx: "fuite" },
  ] },
  aube: { near: "flamme", crowd: PARTY, hero: [0.2, 3.4], shots: [
    { from: [1, 1.6, 0.9, 2.3, 1.5, 2.4], to: [1.2, 1.6, 1.1, 2.3, 1.5, 2.4], secs: 3.6, who: "mage", text: "Allez, petite étincelle, brille !", fx: "lueur" },
    { from: [-4, 1.4, 6, 0, 2.4, 0], to: [-5.4, 2.4, 9, 0, 2.6, 0], secs: 5.5, who: "conteur", text: "Et la Flamme de Valdoré se ralluma.", fx: "on" },
    { from: [6, 2.2, 8, 0, 1.4, 2], to: [3, 1.9, 9, 0, 1.4, 2], secs: 3.5, who: "mayor", text: "Vive notre héros !" },
    { from: [0.9, 1.6, 0.8, 2.3, 1.5, 2.4], to: [1.2, 1.6, 1.1, 2.3, 1.5, 2.4], secs: 7, who: "mage", text: "Ce n'est qu'une petite flamme. La grande Flamme des Prairies est à Port-Mouette, au bord de la mer." },
    { at: [-32, -258], from: [4.5, 3.6, -7.5, 0, 2.4, 0], to: [2.2, 3.2, -5.6, 0, 1.4, 6], secs: 8, who: "conteur", text: "Tout là-haut, sur la montagne, quelqu'un regardait cette lumière. Quelqu'un de très seul.", fx: "roi" },
  ] },
  ...SCENES_2, ...SCENES_3, ...SCENES_4, ...SCENES_5, ...SCENES_6, ...SCENES_7, ...SCENES_8, ...SCENES_9, ...SCENES_10,
};
export const sceneVoice = (id: SceneId, shot: number): string => `s-${id}-${shot + 1}`;
