// Modèles low-poly des illustrations de l'interface (Pépite, onglets, pièce), dans le style du décor 3D de l'app.
// Rendus en .webp par render.mjs : l'app n'embarque que les images, jamais ce fichier.
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const mat = (color, { metal = 0, rough = 0.75, glow = 0 } = {}) =>
  new T.MeshStandardMaterial({ color, metalness: metal, roughness: rough, flatShading: true, emissive: glow ? color : 0, emissiveIntensity: glow, side: T.DoubleSide });
const GOLD = mat(0xeaa01f, { metal: 0.3, rough: 0.42 });
const DEEP_GOLD = mat(0xc98618, { metal: 0.5, rough: 0.4 });
const IRON = mat(0x8c96a3, { metal: 0.65, rough: 0.38 });
const DARK_IRON = mat(0x4c5562, { metal: 0.6, rough: 0.45 });
const WOOD = mat(0x8a5a33), DARK_WOOD = mat(0x5a3820), RED = mat(0xb3312b), CREAM = mat(0xf0e2bf), BLUE = mat(0x33598f), INK = mat(0x1d1512, { rough: 0.3 });
const STONE = mat(0xb8ad98), LIT = mat(0xffc766, { glow: 0.9 }), CYAN = mat(0x7fe9ff, { glow: 0.7 });

const put = (geo, material, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]) => {
  const m = new T.Mesh(geo, material);
  m.position.set(...at);
  m.rotation.set(...turn);
  m.scale.set(...size);
  m.castShadow = m.receiveShadow = true;
  return m;
};
const group = (...kids) => new T.Group().add(...kids);
const box = (w, h, d) => new T.BoxGeometry(w, h, d);
const tube = (a, b, h, n = 8) => new T.CylinderGeometry(a, b, h, n);
const ball = (r, d = 1) => new T.IcosahedronGeometry(r, d);

function starShape(outer, inner) {
  const s = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? inner : outer;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return s.closePath();
}
/** Étoile à facettes : chaque pointe monte vers une arête centrale, comme une gemme taillée. */
function gemStar(outer, inner, depth) {
  const p = [];
  const at = (i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? inner : outer; return [Math.cos(a) * r, Math.sin(a) * r, 0]; };
  for (let i = 0; i < 10; i++) for (const z of [depth, -depth]) p.push(...(z > 0 ? [...at(i), ...at(i + 1)] : [...at(i + 1), ...at(i)]), 0, 0, z);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

const sword = () => group(put(box(0.13, 1.25, 0.05), IRON, [0, 0.95, 0]), put(new T.ConeGeometry(0.092, 0.25, 4), IRON, [0, 1.7, 0], [0, Math.PI / 4, 0], [1, 1, 0.4]),
  put(box(0.52, 0.1, 0.13), DEEP_GOLD, [0, 0.3, 0]), put(tube(0.05, 0.05, 0.32, 6), DARK_WOOD, [0, 0.1, 0]), put(ball(0.085, 0), DEEP_GOLD, [0, -0.1, 0]));
const shield = (r = 0.62) => {
  const s = new T.Shape();
  s.moveTo(-0.8, 0.8); s.lineTo(0, 1); s.lineTo(0.8, 0.8); s.lineTo(0.76, -0.1); s.lineTo(0.45, -0.7); s.lineTo(0, -1.1); s.lineTo(-0.45, -0.7); s.lineTo(-0.76, -0.1);
  const g = (k, d) => new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 1 }).scale(k, k, 1);
  const out = group(put(g(1, 0.12), IRON), put(g(0.84, 0.16), BLUE, [0, 0, 0.03]), put(gemStar(0.48, 0.22, 0.14), GOLD, [0, 0.02, 0.24]));
  out.scale.setScalar(r);
  return out;
};
const coinPile = (n, spread) => {
  const g = new T.Group();
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = spread * Math.sqrt(i / n), y = Math.max(0, (1 - r / spread) * 0.75);
    g.add(put(tube(0.23, 0.23, 0.07, 10), i % 3 ? GOLD : DEEP_GOLD, [Math.cos(a) * r * 1.5, y, Math.sin(a) * r * 0.8], [Math.sin(i * 5) * 0.5, 0, Math.cos(i * 3) * 0.5]));
  }
  return g;
};
const chest = (open) => {
  const lid = group(put(tube(0.42, 0.42, 1.2, 10), WOOD, [0, 0, 0], [0, 0, Math.PI / 2]), ...[-0.45, 0.45].map((x) => put(tube(0.45, 0.45, 0.13, 10), DARK_IRON, [x, 0, 0], [0, 0, Math.PI / 2])));
  lid.position.set(0, open ? 0.75 : 0.62, open ? -0.38 : 0);
  lid.rotation.x = open ? -0.9 : 0;
  return group(put(box(1.2, 0.62, 0.84), WOOD, [0, 0.31, 0]), ...[-0.45, 0.45].map((x) => put(box(0.13, 0.66, 0.88), DARK_IRON, [x, 0.32, 0])), lid,
    put(box(0.24, 0.28, 0.08), DEEP_GOLD, [0, 0.52, 0.45]), ...(open ? [put(ball(0.5, 1), GOLD, [0, 0.55, 0.02], [0, 0, 0], [1.05, 0.5, 0.7])] : []));
};

