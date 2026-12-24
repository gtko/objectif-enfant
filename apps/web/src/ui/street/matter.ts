/** Matières de la rue, d'après le nom donné dans Blender. La lumière indirecte vient d'une image calculée par lancer de rayons. */
import { Color, DataTexture, DoubleSide, EquirectangularReflectionMapping, FrontSide, LinearFilter, type Material, MeshBasicNodeMaterial, MeshStandardNodeMaterial, SRGBColorSpace, type Texture } from "three/webgpu";
import { cameraViewMatrix, color, float, luminance, mix, mx_noise_float, normalView, positionGeometry, positionLocal, positionViewDirection, positionWorld, sin, smoothstep, texture as sample, time, uniform, uv, vec2, vec3, vec4, vertexColor } from "three/tsl";
import type { Assets } from "./assets";
import { ember, flame, spark } from "./fire";
import { nearMask } from "./region/mist";

interface Look { map?: string; rough?: number; metal?: number; tint?: number; cut?: number; sway?: number; /** Couleur peinte sur les sommets. */ painted?: boolean; /** Vêtement : on voit aussi l'intérieur du col et des manches. */ worn?: boolean; /** Lumière qui traverse les feuilles. */ glow?: number }
const LOOKS: Readonly<Record<string, Look>> = {
  MI_WoodTrim: { map: "WoodTrim", rough: 0.78 }, MI_WoodTrim_Wear: { map: "WoodTrim", rough: 0.85, tint: 0xe9ddcf },
  MI_RockTrim: { map: "RockTrim", rough: 0.9 }, MI_Plaster: { map: "Plaster", rough: 0.92, tint: 0xfff6e6 },
  MI_Brick: { map: "Brick", rough: 0.88 }, MI_UnevenBrick: { map: "UnevenBrick", rough: 0.82 }, MI_RoundTiles: { map: "RoundTiles", rough: 0.72 },
  MI_MetalOrnaments: { map: "MetalOrnaments", rough: 0.5, metal: 0.8 },
  MI_Trim_Furniture: { map: "Trim_Furniture", rough: 0.72 }, MI_Trim_Props: { map: "Trim_Props", rough: 0.75 }, MI_Trim_Props_Vertex: { map: "Trim_Props", rough: 0.6, painted: true },
  MI_Trim_Metal: { map: "Trim_Metal", rough: 0.42, metal: 0.85 }, MI_Trim_Metal_Vertex: { map: "Trim_Metal", rough: 0.35, metal: 0.85, painted: true },
  MI_Trim_Cloth: { map: "Trim_Cloth", rough: 0.95 }, MI_Banner: { map: "Trim_Cloth", rough: 0.95 }, MI_Painted: { rough: 0.7, painted: true },
  Bark_NormalTree: { map: "Bark", rough: 0.9 }, Leaves_NormalTree: { map: "LeafTree", rough: 0.8, tint: 0xf2ffb8, glow: 0.18, cut: 0.4, sway: 0.05 },
  Leaves_Pine: { map: "LeafPine", rough: 0.8, tint: 0xd8ffc0, cut: 0.4, sway: 0.03 }, Leaves: { map: "Leaves", rough: 0.75, tint: 0xffffff, glow: 0.35, cut: 0.4, sway: 0.08 },
  Flowers: { map: "Flowers", rough: 0.7, glow: 0.35, cut: 0.4, sway: 0.08 }, Grass: { map: "Grass", rough: 0.8, cut: 0.4, sway: 0.1 }, MI_Vine: { map: "Vine", rough: 0.75, tint: 0xb9f060, glow: 0.08, cut: 0.4, sway: 0.02 },
  Bark_TwistedTree: { map: "BarkTwisted", rough: 0.9 }, Leaves_TwistedTree: { map: "LeafTwisted", rough: 0.8, tint: 0xffd0e8, glow: 0.25, cut: 0.4, sway: 0.05 }, Bark_DeadTree: { map: "BarkDead", rough: 0.9 },
  Rocks: { map: "Rocks", rough: 0.9, glow: 0.45 }, Mushrooms: { map: "Mushrooms", rough: 0.6 }, MI_Page_Empty: { rough: 0.9, tint: 0xf3e2ba },
  MI_Beast: { rough: 0.8, painted: true }, MI_Gloss: { rough: 0.14, painted: true }, MI_Gold: { rough: 0.28, metal: 0.9, painted: true }, MI_Steel: { rough: 0.35, metal: 0.8, painted: true },
  MI_Ranger: { map: "Ranger", rough: 0.75, worn: true }, MI_Peasant: { map: "Peasant", rough: 0.85, worn: true }, MI_Superhero_Male: { map: "SkinM", rough: 0.55 }, MI_Superhero_Female: { map: "SkinF", rough: 0.55 },
  MI_Mouth: { rough: 0.45, painted: true }, MI_Eyes: { map: "Eye", rough: 0.15 }, MI_Hair_1: { map: "Hair1", rough: 0.6 }, MI_Hair_2: { map: "Hair2", rough: 0.6 },
};
/** Ces textures n'ont pas de carte de relief. */
const FLAT = new Set(["MetalOrnaments", "SkinM", "SkinF", "Eye", "LeafTree", "LeafPine", "Leaves", "Flowers", "Grass", "Vine", "Rocks", "Mushrooms", "BarkTwisted", "LeafTwisted", "BarkDead"]);
/** Valeur maximale codée dans les images de lumière (racine carrée sur 8 bits). */
const LIGHT_RANGE = 6;
/** Ombres un peu débouchées : sur une tablette, le bleu profond des façades nord se lisait mal. */
const LIFT = 1.65;

