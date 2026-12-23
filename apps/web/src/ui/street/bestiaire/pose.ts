/** Comment chaque bête se tient : angles des pièces selon ce qu'elle fait. Calculs seulement, sans three.js. */
import type { Beast, Mode } from "./rules";
import { BEATS, traitsOf } from "./rules";
import { type Gait, speciesOf } from "./species";

/** Angles d'une pièce autour de son articulation : x penche en avant, y tourne, z balance sur le côté. */
export type Turn = [x: number, y: number, z: number];
export interface Pose {
  /** Hauteur, penché en avant, roulis, étirement vers le haut. */
  lift: number; lean: number; roll: number; tall: number;
  parts: Record<string, Turn>;
}
/** `stride` avance avec la marche, `clock` avec le temps. */
export interface Beat { stride: number; clock: number }

/** Pas par seconde dans chaque état. */
const TEMPO: Readonly<Record<Mode, number>> = { roam: 5, chase: 9, aim: 0, rush: 19, daze: 2, flee: 17, home: 8, gone: 0 };
/** Amplitude du pas. */
const SWING: Readonly<Record<Mode, number>> = { roam: 0.3, chase: 0.45, aim: 0, rush: 0.75, daze: 0, flee: 0.8, home: 0.4, gone: 0 };
/** La bête marche-t-elle vraiment ? Au repos, les pattes s'arrêtent. */
const moving = (b: Beast): boolean => !(b.mode === "roam" && b.t % 3.2 > 3.2 * 0.55) && !(b.mode === "daze" && !speciesOf(b.id).animal);
export const tempoOf = (b: Beast): number => (moving(b) ? TEMPO[b.mode] || 4 : 0);
const swingOf = (b: Beast): number => (moving(b) ? SWING[b.mode] || (b.mode === "daze" ? 0.25 : 0) : 0);

const mirror = (name: string, x: number, y: number, z: number): Record<string, Turn> => ({ [`${name}-l`]: [x, y, z], [`${name}-r`]: [x, -y, -z] });
const opposed = (name: string, swing: number): Record<string, Turn> => ({ [`${name}-l`]: [swing, 0, 0], [`${name}-r`]: [-swing, 0, 0] });
/** Avancement de l'attaque ou de la préparation, de 0 à 1. */
function share(b: Beast): number {
  const beat = BEATS[traitsOf(b).style], whole = b.mode === "aim" ? beat.aim : b.mode === "rush" ? beat.rush : 0;
  return whole ? Math.min(1, b.t / whole) : 0;
}