// ---------- Pépite, l'étoile aventurière ----------
const arm = (side, lift, prop) => {
  const a = group(put(tube(0.1, 0.12, 0.62, 7), GOLD, [0, 0.3, 0]), put(tube(0.15, 0.13, 0.2, 7), DARK_WOOD, [0, 0.52, 0]), put(ball(0.15, 1), WOOD, [0, 0.68, 0]));
  if (prop) { prop.position.y += 0.68; a.add(prop); }
  a.position.set(side * 0.72, 0.02, 0.2);
  a.rotation.z = -side * lift;
  return a;
};
const eye = (x, mode) => {
  if (mode === 'closed') return put(new T.TorusGeometry(0.1, 0.025, 6, 10, Math.PI), INK, [x, 0.02, 0.45], [0, 0, Math.PI]);
  return group(put(ball(0.115, 2), INK, [x, 0.04, 0.42], [0, 0, 0], [0.85, 1.25, 0.6]), put(ball(0.035, 1), mat(0xffffff, { glow: 1 }), [x + 0.035, 0.11, 0.49]));
};
const brow = (x, tilt) => put(box(0.2, 0.05, 0.06), DARK_WOOD, [x, 0.25, 0.42], [0, 0, tilt]);
function hero({ eyes = 'open', brows = 0.2, mouth = 'smile', left = [2.2], right = [2.2], extra = [], tilt = 0, legs = true }) {
  const smile = mouth === 'sad' ? put(new T.TorusGeometry(0.11, 0.025, 6, 10, Math.PI), INK, [0, -0.26, 0.44])
    : mouth === 'open' ? put(new T.CircleGeometry(0.13, 12, Math.PI, Math.PI), mat(0x5a1f1a), [0, -0.12, 0.47]) : put(new T.TorusGeometry(0.11, 0.025, 6, 10, Math.PI), INK, [0, -0.14, 0.45], [0, 0, Math.PI]);
  const helmet = group(put(new T.ConeGeometry(0.5, 0.78, 9), IRON, [0, 0.36, 0]), put(tube(0.53, 0.56, 0.16, 9), DEEP_GOLD, [0, -0.03, 0]), put(box(0.12, 0.36, 0.08), DEEP_GOLD, [0, -0.16, 0.5]), put(ball(0.09, 0), DEEP_GOLD, [0, 0.78, 0]));
  helmet.position.set(0, 0.5, 0.02);
  helmet.scale.setScalar(0.94);
  const capeShape = new T.ConeGeometry(0.98, 1.75, 7, 1, true, Math.PI * 0.55, Math.PI * 0.9);
  const body = group(put(gemStar(1.12, 0.62, 0.42), GOLD), eye(-0.21, eyes), eye(0.21, eyes), ...(eyes === 'closed' ? [] : [brow(-0.22, -brows), brow(0.22, brows)]), smile, helmet,
    put(capeShape, RED, [0, -0.35, -0.12]), put(ball(0.1, 0), DEEP_GOLD, [0, -0.44, 0.36]), arm(-1, ...left), arm(1, ...right));
  if (legs) for (const x of [-0.33, 0.33]) body.add(put(tube(0.13, 0.15, 0.4, 7), DARK_WOOD, [x, -1.02, 0.08]), put(box(0.27, 0.17, 0.42), DARK_WOOD, [x, -1.24, 0.17]));
  body.rotation.z = tilt;
  return group(body, ...extra);
}
const at = (o, p, s = 1, r = [0, 0, 0]) => { o.position.set(...p); o.scale.multiplyScalar(s); o.rotation.set(...r); return o; };
const fire = () => group(...[0, 1, 2].map((i) => put(tube(0.07, 0.07, 0.8, 6), DARK_WOOD, [0, 0.05, 0], [Math.PI / 2, 0, i * 1.05], [1, 1, 1])), put(new T.ConeGeometry(0.24, 0.62, 6), mat(0xff8a2b, { glow: 0.9 }), [0, 0.36, 0]), put(new T.ConeGeometry(0.13, 0.38, 6), LIT, [0, 0.3, 0.13]));
const map = () => group(put(box(0.95, 0.66, 0.03), CREAM), put(box(0.1, 0.1, 0.05), RED, [0.24, 0.12, 0.01], [0, 0, 0.78]), ...[0, 1, 2, 3].map((i) => put(box(0.09, 0.03, 0.05), DARK_WOOD, [-0.32 + i * 0.14, -0.16 + i * 0.07, 0.01], [0, 0, 0.4])));