/** Petit ciel peint, pour les reflets du métal et du verre. */
export function mirrorSky(): Texture {
  const w = 32, h = 16, data = new Uint8Array(w * h * 4), low = new Color(0x6b5a48), mid = new Color(0xffe2b8), high = new Color(0x7fb4ee), c = new Color();
  for (let y = 0; y < h; y++) {
    const up = y / (h - 1);
    if (up < 0.5) c.lerpColors(low, mid, up * 2); else c.lerpColors(mid, high, up * 2 - 1);
    for (let x = 0; x < w; x++) data.set([c.r * 255, c.g * 255, c.b * 255, 255], (y * w + x) * 4);
  }
  const t = new DataTexture(data, w, h);
  t.mapping = EquirectangularReflectionMapping;
  t.colorSpace = SRGBColorSpace;
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

export interface MatterOptions { /** Image de lumière à poser. */ light?: "near" | "far"; /** Teinture d'une tenue : l'étoffe prend cette couleur et garde ses plis. */ dye?: number; /** Ombres douces peintes sur les sommets : bâtiments et plantes de la région. */ shade?: boolean; /** Couleur propre à une ville. */ tint?: number; /** Se fond au bord de sa portée (`userData.reach`). */ fade?: boolean }
export type Matter = (name: string, options?: MatterOptions) => Material;

function water(): Material {
  const m = new MeshStandardNodeMaterial({ roughness: 0.08, metalness: 0, transparent: true, opacity: 0.86 });
  const p = positionWorld.xz.mul(2.2), wave = mx_noise_float(vec3(p, time.mul(0.9))).add(mx_noise_float(vec3(p.mul(2.7), time.mul(1.4))).mul(0.5));
  m.colorNode = mix(color(0x1d7f95), color(0x9fe6e8), smoothstep(0.1, 0.75, wave));
  return m;
}
function grass(): Material {
  const m = new MeshStandardNodeMaterial({ roughness: 0.95 }), p = positionWorld.xz;
  const wide = mx_noise_float(p.mul(0.16)).mul(0.5).add(0.5), fine = mx_noise_float(p.mul(2.6)).mul(0.5).add(0.5);
  m.colorNode = mix(mix(color(0x4f7f2a), color(0x9cba4a), smoothstep(0.25, 0.8, wide)), color(0x3f6b24), fine.mul(0.45));
  return m;
}
/** Gelée : claire au bord, profonde au centre, avec un reflet du ciel. */
function jelly(sky: Texture): Material {
  const m = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.08, transparent: true, envMap: sky, envMapIntensity: 0.25, color: 0xc8ffd0 }), rim = float(1).sub(normalView.dot(positionViewDirection).clamp(0, 1));
  m.emissiveNode = color(0x7dffa0).mul(rim.pow(2.5)).mul(0.22);
  m.opacityNode = rim.mul(0.4).add(0.72).min(0.97);
  return m;
}
function glass(sky: Texture): Material {
  const m = new MeshStandardNodeMaterial({ color: 0x54606a, roughness: 0.12, metalness: 0.6, transparent: true, opacity: 0.62, envMap: sky });
  m.depthWrite = false;
  return m;
}

