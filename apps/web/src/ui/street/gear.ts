/** Ce que porte le héros : tenue, chapeau, arme, bouclier, colis dans le dos, petit compagnon. */
import { Group, type Object3D, type Scene } from "three/webgpu";
import type { Spot } from "./ground";
import type { Kid } from "./kid/body";
import { FIRST_LOOK, type Look } from "./kid/look";
import type { Matter } from "./matter";
import { castProp } from "./props";
import { propOf, type Save } from "./quest";
import { goodOf } from "./shop";
import { castTool } from "./tools/shapes";
import { TOOL_IDS, type ToolId } from "./tools/tools";

/** Un chapeau ne se pose pas pareil sur une capuche. */
const HOODED = "|capuche";
/** Centre du haut du crâne, dans le repère de l'os de la tête. */
const CROWN = { hero: { y: 0.16, z: 0.035, size: 1.12 }, folk: { y: 0.175, z: 0.03, size: 1 } } as const;

export function wearHat(head: Object3D | undefined, beasts: Group, matter: Matter, hat: { name: string; hooded: boolean }): Group {
  const place = hat.hooded ? CROWN.hero : CROWN.folk, worn = castProp(beasts, hat.name, matter);
  worn.position.set(0, place.y, place.z);
  worn.rotation.x = -0.08;
  worn.scale.setScalar(place.size);
  head?.add(worn);
  return worn;
}

export interface Gear { sync(save: Save, armed: boolean, tool: ToolId | null): void; /** Le petit compagnon suit en sautillant. */ step(at: Spot & { y: number }, dt: number): void; /** Le héros change de corps : rien ne doit rester derrière lui. */ leave(): void }
interface Stock { props: Group; beasts: Group; matter: Matter }

/** Accroche un objet à un os, à la place du précédent. */
function socket(bone: Object3D | undefined, make: (name: string) => Group): (name: string | null) => void {
  let held: Group | null = null, now: string | null = null;
  return (name) => {
    if (name === now) return;
    now = name;
    held?.removeFromParent();
    held = name ? make(name) : null;
    if (held) bone?.add(held);
  };
}
const set = (o: Group, [x, y, z]: readonly [number, number, number], [rx, ry, rz]: readonly [number, number, number], size: number): Group => {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.scale.setScalar(size);
  return o;
};

export function castGear(scene: Scene, hero: Kid, { props, beasts, matter }: Stock): Gear {
  const bone = (name: string): Object3D | undefined => hero.root.getObjectByName(name), pet = castProp(beasts, "slime", matter).add(castProp(beasts, "slime-face", matter)), back = new Group();
  hero.root.add(back);
  back.position.set(0, 0.86, -0.27);
  pet.scale.setScalar(0.42);
  pet.visible = false;
  scene.add(pet);
  const hat = socket(bone("Head"), (name) => wearHat(undefined, beasts, matter, { name: name.replace(HOODED, ""), hooded: name.endsWith(HOODED) }));
  const weapon = socket(bone("hand_r"), (name) => {
    const tool = TOOL_IDS.find((id) => id === name);
    if (tool) return set(castTool(tool, props, matter), [0, 0.08, 0.03], [Math.PI / 2, 0, -Math.PI / 2], tool === "hache" ? 1.05 : 1.2);
    const { look = "sword", dye } = goodOf(name) ?? {};
    return set(castProp(props, look, matter, dye), [0, 0.08, 0.03], [Math.PI / 2, 0, look === "axe" ? -Math.PI / 2 : 0], look === "sword" && goodOf(name) ? 1.35 : 1.05);
  });
  const shield = socket(bone("lowerarm_l"), (name) => set(castProp(props, "shield", matter, goodOf(name)?.dye), [0.03, 0.16, 0], [0, Math.PI / 2, 0], 1));
  const pack = socket(back, (name) => set(castProp(props, name, matter), [0, 0, 0], [0.12, Math.PI, 0], 0.85));
  let clock = 0, worn: { look: Look; cloth: number | undefined } | null = null;
  const dress = (look: Look, cloth: number | undefined): void => {
    if (worn?.look !== look || worn.cloth !== cloth) hero.wear(look, cloth);
    worn = { look, cloth };
  };
  return {
    leave: () => { pet.removeFromParent(); },
    sync: (save, armed, tool) => {
      const look = save.look ?? FIRST_LOOK;
      dress(look, goodOf(save.worn.cloth)?.dye);
      hat(save.worn.hat ? `${save.worn.hat}${look.hair === "capuche" ? HOODED : ""}` : null);
      weapon(tool ?? (armed ? (save.worn.weapon ?? "sword") : null));
      shield(armed && !tool ? (save.worn.shield ?? null) : null);
      pack(save.step === "carry" && !armed ? propOf(save) : null);
      pet.visible = save.worn.pet === "slime";
    },
    step: (at, dt) => {
      clock += dt;
      const dx = at.x - pet.position.x, dz = at.z - pet.position.z, far = Math.hypot(dx, dz), hop = Math.abs(Math.sin(clock * 5.5));
      if (far > 12) pet.position.set(at.x + 0.8, at.y, at.z + 0.8);
      const go = far > 1.2 ? Math.min(1, dt * 2.6) : 0;
      pet.position.set(pet.position.x + dx * go, at.y + (go ? hop * 0.22 : 0), pet.position.z + dz * go);
      pet.rotation.y = Math.atan2(dx, dz);
      const squash = go ? 0.85 + hop * 0.3 : 1 + Math.sin(clock * 3) * 0.04;
      pet.scale.set(0.42 / Math.sqrt(squash), 0.42 * squash, 0.42 / Math.sqrt(squash));
    },
  };
}