const book = () => {
  const page = (s) => put(box(1, 0.16, 1.35), CREAM, [s * 0.5, 0.1, 0], [0, 0, s * 0.16]);
  const line = (s, i) => put(box(0.62, 0.02, 0.05), DARK_WOOD, [s * 0.5, 0.2, -0.4 + i * 0.2], [0, 0, s * 0.16]);
  const g = group(...[-1, 1].flatMap((s) => [put(box(1.1, 0.07, 1.5), RED, [s * 0.52, 0, 0], [0, 0, s * 0.16]), page(s), ...[0, 1, 2, 3, 4].map((i) => line(s, i))]), put(box(0.1, 0.03, 1.8), BLUE, [0.05, 0.12, 0.14]));
  g.rotation.set(0.85, -0.25, 0.05);
  return g;
};
const tower = () => {
  const g = group(put(tube(0.62, 0.74, 1.5, 9), STONE, [0, 0, 0]), put(tube(0.78, 0.66, 0.24, 9), mat(0xd3c8ae), [0, 0.78, 0]), put(new T.ConeGeometry(0.92, 1.1, 9), BLUE, [0, 1.45, 0]), put(box(0.42, 0.62, 0.2), DARK_WOOD, [0, -0.44, 0.66]),
    put(box(0.2, 0.36, 0.14), LIT, [0, 0.3, 0.62]), put(tube(0.03, 0.03, 0.6, 5), DARK_IRON, [0, 2.2, 0]), put(box(0.5, 0.26, 0.03), RED, [0.26, 2.34, 0]),
    ...[-1, 1].flatMap((s) => [put(tube(0.36, 0.42, 0.95, 8), STONE, [s * 0.88, -0.28, 0.1]), put(new T.ConeGeometry(0.52, 0.66, 8), BLUE, [s * 0.88, 0.5, 0.1]), put(box(0.12, 0.22, 0.1), LIT, [s * 0.88, -0.15, 0.48])]));
  g.position.y = -0.5;
  return g;
};
const stall = () => {
  const g = group(put(box(1.9, 0.72, 0.8), WOOD, [0, -0.6, 0.1]), put(box(2.05, 0.1, 0.95), DARK_WOOD, [0, -0.2, 0.1]), ...[-0.9, 0.9].map((x) => put(box(0.1, 1.7, 0.1), DARK_WOOD, [x, 0.1, 0.35])),
    ...[0, 1, 2, 3, 4, 5].map((i) => put(box(0.36, 0.08, 1.2), i % 2 ? CREAM : RED, [-0.9 + i * 0.36, 0.95, 0.2], [0.42, 0, 0])), ...[0, 1, 2, 3, 4, 5].map((i) => put(new T.ConeGeometry(0.21, 0.26, 4), i % 2 ? CREAM : RED, [-0.9 + i * 0.36, 0.58, 0.77], [Math.PI, Math.PI / 4, 0])),
    put(tube(0.13, 0.19, 0.34, 7), RED, [-0.55, 0.03, 0.2]), put(tube(0.13, 0.19, 0.34, 7), CYAN, [0, 0.03, 0.2]), put(tube(0.13, 0.19, 0.34, 7), mat(0x5f8a3e), [0.55, 0.03, 0.2]));
  g.rotation.set(0.08, -0.4, 0);
  return g;
};
const scroll = () => {
  const g = group(put(box(1.25, 1.55, 0.05), CREAM), ...[0.85, -0.85].flatMap((y) => [put(tube(0.17, 0.17, 1.3, 9), CREAM, [0, y, 0.05], [0, 0, Math.PI / 2]), put(tube(0.08, 0.08, 1.7, 7), DARK_WOOD, [0, y, 0.05], [0, 0, Math.PI / 2]), ...[-0.88, 0.88].map((x) => put(ball(0.13, 0), DEEP_GOLD, [x, y, 0.05]))]),
    ...[0, 1, 2].map((i) => put(box(0.82 - i * 0.14, 0.07, 0.04), DARK_WOOD, [-0.05 - i * 0.07, 0.42 - i * 0.24, 0.03])), put(tube(0.2, 0.22, 0.1, 9), RED, [0.32, -0.4, 0.06], [Math.PI / 2, 0, 0]));
  g.rotation.set(-0.12, -0.4, 0.12);
  return g;
};
const pouch = () => {
  const g = group(put(ball(0.8, 1), WOOD, [0, -0.35, 0], [0, 0, 0], [1, 0.95, 0.85]), put(tube(0.42, 0.3, 0.36, 9), WOOD, [0, 0.52, 0]), put(new T.TorusGeometry(0.31, 0.07, 6, 12), DEEP_GOLD, [0, 0.36, 0], [Math.PI / 2, 0, 0]),
    put(gemStar(0.36, 0.17, 0.12), GOLD, [0, -0.3, 0.68]), put(tube(0.27, 0.27, 0.08, 12), GOLD, [0.82, -0.98, 0.45], [0.3, 0, 0.2]), put(tube(0.27, 0.27, 0.08, 12), DEEP_GOLD, [-0.75, -1, 0.5], [0.2, 0, -0.15]));
  return g;
};
const gear = () => {
  const g = group(put(new T.TorusGeometry(0.68, 0.24, 6, 16), DEEP_GOLD), ...Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return put(box(0.34, 0.36, 0.38), DEEP_GOLD, [Math.cos(a) * 1, Math.sin(a) * 1, 0], [0, 0, a]); }),
    ...[0, 1, 2, 3].map((i) => put(box(1.2, 0.14, 0.16), DARK_IRON, [0, 0, 0], [0, 0, (i * Math.PI) / 4])), put(ball(0.26, 0), CYAN, [0, 0, 0.08]));
  g.rotation.set(-0.25, -0.45, 0);
  return g;
};
const coin = () => {
  const g = group(put(tube(1.12, 1.12, 0.22, 18), DEEP_GOLD, [0, 0, 0], [Math.PI / 2, 0, 0]), put(tube(0.92, 0.92, 0.26, 18), GOLD, [0, 0, 0], [Math.PI / 2, 0, 0]), put(gemStar(0.68, 0.32, 0.26), mat(0xffc23a, { metal: 0.3, rough: 0.3 }), [0, -0.02, 0.1]));
  g.rotation.set(-0.12, -0.42, 0);
  return g;
};
const knights = () => group(at(sword(), [-0.72, -0.98, -0.12], 1.15, [0, 0, -0.72]), at(sword(), [0.72, -0.98, -0.2], 1.15, [0, 0, 0.72]), at(shield(1), [0, -0.05, 0.1]));

