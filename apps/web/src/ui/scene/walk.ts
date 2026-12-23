/** La marche du héros : vitesse, saut, pentes, eau et obstacles. Aucun rendu, donc facile à vérifier. */
export interface Solid { x: number; z: number; r: number }
export interface Ground {
  /** Hauteur où l'on pose le pied, pont compris. */
  floor: (x: number, z: number) => number;
  solids: readonly Solid[];
  /** En dessous de cette hauteur, l'eau est trop profonde. */
  deep: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}
export interface Walker { x: number; y: number; z: number; vy: number; heading: number; speed: number; grounded: boolean }
export interface Steer { dx: number; dz: number; jump: boolean }

export const RUN = 5.2;
export const GRAVITY = 21;
export const LEAP = 8.2;
const BODY = 0.32;
/** Montée la plus raide que l'on grimpe à pied : hauteur gagnée sur `AHEAD` mètres. */
const AHEAD = 0.4, CLIMB = 0.5;

const inside = ({ bounds: b }: Ground, x: number, z: number): boolean => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ;

/** Peut-on avancer de `from` vers (x, z) ? */
function open(ground: Ground, from: Walker, x: number, z: number): boolean {
  if (!inside(ground, x, z) || ground.floor(x, z) < ground.deep) return false;
  const dx = x - from.x, dz = z - from.z, len = Math.hypot(dx, dz) || 1;
  return ground.floor(from.x + (dx / len) * AHEAD, from.z + (dz / len) * AHEAD) - from.y < CLIMB;
}

/** Repousse hors des troncs et des murs. */
export function pushOut(solids: readonly Solid[], x: number, z: number, body = BODY): { x: number; z: number } {
  let px = x, pz = z;
  for (const s of solids) {
    const dx = px - s.x, dz = pz - s.z, min = s.r + body, d = Math.hypot(dx, dz);
    if (d >= min) continue;
    const out = d > 0.001 ? min / d : 0;
    px = out ? s.x + dx * out : s.x + min;
    pz = out ? s.z + dz * out : s.z;
  }
  return { x: px, z: pz };
}

const turnTo = (from: number, to: number, t: number): number => {
  const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + gap * t;
};

/** Position après un pas : contre une pente ou une rive, on glisse le long au lieu de se figer. */
function advance(ground: Ground, w: Walker, vx: number, vz: number): { x: number; z: number } {
  const tries = [[vx, vz], [vx, 0], [0, vz]] as const;
  const way = Math.hypot(vx, vz) > 0.0003 ? tries.find(([dx, dz]) => open(ground, w, w.x + dx, w.z + dz)) : undefined;
  const out = pushOut(ground.solids, w.x + (way?.[0] ?? 0), w.z + (way?.[1] ?? 0));
  return inside(ground, out.x, out.z) && ground.floor(out.x, out.z) >= ground.deep ? out : { x: w.x, z: w.z };
}

/** Hauteur après un pas : saut, chute, ou pieds qui épousent les descentes douces. */
function settle(w: Walker, jump: boolean, dt: number, floor: number): Pick<Walker, "y" | "vy" | "grounded"> {
  if (jump && w.grounded) return { y: w.y + LEAP * dt, vy: LEAP, grounded: false };
  const vy = w.grounded ? 0 : w.vy - GRAVITY * dt, y = w.y + vy * dt;
  return y <= floor || (w.grounded && y - floor < 0.4) ? { y: floor, vy: 0, grounded: true } : { y, vy, grounded: false };
}

export function stepWalker(w: Walker, steer: Steer, dt: number, ground: Ground): Walker {
  const push = Math.min(1, Math.hypot(steer.dx, steer.dz)), moving = push > 0.08;
  const speed = w.speed + ((moving ? push * RUN : 0) - w.speed) * Math.min(1, dt * (moving ? 9 : 14));
  const heading = moving ? turnTo(w.heading, Math.atan2(steer.dx, steer.dz), Math.min(1, dt * 12)) : w.heading;
  const { x, z } = advance(ground, w, Math.sin(heading) * speed * dt, Math.cos(heading) * speed * dt);
  return { x, z, heading, speed, ...settle(w, steer.jump, dt, ground.floor(x, z)) };
}

/** Raccourcit le recul de la caméra quand un gros obstacle la sépare du héros. */
export function clearReach(solids: readonly Solid[], from: { x: number; z: number }, yaw: number, reach: number): number {
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  let best = reach;
  for (const s of solids) {
    if (s.r < 0.9) continue;
    const ox = s.x - from.x, oz = s.z - from.z, along = ox * dx + oz * dz, off = Math.abs(ox * dz - oz * dx);
    if (along > 0 && along - s.r < best && off < s.r) best = Math.max(1.6, along - Math.sqrt(s.r * s.r - off * off) - 0.2);
  }
  return best;
}