type Move = (b: Beast, beat: Beat) => Partial<Pose>;
function quad(b: Beast, { stride, clock }: Beat): Partial<Pose> {
  const w = swingOf(b), step = Math.sin(stride) * w, parts: Record<string, Turn> = { "leg-fl": [step, 0, 0], "leg-br": [step, 0, 0], "leg-fr": [-step, 0, 0], "leg-bl": [-step, 0, 0], tail: [0, Math.sin(clock * 3) * 0.25, 0], tail2: [0, Math.sin(clock * 3 - 0.8) * 0.3, 0] };
  // Il gratte le sol d'une patte avant de charger.
  if (b.mode === "aim") { parts["leg-fl"] = [Math.max(0, Math.sin(b.t * 11)) * -0.7, 0, 0]; parts.jaw = [0.5 * share(b), 0, 0]; }
  if (b.mode === "rush") parts.jaw = [0.25 + Math.sin(clock * 20) * 0.2, 0, 0];
  return { lift: Math.abs(Math.sin(stride)) * w * 0.1, parts };
}
/** Lapin, marmotte, crapaud : tout le corps bondit. */
function bound(b: Beast, { stride, clock }: Beat): Partial<Pose> {
  const w = swingOf(b), up = Math.abs(Math.sin(stride * 0.5)), kick = Math.cos(stride * 0.5) * w, air = b.y > 0 ? 0.9 : 0, crouch = b.mode === "aim" ? share(b) * 0.2 : 0;
  return {
    lift: up * w * 0.35, lean: kick * -0.25 - air * 0.25, tall: 1 - crouch + (b.y > 0 ? 0.1 : 0),
    parts: { "leg-fl": [-kick - air, 0, 0], "leg-fr": [-kick - air, 0, 0], "leg-bl": [kick + air, 0, 0], "leg-br": [kick + air, 0, 0], ...mirror("leg", kick, 0, 0), ...mirror("arm", Math.sin(clock * 2) * 0.1 - kick * 0.5, 0, 0), ...mirror("ear", w > 0.6 ? -0.7 : Math.sin(clock * 2.3) * 0.08, 0, 0), jaw: [Math.sin(clock * 5) * 0.06 - crouch * 0.8, 0, 0] },
  };
}
/** Bras levés pendant la préparation, abattus pendant l'attaque. */
function arms(b: Beast, stride: number): Record<string, Turn> {
  if (b.mode === "aim") return mirror("arm", -1.5 * share(b), 0, 0.15 * share(b));
  if (b.mode === "rush") return mirror("arm", -1.5 + 2.1 * Math.min(1, share(b) * 2.5), 0, 0);
  return opposed("arm", -Math.sin(stride) * swingOf(b) * 0.7);
}
function biped(b: Beast, { stride, clock }: Beat): Partial<Pose> {
  const w = swingOf(b), flap = Math.sin(clock * (b.mode === "rush" ? 16 : 3)) * 0.22;
  return { lift: Math.abs(Math.sin(stride)) * w * 0.08, roll: Math.sin(stride) * w * 0.12, tall: 1 + Math.sin(clock * 2.4) * 0.012, parts: { ...opposed("leg", Math.sin(stride) * w), ...arms(b, stride), ...mirror("wing", 0, 0, flap), tail: [0, Math.sin(clock * 2.2) * 0.22, 0] } };
}
/** L'épouvantail saute sur son piquet. */
function pole(b: Beast, { stride, clock }: Beat): Partial<Pose> {
  const w = swingOf(b);
  return { lift: Math.abs(Math.sin(stride * 0.7)) * w * 0.5, roll: Math.sin(clock * 1.7) * 0.06 + Math.sin(stride * 0.7) * w * 0.2, parts: b.mode === "aim" || b.mode === "rush" ? arms(b, stride) : mirror("arm", 0, 0, Math.sin(clock * 3) * 0.15) };
}
function bird(b: Beast, { stride, clock }: Beat): Partial<Pose> {
  const w = swingOf(b), fast = b.mode === "flee", flap = fast ? 1 + Math.sin(clock * 26) * 0.7 : 0.02;
  return { lift: Math.abs(Math.sin(stride)) * w * 0.12, parts: { ...opposed("leg", Math.sin(stride) * w), ...mirror("wing", 0, 0, flap), head: [Math.sin(stride * 2) * w * 0.12, 0, 0], tail: [Math.sin(clock * 2) * 0.06, 0, 0] } };
}
function wings(b: Beast, { clock }: Beat): Partial<Pose> {
  const low = b.mode === "daze" ? -0.45 : b.mode === "rush" ? -0.35 * Math.sin(share(b) * Math.PI) : 0, buzz = b.id === "guepe" ? 60 : b.mode === "daze" ? 7 : 13;
  return { lift: 0.25 + Math.sin(clock * 3) * 0.08 + low, lean: b.mode === "rush" ? 0.35 : b.mode === "aim" ? -0.3 * share(b) : 0.05, parts: { ...mirror("wing", 0, 0, Math.sin(clock * buzz) * (b.id === "guepe" ? 0.45 : 0.7)), tail: [b.mode === "rush" ? 0.7 : Math.sin(clock * 3) * 0.08, 0, 0] } };
}
function float(b: Beast, { clock }: Beat): Partial<Pose> {
  return { lift: 0.12 + Math.sin(clock * 2.1) * 0.08, lean: b.mode === "chase" ? 0.12 : b.mode === "rush" ? 0.25 : 0, roll: Math.sin(clock * 1.6) * 0.05, tall: 1 + Math.sin(clock * 7) * 0.025, parts: { ...(b.mode === "aim" || b.mode === "rush" ? arms(b, 0) : mirror("arm", Math.sin(clock * 2) * 0.15, 0, Math.sin(clock * 2.6) * 0.1)), head: [0, 0, Math.sin(clock * 5) * 0.07], tail: [Math.sin(clock * 4) * 0.14, 0, Math.sin(clock * 3.1) * 0.16] } };
}
/** Araignée, crabe, scorpion : les pattes avancent une sur deux. */
function legs(b: Beast, { stride, clock }: Beat): Partial<Pose> {
  const w = swingOf(b), parts: Record<string, Turn> = {};
  for (const [side, sign] of [["l", 1], ["r", -1]] as const) for (let i = 1; i <= 4; i++) {
    const phase = stride * 1.4 + (i % 2) * Math.PI + (sign > 0 ? 0 : Math.PI);
    parts[`leg-${side}${i}`] = [0, Math.sin(phase) * w * 0.7, Math.max(0, Math.cos(phase)) * w * 0.5 * sign];
  }
  const ready = share(b), curl = b.mode === "aim" ? -0.12 * ready : b.mode === "rush" ? 0.3 : Math.sin(clock * 2) * 0.03;
  // Le dard du scorpion se replie puis pique ; l'abdomen de l'araignée bat doucement.
  for (const name of ["tail", "tail2", "tail3", "tail4"]) parts[name] = [b.id === "scorpion" ? curl : Math.sin(clock * 2.4) * 0.05, 0, 0];
  const claw = b.mode === "aim" ? 0.55 * ready : b.mode === "rush" ? -0.35 : Math.sin(clock * 2.2) * 0.1;
  return { lift: Math.abs(Math.sin(stride)) * w * 0.05, parts: { ...parts, ...mirror("arm", -claw * 0.8, claw, 0) } };
}
function slither(b: Beast, { stride, clock }: Beat): Partial<Pose> {
  const w = 0.16 + swingOf(b) * 0.45, parts: Record<string, Turn> = {};
  ["tail", "tail2", "tail3", "tail4", "tail5"].forEach((name, i) => { parts[name] = [0, Math.sin(stride + clock * 1.5 - i * 1.1) * w, 0]; });
  parts.head = [b.mode === "aim" ? -0.4 * share(b) : b.mode === "rush" ? 0.35 : Math.sin(clock * 1.9) * 0.06, Math.sin(clock * 1.3) * 0.15, 0];
  return { lean: b.mode === "rush" ? 0.12 : 0, parts };
}
function blob(b: Beast, { clock }: Beat): Partial<Pose> {
  return { tall: b.y > 0 ? 1.16 : 1 - (b.mode === "aim" ? share(b) * 0.3 : 0) + Math.sin(clock * 4) * 0.04, parts: {} };
}
const MOVES: Readonly<Record<Gait, Move>> = { quad, bound, biped, pole, bird, wings, float, legs, slither, blob };

