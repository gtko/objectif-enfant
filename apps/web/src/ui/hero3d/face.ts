/** Les visages : une tête sculptée, et des yeux de dessin animé peints point par point puis plaqués sur la peau. */
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, SRGBColorSpace, type Group } from "three";
import { clay, joint, lock, paint, weave } from "./kit";
import { blend, dig, egg, slope, type Field, type Lump, type Vec } from "./sculpt";

const SKULL: readonly Lump[] = [
  egg([0, 0.045, -0.02], [0.25, 0.25, 0.25]), egg([0, -0.09, 0.055], [0.158, 0.15, 0.17]), egg([0, -0.2, 0.105], [0.062, 0.05, 0.06]),
  egg([-0.108, -0.07, 0.12], [0.08, 0.075, 0.08]), egg([0.108, -0.07, 0.12], [0.08, 0.075, 0.08]),
  dig(egg([-0.105, 0.0, 0.33], [0.085, 0.075, 0.09])), dig(egg([0.105, 0.0, 0.33], [0.085, 0.075, 0.09])),
];
const DETAILS: readonly Lump[] = [
  egg([0, -0.065, 0.24], [0.02, 0.018, 0.026]), egg([-0.245, -0.03, -0.01], [0.032, 0.062, 0.045], [0, 0.3, 0.1]), egg([0.245, -0.03, -0.01], [0.032, 0.062, 0.045], [0, -0.3, -0.1]),
];
const FACE: Field = blend(SKULL, 0.08);

/** Couleur d'un point : rouge, vert, bleu, opacité, de 0 à 1. */
type Ink = readonly [number, number, number, number];
type Brush = (x: number, y: number) => Ink;

const rgb = (hex: string): Vec => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as unknown as Vec;
const mix = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** 1 dans la forme, 0 dehors, avec un bord doux. */
const fill = (d: number, soft = 0.035): number => Math.min(1, Math.max(0, 0.5 - d / soft));
const oval = (x: number, y: number, rx: number, ry: number): number => (Math.hypot(x / rx, y / ry) - 1) * Math.min(rx, ry);

/** Un œil : blanc, iris en dégradé, pupille, deux reflets, et un trait de cils épais vers la tempe. `side` vaut -1 ou 1. */
export function eyeBrush(iris: string, side: 1 | -1): Brush {
  const [bright, deep, line] = [rgb(iris), mix(rgb(iris), [0.05, 0.02, 0.15], 0.72), rgb("#1b1026")];
  return (x, y) => {
    const out = x * side;
    const top = 0.62 - 0.24 * (out - 0.1) ** 2 - 0.32 * out ** 6 + out * 0.06;
    const bottom = -0.66 + 1.12 * (out + 0.02) ** 2;
    const lid = Math.max(y - top, bottom - y, Math.abs(out) - 0.86);
    let c: Vec = mix([1, 1, 1], [0.72, 0.76, 0.92], fill(top - y - 0.22, 0.3));
    const [ix, iy] = [x + side * 0.06, y + 0.02];
    c = mix(c, deep, fill(oval(ix, iy, 0.5, 0.62)));
    c = mix(c, mix(deep, bright, Math.min(1, Math.max(0, 0.45 - iy * 1.1))), fill(oval(ix, iy, 0.43, 0.55)));
    c = mix(c, line, fill(oval(ix, iy, 0.2, 0.29)));
    c = mix(c, mix(bright, [1, 1, 1], 0.55), fill(oval(ix, iy + 0.36, 0.24, 0.1), 0.12) * 0.8);
    c = mix(c, [1, 1, 1], fill(oval(ix + 0.17, iy - 0.24, 0.15, 0.17)));
    c = mix(c, [1, 1, 1], fill(oval(ix - 0.2, iy + 0.22, 0.07, 0.08)));
    const lash = fill(Math.max(Math.abs(y - top - 0.05) - (0.09 + 0.07 * Math.max(0, out)), Math.abs(out - 0.04) - 0.92));
    const under = fill(Math.max(Math.abs(y - bottom) - 0.018, Math.abs(out - 0.3) - 0.42)) * 0.75;
    return [...mix(c, line, Math.max(lash, under)), Math.max(fill(lid), lash, under)] as unknown as Ink;
  };
}

