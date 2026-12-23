/** Ce que l'œil suit d'une bête : sa vraie vitesse, son pas, et tout ce qui traîne derrière elle (queue, oreilles, bandelettes). Calculs seulement. */
import type { Beast } from "./rules";

export const clamp = (v: number, low = 0, high = 1): number => Math.min(high, Math.max(low, v));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Part et arrive en douceur. */
export const ease = (t: number): number => { const k = clamp(t); return k * k * (3 - 2 * k); };
/** Rejoint une valeur sans à-coup, au même rythme quelle que soit la fluidité de l'écran. */
export const settle = (from: number, to: number, pull: number): number => mix(to, from, Math.exp(-pull));
/** Suit des repères [moment, valeur], avec une arrivée douce sur chacun. */
export function keyed(t: number, marks: readonly (readonly [at: number, value: number])[]): number {
  const next = marks.findIndex(([at]) => at > t), last = marks[next - 1];
  if (next < 0) return marks[marks.length - 1]?.[1] ?? 0;
  const to = marks[next];
  return last && to ? mix(last[1], to[1], ease((t - last[0]) / (to[0] - last[0]))) : to?.[1] ?? 0;
}

/** Un ressort : il court après `goal`, le dépasse un peu et revient. */
export interface Spring { at: number; speed: number }
export function spring({ at, speed }: Spring, goal: number, stiff: number, dt: number): Spring {
  const steps = Math.max(1, Math.ceil(dt / 0.012)), h = Math.min(dt, 0.1) / steps, damp = Math.sqrt(stiff) * 0.75;
  let x = at, v = speed;
  for (let i = 0; i < steps; i++) { v += ((goal - x) * stiff - v * damp) * h; x += v * h; }
  return { at: x, speed: v };
}

/** Trois retards, du plus vif au plus mou : la base de la queue, son milieu, son bout. */
const SLACK = [150, 80, 45] as const;
export interface Lag { /** Retard sur le côté, quand la bête tourne. */ yaw: Spring; /** Retard en hauteur, quand elle monte ou descend. */ dip: Spring; /** Retard d'avant en arrière, quand elle démarre ou freine. */ surge: Spring }
export interface Motion {
  /** Vitesse vers l'avant, en longueurs du modèle par seconde ; négative à reculons. */
  speed: number;
  /** Vitesse à laquelle elle tourne, en radians par seconde. */
  spin: number;
  /** Avancement du pas, en cycles. */
  phase: number;
  clock: number;
  lags: readonly Lag[];
  was: { x: number; y: number; z: number; heading: number; rise: number } | null;
}
const still = (): Lag => ({ yaw: { at: 0, speed: 0 }, dip: { at: 0, speed: 0 }, surge: { at: 0, speed: 0 } });
export const rest = (seed: number): Motion => ({ speed: 0, spin: 0, phase: (seed * 0.37) % 1, clock: seed * 1.7, lags: SLACK.map(still), was: null });

/** Au-delà, ce n'est plus une course mais une remise en place. */
const LEAP = 16;
const round = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Observe la bête entre deux images. `cadence` donne le nombre de pas par seconde pour une vitesse. */
export function follow(m: Motion, b: Beast, { dt, size, cadence }: { dt: number; size: number; cadence: (speed: number, spin: number) => number }): Motion {
  const now = { x: b.at.x, y: b.y, z: b.at.z, heading: b.heading, rise: 0 };
  if (dt < 1e-4 || !m.was) return { ...m, clock: m.clock + dt, was: { ...now, rise: m.was?.rise ?? 0 } };
  const ahead = ((now.x - m.was.x) * Math.sin(b.heading) + (now.z - m.was.z) * Math.cos(b.heading)) / dt, jumped = Math.abs(ahead) > LEAP;
  const speed = settle(m.speed, jumped ? m.speed : ahead / size, dt * 14), spin = settle(m.spin, clamp(round(b.heading - m.was.heading) / dt, -7, 7), dt * 12), rise = (now.y - m.was.y) / dt / size, push = clamp((speed - m.speed) / dt, -30, 30);
  const lags = m.lags.map(({ yaw, dip, surge }, i) => { const stiff = SLACK[i] ?? 45; return { yaw: spring(yaw, -spin * 0.13, stiff, dt), dip: spring(dip, -clamp(rise, -6, 6) * 0.14, stiff, dt), surge: spring(surge, push * 0.022, stiff, dt) }; });
  return { speed, spin, phase: m.phase + cadence(speed, spin) * dt, clock: m.clock + dt, lags, was: { ...now, rise } };
}