/** Tête : baissée pour charger, dodelinante quand la bête est étourdie. */
function nod(b: Beast, clock: number): Turn {
  if (b.mode === "daze" && !speciesOf(b.id).animal) return [0.16 + Math.sin(b.t * 5) * 0.14, Math.sin(b.t * 7) * 0.3, 0];
  if (traitsOf(b).style === "charge" && (b.mode === "aim" || b.mode === "rush")) return [0.32, 0, 0];
  return [Math.sin(clock * 1.7) * 0.04, b.mode === "roam" ? Math.sin(clock * 0.8) * 0.25 : 0, 0];
}
export function poseOf(b: Beast, beat: Beat): Pose {
  const gait = traitsOf(b).boss?.gait ?? speciesOf(b.id).gait, base: Pose = { lift: 0, lean: 0, roll: 0, tall: 1, parts: {} }, made = { ...base, ...MOVES[gait](b, beat) }, hit = Math.max(0, 0.25 - b.sore);
  // Ce que la gelée porte sur elle suit son corps ; les autres têtes bougent seules.
  const head: Record<string, Turn> = gait === "blob" ? {} : { head: nod(b, beat.clock) };
  return { ...made, tall: made.tall * (1 - hit * 1.2), parts: { ...head, ...made.parts } };
}
