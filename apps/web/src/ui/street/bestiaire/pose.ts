/** Comment chaque bête se tient, à chaque instant : la marche, le repos, l'attaque, le coup reçu, l'étourdissement, la chute. Calculs seulement, sans three.js. */
import { actOf, play } from "./acts";
import { paceOf, type Step } from "./gait";
import { clamp, ease, keyed, type Motion, mix } from "./motion";
import { type Beast, BEATS, chance, type Mode, traitsOf } from "./rules";
import { pair, put, type Sheet } from "./sheet";
import { type Gait, speciesOf } from "./species";

/** Ce qu'il faut savoir du squelette. */
export interface Build { /** Hauteur des hanches. */ hip: number; /** Demi-largeur du corps, pour s'allonger dessus. */ girth: number; model: string }
interface Look { b: Beast; m: Motion; build: Build; gait: Gait; /** 0 : ne bouge pas. 1 : en marche. */ go: number; /** Allure, de 0 (marche) à 2 (galop). */ pace: number; /** Le pas, en radians. */ step: number; /** Battement lent, propre à chaque bête. */ slow: number }
type Layer = (look: Look, sheet: Sheet) => void;
const TAU = Math.PI * 2;

/** Façon de poser les pieds. */
export const stepOf = (gait: Gait, model: string): Step => (model === "croco" ? "crawl" : gait === "quad" ? "four" : gait === "bound" ? "hop" : gait === "legs" ? "many" : "two");
/** Les lourds roulent des épaules, les petites pattes dandinent. */
const SWAY: Partial<Readonly<Record<string, number>>> = { golem: 1.6, geant: 1.7, souche: 2, taupe: 1.9, champignon: 2.2, cactus: 2.2, dragonnet: 1.3, momie: 1.5, canard: 2.1 };