/** Yeux, runes et flammes des monstres : la couleur peinte brille, même à l'ombre. */
function glow(): Material {
  const m = new MeshBasicNodeMaterial();
  m.colorNode = vertexColor().rgb.mul(1.25);
  return m;
}

interface Palette { texture: Assets["texture"]; sky: Texture }
/** Pose les images d'une matière : couleur, relief, teinture. */
function drape(m: MeshStandardNodeMaterial, l: Look, { dye, tint, shade }: MatterOptions, texture: Assets["texture"]): void {
  if (!l.map) return;
  const image = texture(l.map);
  m.map = image;
  if (!FLAT.has(l.map)) m.normalMap = texture(`${l.map}-n`);
  if (dye !== undefined) m.colorNode = l.map.startsWith("Skin") ? skinned(image, dye) : l.map === "Eye" ? iris(image, dye) : l.map.startsWith("Hair") ? dyed(image, dye, 0.94) : dyed(image, dye);
  if (tint !== undefined) m.colorNode = dyed(image, tint, 1);
  if (l.map.startsWith("Skin")) flush(m, skinned(image, dye ?? TAN));
  if (l.glow) m.emissiveNode = sample(image, uv()).rgb.mul(uniform(m.color)).mul(uniform(l.glow));
  // L'herbe de la campagne prend la lumière du sol qui la porte : sinon elle paraît noire.
  if (shade && l.cut) { m.normalNode = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz; m.colorNode = lush(image).mul(vec4(uniform(m.color), 1)).mul(vec4(1.75, 1.75, 1.6, 1)); }
}
/** Le pied des herbes est presque noir dans l'image : on le ramène au vert du pré. */
function lush(image: Texture) {
  const raw = sample(image, uv());
  return vec4(mix(color(0x466f20), raw.rgb, smoothstep(0.015, 0.14, luminance(raw.rgb))), raw.a);
}
/** Feuilles, vêtements et toits de la région se voient des deux côtés. */
const sidesOf = ({ cut, worn, painted }: Look, shade: boolean): typeof DoubleSide | typeof FrontSide => (cut || worn || (shade && painted) ? DoubleSide : FrontSide);
function dress(l: Look, options: MatterOptions, { texture, sky }: Palette): Material {
  const { light, shade } = options, { tint = 0xffffff, rough = 0.8, metal = 0, cut = 0, sway } = l;
  const m = new MeshStandardNodeMaterial({ color: tint, roughness: rough, metalness: metal, vertexColors: Boolean(light) || (Boolean(l.painted) && options.dye === undefined) || Boolean(shade), side: sidesOf(l, Boolean(shade)), alphaTest: cut });
  drape(m, l, options, texture);
  if (metal) m.envMap = sky;
  if (light) m.lightMapNode = decode(texture(`light-${light}`));
  if (options.fade) m.maskNode = nearMask();
  if (sway) m.positionNode = positionLocal.add(breeze(sway, Boolean(shade)));
  return m;
}

