/** Rendu « dessin animé » du décor : lumière douce, contre-jour bleu sur les bords, vent dans les feuillages, textures peintes en code. */
import {
  Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshLambertMaterial, RepeatWrapping, SRGBColorSpace, type Texture,
} from "three";

/** Horloge partagée par les feuillages, l'herbe et l'eau. */
export const wind = { value: 0 };
/** Couleur du contre-jour, réglée selon l'heure. */
export const rim = { value: new Color(0x9fd4ff) };

export interface LookOptions {
  map?: Texture;
  /** Balancement au vent : amplitude en mètres au sommet. */
  sway?: number;
  /** Feuillage en cartes découpées : les deux faces gardent la lumière du volume. */
  leafy?: boolean;
  /** S'efface tout près de la caméra (herbe, fleurs), pour ne jamais cacher le héros. */
  shy?: boolean;
  /** Force du contre-jour. */
  edge?: number;
}

const SWAY = `#include <begin_vertex>
  #ifdef USE_INSTANCING
    vec3 root = instanceMatrix[3].xyz;
  #else
    vec3 root = vec3(0.0);
  #endif
  transformed *= mix(1.0, smoothstep(3.6, 6.2, distance(root, cameraPosition)), shyness);
  float gust = sin(windTime * 1.6 + root.x * 0.35 + root.z * 0.28) + 0.5 * sin(windTime * 3.7 + root.x * 1.3 + position.x * 1.7);
  transformed.xz += vec2(1.0, 0.55) * gust * swayBy * position.y * position.y;`;

