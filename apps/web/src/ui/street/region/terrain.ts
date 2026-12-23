/** Le sol de l'île à l'écran : morceaux de relief colorés par biome, chemins peints, mer et lacs. */
import { BufferAttribute, BufferGeometry, CircleGeometry, ClampToEdgeWrapping, Color, DataTexture, Group, LinearFilter, LinearMipmapLinearFilter, type Material, Mesh, MeshStandardNodeMaterial, PlaneGeometry, RedFormat, RepeatWrapping, RGBAFormat, type Texture } from "three/webgpu";
import { attribute, color, float, mix, normalWorld, positionWorld, smoothstep, texture as sample, time, vec2, vec3 } from "three/tsl";
import { type Biome, BIOMES, LAKES, SEA, TOWN_R, TOWNS } from "./atlas";
import { CELL, type Land, NORTH, realms, SIDE, WEST } from "./land";
import { noise } from "./noise";

/** Cases de relief par morceau : 30 cases de 4 mètres. */
const PART = 30;
const HUES: Readonly<Record<Biome, readonly [number, number]>> = { prairie: [0x5b8f2b, 0x93b038], foret: [0x35692a, 0x5f8f36], marais: [0x4b5c30, 0x6c7a40], desert: [0xd09a50, 0xe6bd74], montagne: [0x5a7d48, 0x84985f] };
const SHADES = BIOMES.map((b) => HUES[b].map((h) => new Color(h)) as [Color, Color]);

/** Bruit qui se répète sans raccord : quatre grains dans une seule image, moins cher que du bruit calculé à chaque pixel. */
export function grain(size = 128): Texture {
  const data = new Uint8Array(size * size * 4), byte = (v: number): number => Math.round((v * 0.5 + 0.5) * 255);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, at = (n: number, salt: number): number => noise(u * n, v * n, salt, n);
    data.set([byte(at(8, 1) * 0.6 + at(16, 2) * 0.4), byte(at(32, 3) * 0.6 + at(64, 4) * 0.4), byte(at(4, 5)), 255], (y * size + x) * 4);
  }
  const image = new DataTexture(data, size, size, RGBAFormat);
  Object.assign(image, { wrapS: RepeatWrapping, wrapT: RepeatWrapping, magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  return image;
}
/** Chemins et places vus de dessus, en blanc sur noir : un point tous les 1,2 mètre. */
export function pathMask(land: Land, size = 1024): Texture {
  const data = new Uint8Array(size * size), metre = (SIDE * CELL) / size;
  const stamp = (x: number, z: number, r: number): void => {
    const i0 = (x - WEST) / metre, j0 = (z - NORTH) / metre, reach = Math.ceil((r + 1.5) / metre);
    for (let j = Math.floor(j0) - reach; j <= j0 + reach; j++) for (let i = Math.floor(i0) - reach; i <= i0 + reach; i++) {
      if (i < 0 || j < 0 || i >= size || j >= size) continue;
      const v = 255 * Math.min(1, Math.max(0, (r + 1.4 - Math.hypot(i - i0, j - j0) * metre) / 2.8)), k = j * size + i;
      if (v > (data[k] ?? 0)) data[k] = v;
    }
  };
  for (const p of land.paths.flat()) stamp(p.x, p.z, 1.9);
  TOWNS.slice(1).forEach((t) => stamp(t.at.x, t.at.z, TOWN_R * 0.33));
  const image = new DataTexture(data, size, size, RedFormat);
  Object.assign(image, { wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, magFilter: LinearFilter, minFilter: LinearFilter, needsUpdate: true });
  return image;
}

function paintAt(land: Land, x: number, z: number, out: Color): void {
  const parts = realms({ x, z }), t = noise(x / 17, z / 17, 21) * 0.5 + 0.5;
  out.setRGB(0, 0, 0);
  SHADES.forEach(([low, high], i) => {
    const k = parts[i] ?? 0;
    out.r += k * (low.r + (high.r - low.r) * t);
    out.g += k * (low.g + (high.g - low.g) * t);
    out.b += k * (low.b + (high.b - low.b) * t);
  });
  // Plage au bord de l'eau.
  const wet = land.height({ x, z }) - land.water({ x, z });
  if (wet < 0.9) out.lerp(SAND, Math.min(1, (0.9 - wet) * 0.9));
}
const SAND = new Color(0xe6cf98);

/** Un morceau de relief ; ses normales viennent des hauteurs voisines, sans couture entre morceaux. */
export function partOf(land: Land, ci: number, cj: number): BufferGeometry {
  const wide = SIDE + 1, n = PART + 1, spots = new Float32Array(n * n * 3), normals = new Float32Array(n * n * 3), colors = new Float32Array(n * n * 3), index: number[] = [], c = new Color();
  const at = (i: number, j: number): number => land.grid[Math.min(SIDE, Math.max(0, j)) * wide + Math.min(SIDE, Math.max(0, i))] ?? SEA;
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
    const i = ci * PART + a, j = cj * PART + b, k = (b * n + a) * 3, x = WEST + i * CELL, z = NORTH + j * CELL, nx = at(i - 1, j) - at(i + 1, j), nz = at(i, j - 1) - at(i, j + 1), long = Math.hypot(nx, 2 * CELL, nz);
    spots.set([x, at(i, j), z], k);
    normals.set([nx / long, (2 * CELL) / long, nz / long], k);
    paintAt(land, x, z, c);
    colors.set([c.r, c.g, c.b], k);
    if (a < PART && b < PART) { const o = b * n + a; index.push(o, o + n, o + 1, o + 1, o + n, o + n + 1); }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(spots, 3));
  shape.setAttribute("normal", new BufferAttribute(normals, 3));
  shape.setAttribute("color", new BufferAttribute(colors, 3));
  shape.setIndex(index);
  return shape;
}