/** Un sourire ouvert : dents en haut, langue en bas, un trait fin sur la lèvre. */
export const smileBrush: Brush = (x, y) => {
  const top = 0.1 + 0.42 * x * x + x * 0.1;
  const bottom = -0.62 + 1.25 * x * x + x * 0.1;
  const mouth = fill(Math.max(y - top, bottom - y), 0.09);
  const line = fill(Math.max(Math.abs(y - top) - 0.045, Math.abs(x) - 0.9), 0.08);
  const c = mix(mix(rgb("#7c2034"), rgb("#ff8f8a"), fill(oval(x, y + 0.62, 0.5, 0.32), 0.1)), [1, 1, 1], fill(top - 0.24 - y, 0.08));
  return [...mix(c, rgb("#5c1a26"), line), Math.max(mouth, line)] as unknown as Ink;
};

const SIZE = 128;
function draw(brush: Brush): Uint8Array {
  const bytes = new Uint8Array(SIZE * SIZE * 4);
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    bytes.set(brush(((i + 0.5) / SIZE) * 2 - 1, ((j + 0.5) / SIZE) * 2 - 1).map((v) => Math.round(v * 255)), (j * SIZE + i) * 4);
  }
  return bytes;
}

/** Dessins déjà peints : un œil d'une couleur donnée ne se peint qu'une fois. */
const drawn = new Map<string, Uint8Array>();
function decal(name: string, brush: Brush): DataTexture {
  const bytes = drawn.get(name) ?? draw(brush);
  drawn.set(name, bytes);
  const texture = new DataTexture(bytes as Uint8Array<ArrayBuffer>, SIZE, SIZE);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Plaque un dessin sur le visage, centré en (cx, cy), de demi-largeur w et demi-hauteur h. */
function stick([name, brush]: readonly [string, Brush], [cx, cy]: readonly [number, number], [w, h]: readonly [number, number]): Mesh {
  const at = (u: number, v: number): Vec => {
    const [x, y] = [cx + (u * 2 - 1) * w, cy + (v * 2 - 1) * h];
    let z = 0.5;
    for (let i = 0; i < 24; i++) z -= Math.max(0, FACE(x, y, z)) * 0.9;
    const n = slope(FACE, x, y, z);
    return [x - cx + n[0] * 0.005, y - cy + n[1] * 0.005, z + n[2] * 0.005];
  };
  const mesh = new Mesh(weave(at, 12, 12), new MeshBasicMaterial({ map: decal(name, brush), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  mesh.position.set(cx, cy, 0);
  return mesh;
}

export interface FaceLook { skin: string; iris: string; brow: string; mouth: boolean; /** Sourcils froncés : le regard du ninja. */ fierce: boolean }
export interface FaceModel { readonly parts: readonly Mesh[]; readonly eyes: Group }

const EYE: readonly [number, number] = [0.105, 0.0];

export function buildFace({ skin, iris, brow, mouth, fierce }: FaceLook): FaceModel {
  const eye = (side: 1 | -1): Mesh => {
    return stick([`${iris}${side}`, eyeBrush(iris, side)], [side * EYE[0], EYE[1]], [0.096, 0.1]);
  };
  const browAt = (side: 1 | -1): Mesh => lock([[side * 0.045, fierce ? 0.11 : 0.128, 0.238], [side * 0.105, fierce ? 0.142 : 0.15, 0.222], [side * 0.185, 0.125, 0.168]], 0.019, brow, 0.7);
  const parts = [clay(paint(skin, { soft: true }), [...SKULL, ...DETAILS], { k: 0.055, cell: 0.016 }), browAt(-1), browAt(1)];
  if (mouth) parts.push(stick(["smile", smileBrush], [0, -0.145], [0.056, 0.045]));
  return { parts, eyes: joint([0, 0, 0], eye(-1), eye(1)) };
}