/** Quatre pattes : le dos plie au galop, les épaules roulent à la marche. */
const four: Layer = ({ step, go, pace, build, m }, s) => {
  const run = clamp(pace - 1), walk = go * (1 - run), flex = Math.cos(step - TAU * 0.95) * run, sway = Math.sin(step) * walk;
  put(s, "move", [0, build.hip * (Math.cos(step * 2 + 0.6) * 0.035 * walk + Math.cos(step - TAU * 0.95) * 0.17 * run - 0.05 * run), 0]);
  put(s, "body", [-Math.cos(step - TAU * 0.15) * 0.13 * run, 0, sway * 0.03 - m.spin * 0.045 * clamp(pace)]);
  put(s, "chest", [flex * 0.24, clamp(m.spin * 0.07, -0.3, 0.3) + sway * 0.05, sway * 0.05]);
  put(s, "hips", [-flex * 0.34, clamp(-m.spin * 0.06, -0.25, 0.25) - sway * 0.07, -sway * 0.06]);
  put(s, "neck", [Math.cos(step - TAU * 0.15) * 0.16 * run + 0.22 * run + Math.sin(step * 2) * 0.045 * walk, clamp(m.spin * 0.09, -0.4, 0.4), 0]);
  put(s, "head", [-0.16 * run + Math.sin(step * 2 - 0.7) * 0.04 * walk, clamp(m.spin * 0.05, -0.2, 0.2), 0]);
  put(s, "tail", [0.35 * run + flex * 0.15, 0, 0]);
  pair(s, "ear-*", [-0.55 * run, 0, 0]);
};
/** Le crocodile ondule du museau au bout de la queue. */
const crawl: Layer = ({ step, go, pace, build }, s) => {
  const w = go * mix(0.13, 0.2, clamp(pace));
  put(s, "move", [Math.sin(step) * 0.02 * go, Math.abs(Math.sin(step)) * 0.03 * go + build.hip * 0.12 * clamp(pace), 0]);
  for (const [name, late, force] of [["chest", 0, 1], ["hips", 2.4, 1], ["head", 0.9, -1.1], ["tail", 3.2, 1.5], ["tail2", 4.1, 1.9], ["tail3", 5, 2.2]] as const) put(s, name, [0, Math.sin(step - late) * w * force, 0]);
  put(s, "body", [0, 0, Math.sin(step) * 0.05 * go]);
};
/** Lapin, marmotte, crapaud : une détente, un vol, une réception. */
const hop: Layer = ({ step, go, build, m }, s) => {
  const up = Math.max(0, Math.sin(step - TAU * 0.3)), flex = Math.cos(step - TAU * 0.95);
  put(s, "move", [0, build.hip * (up * 0.62 - 0.12 * (1 - up)) * go, 0]);
  put(s, "body", [Math.cos(step - TAU * 0.02) * -0.24 * go, 0, -m.spin * 0.03]);
  put(s, "chest", [flex * 0.24 * go, clamp(m.spin * 0.05, -0.2, 0.2), 0]);
  put(s, "hips", [-flex * 0.42 * go, 0, 0]);
  put(s, "head", [Math.cos(step - TAU * 0.02) * 0.2 * go, 0, 0]);
  put(s, "shape", [(up - 0.35) * 0.07 * go, (0.35 - up) * 0.04 * go, 0]);
  pair(s, "ear-*", [Math.sin(step + 1.9) * 0.35 * go - 0.25 * go, 0, 0]);
  pair(s, "arm-*", [Math.sin(step) * 0.35 * go, 0, 0]);
};
/** Deux pieds : le poids passe d'une jambe à l'autre, les épaules tournent à l'inverse des hanches. */
const two: Layer = ({ step, go, pace, build, m, b }, s) => {
  const run = clamp(pace), heavy = SWAY[build.model] ?? 1, left = Math.cos(step - TAU * 0.31), swing = Math.cos(step) * go;
  put(s, "move", [left * 0.03 * heavy * go * (1 - run * 0.5) * Math.min(1, build.hip * 3), build.hip * (Math.cos(2 * (step - TAU * 0.31)) * mix(0.05, 0.12, run) - 0.04 * run) * go, 0]);
  put(s, "body", [0.05 * go + 0.16 * run, -swing * 0.11 * heavy ** 0.5, left * 0.05 * heavy * go - m.spin * 0.03]);
  put(s, "chest", [0.03 * go, swing * 0.2, -left * 0.035 * heavy * go]);
  put(s, "head", [-0.06 * go - 0.1 * run + Math.sin(step * 2) * 0.03 * go, -swing * 0.08 + clamp(m.spin * 0.08, -0.35, 0.35), -left * 0.03 * heavy * go]);
  if (b.id === "momie") { pair(s, "arm-*", [-0.75 * go, 0, 0]); put(s, "arm-l", [swing * 0.12, 0, 0]); return; }
  const arm = swing * mix(0.38, 0.7, run) * (b.id === "cactus" ? 0.35 : 1);
  put(s, "arm-l", [arm, 0, 0]);
  put(s, "arm-r", [-arm, 0, 0]);
  pair(s, "arm-*2", [-0.12 * go - 0.35 * run, 0, 0]);
  put(s, "tail", [0, -swing * 0.22, 0]);
  put(s, "tail2", [0, -Math.cos(step - 0.8) * 0.26 * go, 0]);
  // Les ailes du dragonnet s'entrouvrent quand il respire, et battent un peu quand il se presse.
  pair(s, "wing-*", [0, Math.sin(m.clock * 1.3) * 0.08, Math.sin(m.clock * 1.9) * 0.09 + Math.sin(step * 2) * 0.12 * go]);
  pair(s, "wing-*2", [0, 0, Math.sin(m.clock * 1.9 - 0.8) * 0.1 + Math.sin(step * 2 - 0.8) * 0.14 * go]);
};
/** Les oiseaux avancent la tête à chaque pas, puis la gardent en place. */
const bird: Layer = (look, s) => {
  const { step, go, pace, build, m, b } = look, run = clamp(pace), nod = (((step * 2) / TAU + 0.2) % 1 + 1) % 1, thrust = nod < 0.3 ? ease(nod / 0.3) : 1 - (nod - 0.3) / 0.7, heavy = SWAY[build.model] ?? 1;
  put(s, "move", [Math.cos(step - TAU * 0.31) * 0.02 * heavy * go, build.hip * Math.cos(2 * (step - TAU * 0.31)) * mix(0.03, 0.08, run) * go, 0]);
  put(s, "body", [0.12 * run, -Math.cos(step) * 0.06 * heavy * go, Math.cos(step - TAU * 0.31) * 0.045 * heavy * go - m.spin * 0.04]);
  put(s, "neck", [(0.3 * thrust - 0.12) * go * (1 - run * 0.6) - 0.05 * run, clamp(m.spin * 0.1, -0.4, 0.4), 0]);
  put(s, "head", [(-0.3 * thrust + 0.12) * go * (1 - run * 0.6) - 0.06 * run, 0, 0]);
  if (b.mode !== "flee") return;
  // Il se sauve en battant des ailes, en grands bonds.
  const beat = Math.sin(m.clock * 23);
  // L'aile, couchée le long du corps, s'ouvre sur le côté et se remet à plat avant de battre.
  pair(s, "wing-*", [0.35 + beat * 0.75, -1.15, -1.25]);
  pair(s, "wing-*2", [Math.sin(m.clock * 23 - 1) * 0.45, 0, 0]);
  put(s, "whole", [Math.max(0, Math.sin(m.clock * 5.2)) * 0.32, 0, 0]);
  put(s, "tail", [0.25 - beat * 0.08, 0, 0]);
};
/** Vol sur place : l'aile descend vite, remonte pliée, et le corps monte à contretemps. */
const wings: Layer = ({ m, b }, s) => {
  const drift = clamp(m.speed * 0.07, -0.25, 0.3), low = b.mode === "daze" ? 0.4 : 0;
  put(s, "whole", [0.28 + Math.sin(m.clock * 2.3) * 0.07 - low, 0, 0]);
  put(s, "body", [drift, 0, clamp(-m.spin * 0.12, -0.5, 0.5) + Math.sin(m.clock * 1.7) * 0.04]);
  if (b.id === "guepe") {
    pair(s, "wing-*", [Math.cos(m.clock * 97) * 0.18, 0, 0.12 + Math.sin(m.clock * 97) * 0.55]);
    put(s, "tail", [Math.sin(m.clock * 2.3 - 0.7) * 0.09 + drift * 0.5, clamp(-m.spin * 0.1, -0.3, 0.3), 0]);
    return;
  }
  const beat = m.clock * (b.mode === "daze" ? 8 : 12.5 + clamp(m.speed) * 3), fold = Math.max(0, -Math.cos(beat));
  put(s, "move", [0, -Math.sin(beat) * 0.045, 0]);
  pair(s, "wing-*", [Math.cos(beat) * 0.16, fold * 0.1, 0.1 + Math.sin(beat) * 0.72]);
  pair(s, "wing-*2", [0, fold * 0.3, Math.sin(beat - 0.8) * 0.45 - fold * 0.25]);
  pair(s, "wing-*3", [0, fold * 0.2, Math.sin(beat - 1.5) * 0.4]);
};
const float: Layer = ({ m, build }, s) => {
  const king = build.model === "roi", drift = clamp(m.speed * 0.09, -0.25, 0.32);
  put(s, "whole", [0.13 + Math.sin(m.clock * 1.9) * 0.07, 0, 0]);
  put(s, "body", [drift, 0, Math.sin(m.clock * 1.3) * 0.045 - m.spin * 0.05]);
  put(s, "chest", [0, Math.sin(m.clock * 0.9) * 0.07, 0]);
  put(s, "hem", [-drift * 1.1 + Math.sin(m.clock * 2.6) * 0.05, 0, Math.sin(m.clock * 2.1) * 0.06]);
  pair(s, "arm-*", king ? [-0.12 + Math.sin(m.clock * 1.6) * 0.05, 0, 0.06] : [0, Math.sin(m.clock * 2.4) * 0.25, Math.sin(m.clock * 3.1) * 0.25]);
  if (king) return;
  // La flamme danse de bas en haut.
  for (const [name, late, force] of [["chest", 0, 0.05], ["head", 0.7, 0.1], ["plume", 1.5, 0.28], ["plume2", 2.4, 0.4], ["tail", 0.8, 0.22], ["tail2", 1.8, 0.35], ["tail3", 2.9, 0.45]] as const) put(s, name, [Math.sin(m.clock * 5.3 - late) * force * 0.5 + (name.startsWith("tail") ? drift * 0.5 : 0), 0, Math.sin(m.clock * 6.7 - late) * force]);
  put(s, "shape", [Math.sin(m.clock * 6.1) * 0.03, -Math.sin(m.clock * 6.1) * 0.02, 0]);
};
/** Araignée, crabe, scorpion : le corps reste stable, bas sur ses pattes. */
const legs: Layer = ({ step, go, m, build }, s) => {
  put(s, "move", [Math.sin(step) * 0.015 * go, build.hip * (Math.cos(step * 2) * 0.04 * go + Math.sin(m.clock * 2.1) * 0.02), 0]);
  put(s, "body", [Math.sin(step * 2 + 1) * 0.02 * go, Math.sin(step) * 0.035 * go, Math.sin(step) * 0.03 * go - m.spin * 0.02]);
  if (build.model === "scorpion") for (const [i, name] of ["tail", "tail2", "tail3", "tail4"].entries()) put(s, name, [Math.sin(m.clock * 1.8 - i * 0.6) * 0.05, Math.sin(m.clock * 1.1 - i * 0.5) * 0.05 + Math.sin(step - i * 0.6) * 0.05 * go, 0]);
  else { put(s, "tail", [Math.sin(m.clock * 2.1) * 0.05 + Math.sin(step * 2) * 0.04 * go, Math.sin(step) * 0.06 * go, 0]); pair(s, "stalk-*", [Math.sin(m.clock * 1.6) * 0.08, 0, Math.sin(m.clock * 1.1) * 0.1]); }
  pair(s, "arm-*", [Math.sin(m.clock * 1.9) * 0.07, Math.sin(m.clock * 1.4) * 0.08, 0]);
  pair(s, "claw-*", [0, -0.35 * Math.max(0, Math.sin(m.clock * 2.7) * 3 - 2), 0]);
};
/** Une vague court le long du serpent ; la tête, elle, reste presque droite. */
const slither: Layer = ({ step, go, m }, s) => {
  const wave = step + m.clock * 0.9, w = mix(0.17, 0.42, go);
  for (const [i, name] of ["tail", "tail2", "tail3", "tail4", "tail5"].entries()) put(s, name, [0, Math.cos(wave - i * 1.15) * w * (i ? 1 : 0.55), 0]);
  put(s, "body", [0, Math.sin(wave) * 0.12 * go, 0]);
  for (const [i, name] of ["neck", "neck2", "neck3"].entries()) put(s, name, [Math.sin(m.clock * 1.5 - i * 0.9) * 0.06 + (i === 0 ? 0.12 : -0.03) * go, Math.sin(m.clock * 1.1 - i) * 0.09 - Math.sin(wave) * 0.04 * go, 0]);
  put(s, "head", [0, clamp(m.spin * 0.1, -0.3, 0.3), 0]);
  // La langue sort par petits coups.
  put(s, "tongue", [Math.sin(m.clock * 31) * 0.25 * Number(m.clock % 2.1 < 0.35), 0, 0]);
};
/** L'épouvantail bondit sur son piquet, les manches au vent. */
const pole: Layer = ({ step, go, m }, s) => {
  const up = Math.abs(Math.sin(step)), wind = Math.sin(m.clock * 2.3);
  put(s, "whole", [up * 0.24 * go, 0, 0]);
  put(s, "shape", [(up - 0.5) * 0.1 * go, (0.5 - up) * 0.06 * go, 0]);
  put(s, "body", [0.13 * go + Math.cos(step * 2) * 0.08 * go, 0, wind * 0.03 + Math.sin(step) * 0.09 * go]);
  put(s, "chest", [0, Math.sin(m.clock * 0.9) * 0.1, wind * 0.05]);
  put(s, "head", [Math.sin(m.clock * 1.3) * 0.05 - 0.1 * go, Math.sin(m.clock * 0.7) * 0.25, Math.sin(m.clock * 1.9) * 0.08]);
  pair(s, "arm-*", [0, 0, Math.sin(m.clock * 3.1) * 0.07 + (0.5 - up) * 0.5 * go - 0.1]);
  pair(s, "arm-*2", [0, 0, Math.sin(m.clock * 3.1 - 0.9) * 0.13 + (0.5 - up) * 0.4 * go - 0.15]);
};
/** La gelée tremblote ; quand elle se promène, elle sautille. */
const blob: Layer = ({ step, go, m }, s) => {
  const up = Math.max(0, Math.sin(step)), wave = Math.sin(m.clock * 3.4);
  put(s, "whole", [up * 0.16 * go, 0, 0]);
  put(s, "shape", [wave * 0.025 + (up - 0.4) * 0.22 * go, -wave * 0.015 + (0.4 - up) * 0.12 * go, 0]);
  put(s, "chest", [Math.sin(m.clock * 2.2) * 0.03, 0, Math.sin(m.clock * 2.7) * 0.045]);
  put(s, "head", [Math.sin(m.clock * 2.2 - 0.8) * 0.05, Math.sin(m.clock * 0.8) * 0.12, Math.sin(m.clock * 2.7 - 0.8) * 0.07]);
};
/** Le dragon en plein ciel : couché dans le vent, les ailes grandes ouvertes, les pattes à la traîne. */
const glide: Layer = ({ m, build }, s) => {
  const beat = m.clock * 5.2, fold = Math.max(0, -Math.cos(beat));
  put(s, "body", [1.05 + Math.sin(beat - 1) * 0.05, 0, 0]);
  put(s, "move", [0, -Math.sin(beat) * 0.07, 0]);
  put(s, "chest", [0.12, 0, 0]);
  put(s, "head", [-0.95 + Math.sin(beat - 0.6) * 0.05, 0, 0]);
  // Couché, c'est autour de son dos que l'aile bat.
  pair(s, "wing-*", [0, 0.2 + Math.sin(beat) * 0.72, 0.15 + Math.cos(beat) * 0.1]);
  pair(s, "wing-*2", [0, Math.sin(beat - 0.8) * 0.5 - fold * 0.25, 0]);
  pair(s, "wing-*3", [0, Math.sin(beat - 1.5) * 0.4, 0]);
  for (const [i, name] of ["tail", "tail2", "tail3"].entries()) put(s, name, [-0.25 + Math.sin(beat - 1.6 - i * 0.7) * 0.14, 0, 0]);
  for (const paw of ["l", "r"]) put(s, `paw-${paw}`, [0, build.hip * 0.9, -build.hip * 1.3]);
  pair(s, "arm-*", [0.7, 0, 0]);
};
/** Au-dessus de cette hauteur, il ne saute plus, il vole. */
const SKY = 3;
const WAYS: Readonly<Record<Gait, Layer>> = { quad: four, bound: hop, biped: two, bird, wings, float, legs, slither, pole, blob };