/** Fabrique de matières ; chaque combinaison n'est créée qu'une fois. */
export function matterOf(texture: Assets["texture"]): Matter {
  const cache = new Map<string, Material>(), sky = mirrorSky();
  const special: Record<string, () => Material> = { MI_Water: water, MI_Grass: grass, MI_Glow: glow, MI_Jelly: () => jelly(sky), MI_WindowGlass: () => glass(sky), MI_Flame: flame, MI_Ember: ember, MI_Spark: spark };
  const paint = (name: string, options: MatterOptions): Material => special[name]?.() ?? dress(LOOKS[name] ?? {}, options, { texture, sky });
  special.MI_WindowPane = () => new MeshStandardNodeMaterial({ color: 0x4b6274, roughness: 0.15, metalness: 0.3, envMap: sky });
  return (name, options = {}) => {
    const key = `${name}|${options.light ?? ""}|${options.dye ?? ""}|${options.shade ? "s" : ""}${options.fade ? "f" : ""}|${options.tint ?? ""}`, known = cache.get(key);
    if (known) return known;
    const made = paint(name, options);
    made.name = key;
    cache.set(key, made);
    return made;
  };
}
function decode(image: Texture) {
  const raw = sample(image, uv(1)).rgb;
  // Au ras d'un feu, la lumière est adoucie : la pierre garde sa couleur au lieu de devenir blanche.
  const strong = raw.mul(raw).mul(LIGHT_RANGE * LIFT), lit = strong.mul(1.12).div(strong.mul(0.16).add(1));
  // Un peu moins de couleur dans la lumière : les bougies restent chaudes sans tout peindre en orange.
  return mix(vec3(luminance(lit)), lit, 0.78);
}
/** La teinte est un réglage, pas un texte du programme : toutes les tenues partagent le même programme graphique. */
function dyed(image: Texture, dye: number, share = 0.72) {
  const raw = sample(image, uv()).rgb;
  return mix(raw, uniform(new Color(dye)).mul(luminance(raw).mul(3.2)), uniform(share));
}
/** Teint des habitants. */
const TAN = 0xd99a6c;
/** Couleur de peau : l'image garde ses joues et ses lèvres ; ses ombres peintes sont adoucies, car elles rendaient le visage plus sombre que la nuque. */
function skinned(image: Texture, tone: number) {
  const raw = sample(image, uv()).rgb, light = luminance(raw).div(0.24), warm = raw.div(luminance(raw).max(0.02)).div(vec3(1.75, 0.87, 0.42));
  return uniform(new Color(tone)).mul(light.pow(0.45)).mul(mix(vec3(1), warm, 0.55));
}
/** La lumière traverse un peu la peau : à l'ombre, le visage reste chaud au lieu de devenir gris, et au soleil il ne blanchit pas. */
function flush(m: MeshStandardNodeMaterial, skin: ReturnType<typeof skinned>): void {
  m.colorNode = skin.mul(0.8);
  m.emissiveNode = skin.mul(vec3(0.34, 0.25, 0.19));
}
/** Couleur des yeux : seul l'iris change ; la pupille reste noire et le reflet blanc. */
function iris(image: Texture, tone: number) {
  const raw = sample(image, uv()).rgb, inside = smoothstep(0.115, 0.095, uv().sub(vec2(0.5, 0.49)).length()), tinted = uniform(new Color(tone)).mul(luminance(raw).mul(9).min(1.6));
  return mix(raw, tinted, inside.mul(smoothstep(0.55, 0.3, luminance(raw))));
}
/** Vent léger, plus fort en hauteur. */
function breeze(force: number, planted: boolean) {
  const high = planted ? positionGeometry.y.add(1) : positionLocal.y.min(4).mul(0.5);
  const gust = sin(time.mul(1.5).add(positionWorld.x.mul(0.4)).add(positionWorld.z.mul(0.3))).add(sin(time.mul(3.6).add(positionLocal.x.mul(2))).mul(0.4));
  const push = vec2(1, 0.5).mul(gust).mul(uniform(force)).mul(high);
  return vec3(push.x, 0, push.y);
}
