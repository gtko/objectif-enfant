/** Les pas : où se pose chaque pied, et quand. Le pied posé recule exactement à la vitesse du sol : il ne glisse pas. */
import { clamp, ease, mix } from "./motion";

/** Une patte au repos, dans le repère du modèle. */
export interface Paw { name: string; x: number; z: number }
export interface Walk { phase: number; speed: number; spin: number; /** Hauteur des hanches. */ hip: number }
/** four : marche, trot puis galop. crawl : ventre à terre. hop : les deux pieds ensemble. two : un pied après l'autre. many : une patte sur deux. */
export type Step = "four" | "crawl" | "hop" | "two" | "many";
export interface Foot { x: number; y: number; z: number; /** Pointe vers le bas quand il pousse, vers le haut quand il se pose. */ tip: number }

/** Départ de chaque patte dans le cycle, à la marche, au trot, au galop. */
const FOUR: Readonly<Record<string, readonly [number, number, number]>> = { bl: [0, 0, 0], fl: [0.25, 0.5, 0.5], br: [0.5, 0.5, 0.1], fr: [0.75, 1, 0.62] };
const HOP: Readonly<Record<string, number>> = { bl: 0, br: 0.04, fl: 0.42, fr: 0.48, l: 0, r: 0.05 };
/** Allure de 0 (marche) à 2 (galop), selon la vitesse et la longueur des pattes. */
export const paceOf = (speed: number, hip: number): number => { const v = Math.abs(speed) / Math.sqrt(9.8 * Math.max(0.08, hip)); return v < 1.6 ? ease((v - 0.55) / 0.5) : 1 + ease((v - 1.6) / 0.6); };
export function startOf(kind: Step, paw: string, pace: number): number {
  if (kind === "hop") return HOP[paw] ?? 0;
  if (kind === "two") return paw === "r" ? 0.5 : 0;
  if (kind === "many") { const rank = Number(paw.slice(1)); return ((rank + (paw.startsWith("r") ? 1 : 0)) % 2) * 0.5 + rank * 0.06; }
  const [walk, trot, gallop] = FOUR[paw] ?? [0, 0, 0], top = kind === "crawl" ? Math.min(1, pace) : pace;
  return top < 1 ? mix(walk, trot, top) : mix(trot, gallop, top - 1);
}
/** Part du cycle où le pied est au sol. */
export const dutyOf = (kind: Step, pace: number): number => (kind === "hop" ? 0.42 : kind === "many" ? 0.6 : kind === "two" ? mix(0.62, 0.4, clamp(pace)) : pace < 1 ? mix(0.68, 0.5, pace) : mix(0.5, 0.34, pace - 1));
/** Cycles par seconde : le pas s'allonge d'abord, puis il s'accélère. */
export function cadence(kind: Step, hip: number, speed: number, spin = 0): number {
  const v = Math.abs(speed), pace = paceOf(v, hip), reach = hip * mix(0.95, 1.7, clamp(pace / 2)) * (kind === "hop" ? 1.5 : 1), calm = 0.62 / Math.sqrt(Math.max(0.08, hip));
  const need = (v * dutyOf(kind, pace)) / Math.max(0.08, reach), turn = Math.abs(spin) * 0.35;
  return Math.min(5.2, Math.max(need, v > 0.04 ? calm : 0, turn));
}

/** Écart du pied par rapport à sa place au repos. */
export function footOf(kind: Step, paw: Paw, { phase, speed, spin, hip }: Walk): Foot {
  const pace = paceOf(speed, hip), duty = dutyOf(kind, pace), rate = cadence(kind, hip, speed, spin), t = (((phase + startOf(kind, paw.name, pace)) % 1) + 1) % 1;
  if (rate === 0) return { x: 0, y: 0, z: 0, tip: 0 };
  // Course du pied posé : l'avance du corps, plus ce que fait le demi-tour à cet endroit.
  const half = duty / rate / 2, dx = clamp(spin * paw.z * half, -hip, hip), dz = clamp((speed - spin * paw.x) * half, -hip * 1.25, hip * 1.25), far = Math.min(1, Math.hypot(dx, dz) / (hip * 0.25));
  if (t < duty) { const k = 1 - (2 * t) / duty; return { x: dx * k, y: 0, z: dz * k, tip: Math.max(0, -k - 0.55) * 1.1 * far }; }
  const s = (t - duty) / (1 - duty), k = 2 * ease(s) - 1, up = Math.sin(Math.PI * Math.min(1, s * 1.08) ** 0.85);
  return { x: dx * k, y: Math.max(0, up) * hip * mix(0.2, 0.42, clamp(pace / 2)) * far, z: dz * k, tip: (mix(0.9, -0.35, ease(s)) * (0.4 + pace * 0.4)) * far };
}