/** Au repos : elle respire, regarde autour d'elle, change d'appui ; un animal broute ou picore. */
const idle: Layer = ({ b, m, go, build, gait, slow }, s) => {
  const calm = 1 - go, breath = Math.sin(m.clock * 1.9), slot = Math.floor(m.clock / 3.6), into = (m.clock / 3.6 - slot) * 3.6, once = keyed(into, [[0, 0], [0.5, 1], [2.9, 1], [3.5, 0]]), mood = chance(b.seed + 3, slot), side = chance(b.seed, slot + 50) - 0.5;
  put(s, "shape", [breath * 0.008, breath * 0.013 * calm, 0]);
  put(s, "chest", [breath * 0.018, 0, 0]);
  put(s, "tail", [0, slow * 0.22 * calm, 0]);
  put(s, "tail2", [0, Math.sin(m.clock * 1.4 - 0.7) * 0.3 * calm, 0]);
  put(s, "tail3", [0, Math.sin(m.clock * 1.4 - 1.4) * 0.34 * calm, 0]);
  if (gait === "blob" || gait === "slither" || gait === "pole") return;
  const quiet = b.mode === "roam" ? calm * once : 0, animal = speciesOf(b.id).animal;
  if (animal && mood < 0.62) {
    // Tête dans l'herbe, elle mâche ; les oiseaux donnent des petits coups de bec.
    const peck = gait === "bird" ? Math.max(0, Math.sin(m.clock * 7)) * 0.25 : Math.sin(m.clock * 9) * 0.03, deep = NIBBLE[build.model] ?? 1;
    put(s, "neck", [quiet * 1.05 * deep, 0, 0]);
    put(s, "head", [quiet * ((gait === "quad" ? -0.3 : 0.35) * deep + peck), 0, 0]);
    put(s, "neck2", [quiet * 0.35, 0, 0]);
    put(s, "body", [quiet * 0.09 * deep, 0, 0]);
    put(s, "move", [0, -quiet * build.hip * 0.07, 0]);
  } else {
    put(s, "neck", [0, quiet * side * 0.7, 0]);
    put(s, "head", [quiet * 0.04, quiet * side * 0.8, quiet * side * 0.2]);
    put(s, "chest", [0, quiet * side * 0.15, 0]);
  }
  put(s, "move", [slow * 0.012 * calm, 0, 0]);
  const flick = Math.max(0, Math.sin(m.clock * 2.6 + b.seed) * 6 - 5) * Math.sin(m.clock * 40);
  put(s, side > 0 ? "ear-l" : "ear-r", [flick * 0.25, flick * 0.3, 0]);
};
/** Jusqu'où chacun baisse la tête pour manger. */
const NIBBLE: Partial<Readonly<Record<string, number>>> = { cerf: 1.75, gazelle: 1.75, bouquetin: 1.45, renard: 0.9, heron: 1.3, autruche: 1.7, faisan: 1.1, canard: 0.9, lapin: 0.4, marmotte: 0.5 };