const helm = () => { const g = group(put(ball(0.8, 1), IRON, [0, 0.1, 0], [0, 0, 0], [1, 1.05, 1.05]), put(tube(0.82, 0.74, 0.75, 10), IRON, [0, -0.38, 0]), put(tube(0.87, 0.87, 0.16, 10), DEEP_GOLD, [0, 0.02, 0]), put(box(0.16, 1.05, 0.12), DEEP_GOLD, [0, -0.2, 0.84]), ...[-0.36, 0.36].map((x) => put(box(0.42, 0.13, 0.12), INK, [x, -0.2, 0.74], [0, x, 0])), ...[0, 1, 2, 3, 4].map((i) => put(new T.ConeGeometry(0.24, 0.8, 5), RED, [0, 1.12 - i * i * 0.05, 0.5 - i * 0.3], [0.5 - i * 0.42, 0, 0]))); g.rotation.set(0.05, -0.55, 0); return g; };

export const MODELS = {
  'mascot-wave': () => hero({ left: [2.35, at(shield(0.42), [0, 0.05, 0.2], 1, [0, 0, 2.35])], right: [0.55, at(sword(), [0, 0, 0], 0.72, [0, 0, 0.25])] }),
  'mascot-cheer': () => hero({ mouth: 'open', left: [0.5], right: [0.4, at(sword(), [0, 0, 0], 0.8, [0, 0, 0.1])], extra: [[-1.1, 0.95], [-0.62, 1.4], [1.28, 0.15], [-1.25, 0.1]].map(([x, y], i) => put(gemStar(0.15, 0.07, 0.06), i % 2 ? CYAN : LIT, [x, y, 0.1], [0, 0, i])) }),
  'mascot-sad': () => hero({ mouth: 'sad', brows: -0.35, left: [2.75], right: [2.75], tilt: 0.1 }),
  'mascot-sleep': () => hero({ eyes: 'closed', left: [2.6], right: [2.6], tilt: -0.28, extra: [at(fire(), [1.02, -1.28, 0.6], 0.95)] }),
  'mascot-think': () => hero({ brows: -0.1, left: [2.3], right: [1.15, at(map(), [0.05, 0.2, 0.25], 0.85, [0, 0, 1.2])] }),
  'mascot-gift': () => hero({ mouth: 'open', left: [1.9], right: [1.9], extra: [at(chest(true), [0, -1.32, 0.85], 0.82)] }),
  'mascot-coins': () => hero({ legs: false, left: [1.2], right: [0.6, at(put(tube(0.25, 0.25, 0.08, 12), GOLD), [0, 0.28, 0], 1, [Math.PI / 2, 0, 0])], extra: [at(coinPile(46, 0.95), [0, -1.3, 0.25])] }),
  coin, 'nav-hero': helm, 'nav-home': tower, 'nav-history': book, 'nav-kids': knights, 'nav-shop': stall, 'nav-rules': scroll, 'nav-purchases': pouch, 'nav-settings': gear,
};

