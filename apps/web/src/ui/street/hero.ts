/** La marche du héros et la caméra qui le suit. Aucun rendu ici. */
import { floorAt, indoors, reachOf, type Spot, stepTo, type Town } from "./ground";

export interface Runner { at: Spot; y: number; vy: number; heading: number; speed: number; grounded: boolean }
export interface Eye { yaw: number; tilt: number; reach: number }
export interface Push { x: number; y: number; jump: boolean; /** Sur sa monture. */ ride?: boolean }

/** Vitesse de course, en mètres par seconde. */
export const RUN = 4.4;
/** Dehors, il court plus vite : les villes sont loin. */
export const STRIDE = 6.4;
/** Sur sa monture, il va plus vite encore. */
export const GALLOP = 10.5;
const LEAP = 5.4, GRAVITY = 16;
const TILT = { low: 0.06, high: 0.95 } as const;
export const DEPART: Runner = { at: { x: 0.3, z: 19.5 }, y: 0, vy: 0, heading: Math.PI, speed: 0, grounded: true };
export const EYE: Eye = { yaw: 0.12, tilt: 0.26, reach: 3.9 };

const turnTo = (from: number, to: number, t: number): number => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * t;
const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

export function stepRunner(town: Town, r: Runner, push: Push & { yaw: number }, dt: number): Runner {
  const force = Math.min(1, Math.hypot(push.x, push.y)), going = force > 0.08;
  const heading = going ? turnTo(r.heading, Math.atan2(push.x, push.y) * -1 + push.yaw + Math.PI, ease(12, dt)) : r.heading;
  const pace = push.ride ? GALLOP : town.wide && !town.wide.inside(r.at) ? STRIDE : RUN;
  const speed = r.speed + ((going ? force * pace : 0) - r.speed) * ease(going ? 9 : 14, dt);
  const at = stepTo(town, r.at, Math.sin(heading) * speed * dt, Math.cos(heading) * speed * dt), floor = floorAt(town, at);
  if (push.jump && r.grounded) return { at, heading, speed, y: r.y, vy: LEAP, grounded: false };
  if (r.grounded) return { at, heading, speed, y: r.y + (floor - r.y) * ease(26, dt), vy: 0, grounded: true };
  const vy = r.vy - GRAVITY * dt, y = r.y + vy * dt, landed = y <= floor && vy < 0;
  return { at, heading, speed, y: landed ? floor : y, vy: landed ? 0 : vy, grounded: landed };
}

/** La caméra tourne au doigt, revient doucement dans le dos quand on court, et se rapproche à l'intérieur. */
export function stepEye(town: Town, eye: Eye, r: Runner, drag: { turn: number; tilt: number; dt: number }): Eye {
  const { dt } = drag;
  const back = r.speed > 1 ? ease(0.9, dt) : 0, free = eye.yaw - drag.turn;
  const yaw = drag.turn === 0 ? turnTo(free, r.heading + Math.PI, back * Math.abs(Math.sin(free - r.heading))) : free;
  const tilt = Math.min(TILT.high, Math.max(TILT.low, eye.tilt + drag.tilt)), room = reachOf(town, r.at, yaw, indoors(town, r.at) ? 3 : 4.1);
  return { yaw, tilt, reach: room < eye.reach ? room : eye.reach + (room - eye.reach) * ease(3, dt) };
}
export interface Shot { x: number; y: number; z: number; lookY: number }
export function shotOf(eye: Eye, r: Runner): Shot {
  const flat = eye.reach * Math.cos(eye.tilt * 0.6);
  return { x: r.at.x + Math.sin(eye.yaw) * flat, z: r.at.z + Math.cos(eye.yaw) * flat, y: r.y + 1.15 + eye.reach * Math.sin(eye.tilt), lookY: r.y + 1.12 };
}
export const motionOf = (r: Runner, ride = false): { name: string; speed: number } => {
  if (ride) return { name: "Sitting_Idle_Loop", speed: 1 };
  if (!r.grounded) return { name: "Jump_Loop", speed: 1 };
  if (r.speed < 0.25) return { name: "Idle_Loop", speed: 1 };
  return r.speed < 2 ? { name: "Walk_Loop", speed: Math.max(0.7, r.speed / 1.1) } : { name: "Jog_Fwd_Loop", speed: Math.min(1.45, Math.max(0.8, r.speed / 3.6)) };
};
