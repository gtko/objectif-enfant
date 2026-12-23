/** Le ciel et ce qui y vit : dégradé, étoiles, astre, nuages, îles flottantes, dragon, lucioles et feux d'artifice. */
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshLambertMaterial, Points, PointsMaterial, ShaderMaterial,
  SphereGeometry, Vector3,
} from "three";
import { dice, halo, Kit } from "./kit";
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

export function clouds(color: number): Living {
  const object = new Group();
  const roll = dice(5);
  for (let i = 0; i < 9; i++) {
    const kit = new Kit();
    for (let k = 0; k < 5; k++) kit.rock(1.6 + roll() * 1.6, color, { at: [(k - 2) * 2.1, roll() * 0.9, roll() * 2], size: [1.3, 0.6, 1] });
    const cloud = kit.mesh();
    cloud.castShadow = cloud.receiveShadow = false;
    cloud.position.set(-70 + i * 17, 25 + roll() * 13, -52 - roll() * 34);
    object.add(cloud);
  }
  return { object, update: (_t, dt) => { for (const c of object.children) c.position.x = c.position.x > 78 ? -78 : c.position.x + dt * 0.55; } };
}

/** Îlots de roche suspendus, un arbre et un cristal sur le dos. */
export function islands(): Living {
  const object = new Group();
  const spots: readonly (readonly [number, number, number, number])[] = [[-17, 17, -36, 1.05], [24, 20, -42, 1.35], [17, 14, -24, 0.55]];
  for (const [x, y, z, s] of spots) {
    const isle = new Kit()
      .tube([2.6, 1.7, 1.3, 7], 0x9a8d7a, { at: [0, -0.7, 0] })
      .cone([1.75, 2.4, 6], 0x857966, { turn: [Math.PI, 0.4, 0], at: [0.2, -2.4, 0.1] })
      .cone([0.7, 1.5, 5], 0x9a8d7a, { turn: [Math.PI, 0, 0.1], at: [-1.2, -1.9, 0.3] })
      .tube([2.5, 2.65, 0.5, 7], 0x5f8a3e, { at: [0, 0.15, 0] })
      .tube([0.12, 0.18, 1, 5], 0x5b4029, { at: [-0.6, 0.8, 0] })
      .rock(0.95, 0x86a53d, { at: [-0.6, 1.9, 0] })
      .cone([0.3, 1.4, 5], 0x7fe9ff, { at: [1.1, 0.95, 0.4], turn: [0, 0, -0.25] })
      .mesh();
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

function wing(side: 1 | -1): Mesh {
  const geo = new BufferGeometry();
  const s = side;
  geo.setAttribute("position", new BufferAttribute(new Float32Array([
    0, 0, 0.6, s * 2.2, 0.35, 0.9, s * 1.7, 0, -0.9, 0, 0, 0.6, s * 1.7, 0, -0.9, 0, 0, -0.8,
    s * 2.2, 0.35, 0.9, s * 4.3, 0, -0.5, s * 3, 0.05, -0.7, s * 2.2, 0.35, 0.9, s * 3, 0.05, -0.7, s * 1.7, 0, -0.9,
  ]), 3));
  geo.computeVertexNormals();
  return new Mesh(geo, new MeshLambertMaterial({ color: 0xc4532f, side: DoubleSide, flatShading: true }));
}

/** Le dragon tourne autour du château, bat des ailes puis plane. */
export function dragon(): Living {
  const RED = 0x8f2f28, DARK = 0x5f1f22;
  const body = new Kit()
    .cone([0.55, 3.4, 6], RED, { turn: [-Math.PI / 2, 0, 0], at: [0, 0, -1.5] })
    .rock(0.68, RED, { size: [0.9, 0.85, 1.5] })
    .tube([0.24, 0.42, 1.5, 6], RED, { at: [0, 0.35, 1.3], turn: [1.15, 0, 0] })
    .box([0.42, 0.36, 0.85], RED, { at: [0, 0.68, 2.2] })
    .cone([0.09, 0.5, 4], 0xe9dcbd, { at: [0.15, 0.95, 1.8], turn: [-0.9, 0, 0] })
    .cone([0.09, 0.5, 4], 0xe9dcbd, { at: [-0.15, 0.95, 1.8], turn: [-0.9, 0, 0] })
    .cone([0.4, 0.7, 3], DARK, { at: [0, 0, -3.3], turn: [-Math.PI / 2, 0, 0] })
    .mesh();
  body.castShadow = false;
  const left = wing(1), right = wing(-1);
  const object = new Group().add(body, left, right);
  const update = (t: number): void => {
    const a = t * 0.22;
    object.position.set(3 + Math.cos(a) * 19, 19 + Math.sin(t * 0.4) * 1.6, -27 + Math.sin(a) * 15);
    object.rotation.set(0, -a, 0.28, "YXZ");
    const flap = Math.sin(t * 5.2) * (0.35 + 0.3 * Math.sin(t * 0.55));
    left.rotation.z = 0.1 + flap;
    right.rotation.z = -0.1 - flap;
  };
  update(0);
  return { object, update };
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