/** Dessine un modèle cadré au plus juste, sur fond transparent. */
export function draw(name, size) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.86;
  const scene = new T.Scene();
  scene.environment = new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  const key = new T.DirectionalLight(0xfff0d0, 3.2), rim = new T.DirectionalLight(0x7db4ff, 2.4);
  key.position.set(-3, 5, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.03;
  rim.position.set(4, 2, -4);
  const model = MODELS[name]();
  scene.add(key, rim, model);
  const pivot = new T.Group();
  scene.add(pivot);
  pivot.add(model);
  if (name.startsWith('mascot')) pivot.rotation.y = -0.3;
  const camera = new T.PerspectiveCamera(20, 1, 0.1, 50);
  const dir = new T.Vector3(0, 0.22, 1).normalize();
  const bounds = new T.Box3().setFromObject(pivot, true), mid = bounds.getCenter(new T.Vector3());
  // Recentrage puis recul jusqu'à ce que tous les sommets tiennent dans le cadre.
  let far = 5;
  const v = new T.Vector3();
  for (let pass = 0; pass < 40; pass++) {
    camera.position.copy(mid).addScaledVector(dir, far);
    camera.lookAt(mid);
    camera.updateMatrixWorld();
    const r = { x0: 9, x1: -9, y0: 9, y1: -9 };
    pivot.traverse((o) => {
      const p = o.geometry?.getAttribute('position');
      for (let i = 0; p && i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).project(camera);
        r.x0 = Math.min(r.x0, v.x); r.x1 = Math.max(r.x1, v.x); r.y0 = Math.min(r.y0, v.y); r.y1 = Math.max(r.y1, v.y);
      }
    });
    const half = Math.tan(Math.PI / 18) * far;
    mid.x += ((r.x0 + r.x1) / 2) * half;
    mid.y += ((r.y0 + r.y1) / 2) * half;
    far *= Math.max(r.x1 - r.x0, r.y1 - r.y0) / 1.9;
  }
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  renderer.dispose();
  return url;
}