/** Avancement de l'attaque, de 0 à 3 ; `null` hors du combat. */
export function stageOf(b: Beast): number | null {
  if (speciesOf(b.id).animal) return null;
  const beat = BEATS[traitsOf(b).style];
  if (b.mode === "aim") return clamp(b.t / beat.aim);
  if (b.mode === "rush") return 1 + clamp(b.t / beat.rush);
  return b.mode === "daze" ? 2 + clamp(b.t / 0.6) : null;
}
const fight: Layer = ({ b, m, build }, s) => {
  const at = stageOf(b), act = actOf(build.model);
  if (at !== null && act) play(act, s, at, m.clock);
};
/** Étourdie : elle tangue, la tête tourne, les paupières tombent. Essoufflé : l'animal halète, tête basse. */
const giddy: Layer = ({ b, m, gait }, s) => {
  if (b.mode !== "daze" || BEATS[traitsOf(b).style].daze < 0.5) return;
  if (speciesOf(b.id).animal) { put(s, "chest", [Math.sin(m.clock * 14) * 0.035, 0, 0]); put(s, "neck", [0.25, 0, 0]); put(s, "head", [Math.sin(m.clock * 14 - 0.6) * 0.04, 0, 0]); return; }
  const deep = ease((b.t - 0.25) / 0.5), turn = b.t * 4.6;
  put(s, gait === "slither" ? "neck2" : "body", [Math.cos(turn) * 0.09 * deep, 0, Math.sin(turn) * 0.13 * deep]);
  put(s, "head", [(0.16 + Math.cos(turn - 0.9) * 0.2) * deep, 0, Math.sin(turn - 0.9) * 0.28 * deep]);
  put(s, "move", [Math.sin(turn) * 0.04 * deep, -0.03 * deep, 0]);
  pair(s, "arm-*", [0.12 * deep, 0, -0.08 * deep]);
  pair(s, "ear-*", [0, 0, -0.4 * deep]);
  put(s, "face", [0.55 * deep, 0.35 * deep, 0]);
};
/** Le coup reçu : tout le corps part en arrière, puis revient. */
const ouch: Layer = ({ b }, s) => {
  if (b.sore > 0.55 || b.mode === "gone") return;
  const jolt = keyed(b.sore, [[0, 0.35], [0.06, 1], [0.24, -0.25], [0.55, 0]]), side = chance(b.seed, Math.round(b.hp * 10)) > 0.5 ? 1 : -1;
  put(s, "body", [-0.2 * jolt, 0.16 * side * jolt, 0.1 * side * jolt]);
  put(s, "chest", [-0.2 * jolt, 0.12 * side * jolt, 0]);
  put(s, "neck", [-0.15 * jolt, 0, 0]);
  put(s, "head", [-0.32 * jolt, 0.2 * side * jolt, 0.15 * side * jolt]);
  put(s, "move", [0, 0.02 * jolt, -0.09 * jolt]);
  put(s, "shape", [-0.13 * jolt, 0.09 * jolt, 0]);
  pair(s, "arm-*", [-0.45 * jolt, 0, 0.3 * jolt]);
  put(s, "face", [Math.max(0, jolt), Math.max(0, jolt) * 0.8, 0]);
};
/** Moment où la bête vaincue disparaît dans un petit nuage. */
export const POOF = 0.95;
/** Vaincue : elle bascule, rebondit, reste un instant par terre, puis s'en va dans un petit nuage. */
const beaten: Layer = ({ b, build: { hip, girth, model }, gait, m }, s) => {
  if (b.mode !== "gone") return;
  const side = b.seed % 2 < 1 ? 1 : -1, drop = keyed(b.t, [[0, 0], [0.4, 1], [0.52, 0.9], [0.64, 1]]), up = Math.max(0, Math.sin(clamp(b.t / 0.42) * Math.PI)), away = ease((b.t - POOF) / 0.22);
  put(s, "face", [1, 0.6 * (1 - away), 0]);
  put(s, "shape", [0, 0, -away]);
  if (model === "roi") {
    // Le roi ne s'écroule pas : il s'incline, vaincu.
    for (const [name, x] of [["body", 0.16], ["chest", 0.32], ["head", 0.42]] as const) put(s, name, [x * drop, 0, 0]);
    put(s, "whole", [-0.13 * drop, 0, 0]);
    put(s, "shape", [-0.26 * drop, 0.06 * drop, 0]);
    return;
  }
  if (gait === "blob" || gait === "float") { put(s, "shape", [-0.72 * drop, 0.42 * drop, 0]); put(s, "whole", [gait === "float" ? -0.13 * drop : 0, 0, 0]); return; }
  // Les bêtes à carapace finissent sur le dos, les autres sur le côté.
  const over = gait === "legs" ? Math.PI : gait === "wings" ? 2.6 : 1.5;
  put(s, "whole", [up * 0.35 + drop * (girth - hip * Math.cos(over) - (gait === "wings" ? 0.28 : 0)), over * side * drop, 0]);
  put(s, "head", [-0.2 * drop, 0, -0.25 * side * drop]);
  const kick = Math.sin(m.clock * 17) * 0.05 * (1 - away) * drop;
  for (const [i, paw] of ["fl", "fr", "bl", "br", "l", "r", "l1", "l2", "l3", "l4", "r1", "r2", "r3", "r4"].entries()) put(s, `paw-${paw}`, [0, hip * 0.3 * drop + (i % 2 ? kick : -kick), 0]);
  pair(s, "arm-*", [-0.6 * drop, 0, 0.25 * drop]);
  pair(s, "wing-*", [0, 0, 0.5 * drop]);
};
/** Un clignement de temps en temps ; les yeux ne restent jamais figés. */
const blink = ({ clock }: Motion, seed: number): number => { const t = (clock + seed) % (2.6 + (seed % 3) * 0.7); return t < 0.16 ? Math.sin((t / 0.16) * Math.PI) : 0; };
/** Le crapaud en plein saut : les pattes arrière poussent, puis reviennent sous lui. */
function soar(b: Beast, build: Build, s: Sheet): void {
  if (b.y <= 0) return;
  const k = clamp(b.t / BEATS.hop.rush), back = keyed(k, [[0, 0], [0.25, 1], [0.6, 0.6], [1, -0.2]]), fore = keyed(k, [[0, 0], [0.3, -0.4], [0.8, 0.9], [1, 0.4]]);
  for (const paw of ["bl", "br"]) put(s, `paw-${paw}`, [0, build.hip * 0.1 * back, -build.hip * 1.6 * back]);
  for (const paw of ["fl", "fr"]) put(s, `paw-${paw}`, [0, build.hip * 0.35, build.hip * 0.8 * fore]);
}

const gaitOf = (b: Beast): Gait => traitsOf(b).boss?.gait ?? speciesOf(b.id).gait;
/** La pose complète. */
export function poseOf(b: Beast, m: Motion, build: Build): Sheet {
  const gait = gaitOf(b), s: Sheet = {}, go = b.mode === "gone" ? 0 : ease(Math.max(Math.abs(m.speed) / 0.35, Math.abs(m.spin) / 3)), look: Look = { b, m, build, gait, go, pace: paceOf(m.speed, build.hip), step: m.phase * TAU, slow: Math.sin(m.clock * 1.4) };
  if (b.y > SKY) { glide(look, s); return s; }
  (build.model === "croco" ? crawl : WAYS[gait])(look, s);
  for (const layer of [idle, fight, giddy, ouch, beaten]) layer(look, s);
  soar(b, build, s);
  put(s, "face", [blink(m, b.seed), 0, 0]);
  return s;
}
/** Temps du fondu quand la bête change d'humeur. L'attaque part presque sans fondu, pour rester nette. */
export const fadeOf = (mode: Mode): number => ({ rush: 0.07, gone: 0.08, aim: 0.18, daze: 0.2 })[mode as string] ?? 0.28;
