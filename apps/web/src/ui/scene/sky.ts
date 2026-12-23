/** Le ciel et ce qui y vit : dégradé, étoiles, astre, nuages, îles flottantes, lucioles et feux d'artifice. */
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, Group, Mesh, Points, PointsMaterial, ShaderMaterial,
  SphereGeometry, Vector3,
} from "three";
import { dice, halo, Kit } from "./kit";
import { look } from "./look";
import type { Palette } from "./palette";

const SKY_VERTEX = `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FRAGMENT = `
varying vec3 vDir;
uniform vec3 zenith, sky, horizon, sun, sunDir;
uniform float stars, time;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(horizon, sky, smoothstep(0.02, 0.26, h));
  col = mix(col, zenith, smoothstep(0.2, 0.62, h));
  float s = max(dot(d, sunDir), 0.0);
  col += sun * (smoothstep(0.9975, 0.9985, s) * 0.9 + pow(s, 48.0) * 0.32 + pow(s, 6.0) * 0.12);
  vec3 cell = floor(d * 130.0);
  float star = step(0.9965, hash(cell)) * smoothstep(0.55, 0.1, length(fract(d * 130.0) - 0.5));
  col += star * stars * smoothstep(0.08, 0.3, h) * (0.65 + 0.35 * sin(time * 2.0 + hash(cell.zxy) * 40.0));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export interface Living { object: Group | Mesh | Points; update: (t: number, dt: number) => void }

export function skyDome(p: Palette): Living {
  const time = { value: 0 };
  const material = new ShaderMaterial({
    vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, side: BackSide, depthWrite: false, fog: false,
    uniforms: {
      zenith: { value: new Color(p.zenith) }, sky: { value: new Color(p.sky) }, horizon: { value: new Color(p.horizon) }, sun: { value: new Color(p.sun) },
      sunDir: { value: new Vector3(...(p.moment === "night" ? [0.42, 0.42, -0.8] as const : p.sunAt)).normalize() }, stars: { value: p.stars }, time,
    },
  });
  const object = new Mesh(new SphereGeometry(190, 24, 16), material);
  object.renderOrder = -1;
  return { object, update: (t) => { time.value = t; } };
}

/** Gros nuages joufflus : boules lisses, dessous bleuté. */
export function clouds(color: number): Living {
  const object = new Group(), roll = dice(5), puff = look({ edge: 0.2 });
  puff.emissive.setHex(color).multiplyScalar(0.42);
  puff.fog = false;
  for (let i = 0; i < 9; i++) {
    const kit = new Kit(), wide = 4 + Math.floor(roll() * 3);
    for (let k = 0; k < wide; k++) {
      const mid = 1 - Math.abs(k / (wide - 1) - 0.5) * 1.3, r = 1.5 + mid * 2 + roll() * 0.7;
      kit.ball(r, color, { at: [(k - wide / 2) * 2.5, r * 0.55, roll() * 1.6], size: [1.1, 0.95, 0.9] });
      kit.ball(r * 0.62, color, { at: [(k - wide / 2) * 2.5 + 1.2, r * 0.32, 1.9 + roll()] });
    }
    const cloud = kit.mesh(puff);
    cloud.castShadow = cloud.receiveShadow = false;
    cloud.position.set(-76 + i * 19, 25 + roll() * 15, -58 - roll() * 30);
    object.add(cloud);
  }
  return { object, update: (_t, dt) => { for (const c of object.children) c.position.x = c.position.x > 84 ? -84 : c.position.x + dt * 0.55; } };
}