function soil(land: Land, spots: Texture): Material {
  const m = new MeshStandardNodeMaterial({ roughness: 0.96 }), p = positionWorld.xz, wide = sample(spots, p.div(46)), fine = sample(spots, p.div(9)).g, blades = sample(spots, p.div(1.7)).g;
  const track = sample(pathMask(land), p.sub(vec2(WEST, NORTH)).div(SIDE * CELL)).r, worn = smoothstep(0.38, 0.62, track.add(fine.sub(0.5).mul(0.7)));
  const base = (attribute("color", "vec3") as unknown as ReturnType<typeof vec3>).mul(wide.r.mul(0.5).add(0.72)).mul(blades.mul(0.8).add(0.42));
  const dirt = mix(color(0x7d5a30), color(0xb58c54), fine.mul(0.8).add(blades.mul(0.3))).mul(0.82), rock = mix(color(0x6d6f7a), color(0xa3a3a6), fine);
  const steep = smoothstep(0.86, 0.7, normalWorld.y.add(fine.sub(0.5).mul(0.14))), snow = smoothstep(24, 31, positionWorld.y.add(wide.r.mul(9)).add(positionWorld.z.add(320).negate().max(0).mul(0.22))).mul(smoothstep(0.62, 0.8, normalWorld.y));
  m.colorNode = mix(mix(mix(base, dirt, worn), rock, steep), color(0xb4c6dc), snow);
  return m;
}
/** Mer et lacs : deux couches de vagues qui se croisent, plus claires près du bord. */
function waves(spots: Texture): Material {
  const m = new MeshStandardNodeMaterial({ roughness: 0.12, transparent: true }), p = positionWorld.xz;
  const a = sample(spots, p.div(23).add(vec2(time.mul(0.012), time.mul(0.008)))).r, b = sample(spots, p.div(11).sub(vec2(time.mul(0.016), time.mul(-0.011)))).g, crest = smoothstep(0.6, 0.78, a.mul(0.6).add(b.mul(0.5)));
  m.colorNode = mix(mix(color(0x1c7fa6), color(0x46b8cf), a), color(0xe4fbff), crest.mul(0.6));
  m.opacityNode = float(0.8).add(crest.mul(0.15));
  return m;
}
export function buildTerrain(land: Land, spots: Texture): Group {
  const root = new Group(), ground = soil(land, spots), water = waves(spots);
  for (let j = 0; j < SIDE / PART; j++) for (let i = 0; i < SIDE / PART; i++) {
    const shape = partOf(land, i, j);
    shape.computeBoundingBox();
    if ((shape.boundingBox?.max.y ?? 0) < SEA - 1) continue;
    const part = new Mesh(shape, ground);
    part.receiveShadow = true;
    root.add(part);
  }
  const sea = new Mesh(new PlaneGeometry(3200, 3200).rotateX(-Math.PI / 2), water);
  sea.position.y = SEA;
  const lakes = LAKES.map((l) => { const lake = new Mesh(new CircleGeometry(l.r + 4, 40).rotateX(-Math.PI / 2), water); lake.position.set(l.x, l.level, l.z); return lake; });
  return root.add(sea, ...lakes);
}