/** Matériau commun : couleurs par sommet, texture peinte, contre-jour ; compilé une fois par combinaison d'options. */
export function look({ map, sway = 0, leafy = false, shy = false, edge = 0.35 }: LookOptions = {}): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ vertexColors: true, map: map ?? null, alphaTest: leafy ? 0.5 : 0, side: leafy ? DoubleSide : 0 });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { windTime: wind, rimColor: rim, swayBy: { value: sway }, shyness: { value: shy ? 1 : 0 }, rimForce: { value: edge } });
    if (sway > 0) shader.vertexShader = `uniform float windTime, swayBy, shyness;\n${shader.vertexShader.replace("#include <begin_vertex>", SWAY)}`;
    shader.fragmentShader = `uniform vec3 rimColor;\nuniform float rimForce;\n${shader.fragmentShader
      .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>${leafy ? "\n  normal = normalize(vNormal);" : ""}`)
      .replace("#include <opaque_fragment>", `float back = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
  outgoingLight += rimColor * back * rimForce * (0.35 + 0.65 * clamp(normal.y, 0.0, 1.0));
  #include <opaque_fragment>`)}`;
  };
  m.customProgramCacheKey = () => `look:${sway > 0}:${leafy}`;
  return m;
}

/* ---------- Textures peintes ---------- */

type Pixel = readonly [red: number, green: number, blue: number, alpha?: number];
const clamp = (v: number): number => Math.max(0, Math.min(255, v));

/** Peint une texture carrée répétable ; `ink(u, v)` rend une couleur de 0 à 1 (1 = la couleur du sommet inchangée). */
export function painted(size: number, ink: (u: number, v: number) => Pixel): Texture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, g, b, a = 1] = ink(x / size, y / size);
      data.set([clamp(r * 255), clamp(g * 255), clamp(b * 255), clamp(a * 255)], (y * size + x) * 4);
    }
  }
  const t = new DataTexture(data, size, size);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const hash = (x: number, y: number): number => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const ease = (t: number): number => t * t * (3 - 2 * t);
/** Bruit lissé répétable, de 0 à 1 ; `cells` = nombre de cases par côté. */
export function wash(u: number, v: number, cells: number): number {
  const x = u * cells, y = v * cells, xi = Math.floor(x), yi = Math.floor(y), a = ease(x - xi), b = ease(y - yi);
  const at = (i: number, j: number) => hash((xi + i) % cells, (yi + j) % cells);
  return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
}
const rise = (from: number, to: number, v: number): number => ease(Math.min(1, Math.max(0, (v - from) / (to - from))));
const gray = (l: number, warm = 0): Pixel => [l + warm, l, l - warm];

/** Gros blocs de pierre aux bords arrondis, arête haute éclairée, joints sombres. */
export const stoneTexture = (): Texture => painted(256, (u, v) => {
  const rows = 4, row = Math.floor(v * rows), shift = (row % 2) * 0.5, x = u * 2 + shift;
  const block = hash(Math.floor(x) % 2 + 3, row + 7), bu = x - Math.floor(x), bv = v * rows - row;
  const side = Math.min(bu * 2, (1 - bu) * 2), top = Math.min(bv, 1 - bv);
  const joint = rise(0.03, 0.13, Math.min(side * 0.55, top));
  const lip = rise(0.7, 0.86, bv) * (1 - rise(0.86, 0.97, bv));
  return gray((0.5 + joint * (0.38 + block * 0.14)) + lip * 0.13 + (wash(u, v, 16) - 0.5) * 0.1 - (1 - bv) * 0.08, 0.012 + block * 0.02);
});

/** Tuiles en écailles, claires au bord bas. */
export const tileTexture = (): Texture => painted(256, (u, v) => {
  const rows = 6, cols = 6, row = Math.floor(v * rows), x = u * cols + (row % 2) * 0.5, bu = x - Math.floor(x) - 0.5, bv = v * rows - row;
  const drop = bv + (0.25 - bu * bu) * -1.1 + 0.27;
  const tone = 0.76 + hash(Math.floor(x) % cols, row) * 0.2;
  return gray(tone * (0.62 + rise(0.02, 0.16, drop) * 0.42) + (1 - rise(0.1, 0.34, drop)) * rise(0.02, 0.1, drop) * 0.22 - rise(0.75, 1, bv) * 0.16);
});

/** Planches veinées. */
export const woodTexture = (): Texture => painted(256, (u, v) => {
  const n = 4, i = Math.floor(u * n), bu = u * n - i, edge = Math.min(bu, 1 - bu);
  const grain = wash((u * 5) % 1, v, 24) * 0.12 + Math.sin((bu * 9 + wash(u, v, 5) * 5) * 3) * 0.045;
  return gray(0.52 + rise(0.01, 0.08, edge) * (0.36 + hash(i, 3) * 0.14) + grain - 0.05);
});

/** Herbe et roche peintes à grands coups de pinceau. */
export const brushTexture = (): Texture => painted(256, (u, v) => {
  const l = 0.86 + (wash(u, v, 6) - 0.5) * 0.16 + (wash(v, u, 17) - 0.5) * 0.12 + (wash(u, v, 48) - 0.5) * 0.07;
  return [l * 1.01, l, l * 0.95];
});

interface Leaf { x: number; y: number; turn: number; long: number; tone: number }
/** Bouquet de feuilles découpé, pour les cartes de feuillage. */
export const leafTexture = (): Texture => {
  const leaves: Leaf[] = Array.from({ length: 34 }, (_, i) => {
    const a = i * 2.4, r = 0.37 * Math.sqrt(i / 34);
    return { x: 0.5 + Math.cos(a) * r, y: 0.5 + Math.sin(a) * r, turn: a + hash(i, 1) * 1.2, long: 0.095 + hash(i, 2) * 0.045, tone: 0.74 + hash(i, 5) * 0.3 };
  });
  return painted(128, (u, v) => {
    let tone = 0, inside = 0;
    for (const f of leaves) {
      const dx = u - f.x, dy = v - f.y, along = dx * Math.cos(f.turn) + dy * Math.sin(f.turn), across = -dx * Math.sin(f.turn) + dy * Math.cos(f.turn);
      const fat = f.long * 0.52 * Math.sqrt(Math.max(0, 1 - (along / f.long) ** 2));
      if (Math.abs(across) >= fat) continue;
      inside = 1;
      tone = f.tone + (across > 0 ? 0.07 : -0.05) + (along / f.long) * 0.08;
    }
    return [inside ? tone : 0.8, inside ? tone : 0.8, inside ? tone : 0.8, inside];
  });
};