/** Îlots suspendus : roche en goutte, prairie, arbre rond et cristaux. */
export function islands(): Living {
  const object = new Group(), skin = look({ edge: 0.45 });
  const spots: readonly (readonly [number, number, number, number])[] = [[-17, 17, -36, 1.05], [24, 20, -42, 1.35], [17, 14, -24, 0.55]];
  for (const [x, y, z, s] of spots) {
    const isle = new Kit()
      .spin([[0, -4.4], [0.35, -3.7], [0.9, -2.6], [1.7, -1.5], [2.5, -0.6], [2.7, -0.1]], 0xc79a72, {}, 14)
      .cone([0.8, 1.9], 0xb58763, { turn: [Math.PI, 0, 0.1], at: [-1.3, -2, 0.4] })
      .spin([[2.6, -0.45], [2.95, -0.1], [2.8, 0.25], [1.8, 0.45], [0, 0.55]], 0x7fd03c, {}, 24)
      .spin([[0.3, 0.3], [0.18, 0.8], [0.16, 1.6]], 0x9a6238, { at: [-0.7, 0, 0] }, 9)
      .ball(1.05, 0x5fc23a, { at: [-0.7, 2.3, 0] }).ball(0.75, 0x86d944, { at: [-0.1, 2.75, 0.3] }).ball(0.7, 0x4fae3a, { at: [-1.4, 2.05, 0.3] })
      .cone([0.32, 1.6], 0x5ff2ff, { at: [1.2, 1.1, 0.4], turn: [0, 0, -0.25] }, 6).cone([0.22, 1], 0x9ff7ff, { at: [1.6, 0.85, 0.7], turn: [0.2, 0, -0.5] }, 6)
      .mesh(skin);
    isle.castShadow = false;
    isle.position.set(x, y, z);
    isle.scale.setScalar(s);
    object.add(isle);
  }
  return {
    object,
    update: (t) => object.children.forEach((c, i) => { c.position.y = (spots[i]?.[1] ?? 0) + Math.sin(t * 0.5 + i * 2) * 0.5; c.rotation.y = t * 0.05 + i; }),
  };
}

function dots(count: number, color: number, size: number): Points<BufferGeometry, PointsMaterial> {
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(count * 3), 3));
  const object = new Points(geo, new PointsMaterial({ color, size, transparent: true, opacity: 0.9, map: halo(), blending: AdditiveBlending, depthWrite: false, fog: false }));
  object.frustumCulled = false;
  return object;
}

/** Lucioles et braises qui montent doucement dans toute la vallée. */
export function sparks(lights: number): Living {
  const count = 150, roll = dice(11);
  const object = dots(count, 0xffd27a, 0.34);
  object.material.opacity = 0.25 + lights * 0.65;
  const seeds = Array.from({ length: count }, () => [(roll() - 0.5) * 50, roll() * 9, 10 - roll() * 34, roll() * 6.3] as const);
  const pos = object.geometry.getAttribute("position");
  const update = (t: number): void => {
    seeds.forEach(([x, y, z, phase], i) => pos.setXYZ(i, x + Math.sin(t * 0.5 + phase) * 1.4, 0.5 + ((y + t * 0.35) % 9), z + Math.cos(t * 0.4 + phase) * 1.2));
    pos.needsUpdate = true;
  };
  update(0);
  return { object, update };
}

export interface Fireworks extends Living { launch: () => void }

/** Gerbes d'or au-dessus du château, à chaque bonne nouvelle. */
export function fireworks(): Fireworks {
  const count = 240, roll = dice(3);
  const object = dots(count, 0xffc64a, 0.55);
  const pos = object.geometry.getAttribute("position");
  const speed = new Float32Array(count * 3);
  let life = 0;
  object.visible = false;
  const launch = (): void => {
    life = 2.6;
    object.visible = true;
    for (let i = 0; i < count; i++) {
      const shell = i % 3, a = roll() * Math.PI * 2, up = roll() * 2 - 1, r = Math.sqrt(1 - up * up) * (6 + roll() * 2);
      pos.setXYZ(i, -5 + shell * 8, 20 + (shell % 2) * 4, -26);
      speed.set([Math.cos(a) * r, up * 7 + 2, Math.sin(a) * r], i * 3);
    }
  };
  const update = (_t: number, dt: number): void => {
    if (life <= 0) return;
    life -= dt;
    for (let i = 0; i < count; i++) {
      const [vx = 0, vy = 0, vz = 0] = speed.subarray(i * 3, i * 3 + 3);
      pos.setXYZ(i, pos.getX(i) + vx * dt, pos.getY(i) + vy * dt, pos.getZ(i) + vz * dt);
      speed[i * 3 + 1] = vy - 5 * dt;
    }
    pos.needsUpdate = true;
    object.material.opacity = Math.max(0, life / 2.6);
    object.visible = life > 0;
  };
  return { object, update, launch };
}
