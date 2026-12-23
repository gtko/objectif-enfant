/** Assemble la vallée et la fait vivre. Aucun rendu ici : `stage.ts` s'en charge, les tests s'en passent. */
import { DirectionalLight, Fog, HemisphereLight, PerspectiveCamera, PointLight, Scene, Vector3 } from "three";
import { Adventure } from "./adventure";
import { castle } from "./castle";
import { buildGround } from "./course";
import { dragon } from "./dragon";
import type { Vec } from "./kit";
import { rim, wind } from "./look";
import { forest, meadow, river, thin } from "./nature";
import { paletteAt } from "./palette";
import { camp, market, stones } from "./places";
import { clouds, fireworks, islands, skyDome, sparks } from "./sky";
import type { Place, SceneState } from "./store";
import { CASTLE_AT, ground, heightAt, MARKET_AT, STONES_AT } from "./terrain";

/** Où se tient la caméra et ce qu'elle regarde, pour chaque écran. */
export const VIEWS: Readonly<Record<Place, { from: Vec; to: Vec }>> = {
  welcome: { from: [-2, 5.5, 25], to: [-5, 17, -27] },
  world: { from: [5.7, 5, 7], to: [5.4, 3.4, 1.2] },
  kid: { from: [-9, 9.5, 26], to: [2.6, 20, -27] },
  shop: { from: [-8.5, 5.4, 16], to: [-13.4, 5.2, 1] },
  history: { from: [12.6, 6.2, 7.5], to: [17, 5, -4] },
  hero: { from: [-9, 9.5, 26], to: [2.6, 16, -27] },
  parent: { from: [-19, 21, 30], to: [2, 14, -26] },
};

export interface View { width: number; height: number; scroll: number }
export interface World { scene: Scene; camera: PerspectiveCamera; update: (dt: number, state: SceneState, view: View) => void; lighten: (share: number) => void }

/** Cadre le sujet dans le haut de l'écran (les cartes occupent le bas) ; en portrait, le champ s'ouvre. */
export function frame(camera: PerspectiveCamera, { width, height }: View, lift = 0.23): void {
  const aspect = width / Math.max(1, height);
  camera.aspect = aspect;
  camera.fov = aspect < 0.8 ? 58 : aspect < 1.2 ? 48 : lift ? 40 : 46;
  camera.setViewOffset(width, height, 0, height * lift, width, height);
}

function lighting(scene: Scene, hour: number): void {
  const p = paletteAt(hour);
  scene.fog = new Fog(p.horizon, 55, 190);
  const sun = new DirectionalLight(p.sun, p.sunPower);
  sun.position.set(p.sunAt[0] + CASTLE_AT.x, p.sunAt[1] + 8, p.sunAt[2] - 14);
  sun.target.position.set(0, 2, -14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.14;
  sun.shadow.bias = -0.0006;
  sun.shadow.radius = 2.5;
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 110 });
  scene.add(sun, sun.target, new HemisphereLight(p.ambient, p.ground, p.ambientPower));
}

export function buildWorld(hour: number, start: SceneState): World {
  const p = paletteAt(hour);
  const scene = new Scene();
  lighting(scene, hour);
  const lantern = new PointLight(0xffa640, 40 * p.lights, 14, 1.8);
  lantern.position.set(MARKET_AT.x + 1, heightAt(MARKET_AT.x, MARKET_AT.z) + 2, MARKET_AT.z + 2.4);
  const rune = new PointLight(0x59d8ff, 34 * p.lights, 13, 1.8);
  rune.position.set(STONES_AT.x, heightAt(STONES_AT.x, STONES_AT.z) + 2, STONES_AT.z);
  rim.value.setHex(p.rim);
  const fort = castle(), props = [market(), stones(), camp()], show = fireworks();
  const living = [skyDome(p), clouds(p.cloud), islands(), dragon(), sparks(p.lights), show];
  const woods = forest(), field = meadow();
  scene.add(ground(), woods.group, field, river(p), fort.group, lantern, rune, ...props.map((x) => x.group), ...living.map((x) => x.object));

  const camera = new PerspectiveCamera(40, 1, 0.5, 260);
  const from = new Vector3(...VIEWS[start.place].from), to = new Vector3(...VIEWS[start.place].to);
  const goal = new Vector3();
  let game: Adventure | null = null;
  let time = 0, power = 0, cheers = start.cheers;

  const enter = (): Adventure => {
    const play = new Adventure(buildGround(woods.plants));
    scene.add(play.root);
    return play;
  };
  const update = (dt: number, state: SceneState, view: View): void => {
    time += dt;
    const ease = 1 - Math.exp(-dt * 1.9);
    power += (state.power - power) * ease;
    if (state.cheers > cheers) show.launch();
    cheers = state.cheers;
    if (state.place === "world") {
      game ??= enter();
      game.root.visible = true;
      frame(camera, view, 0);
      game.update(Math.min(dt, 0.05), camera);
      from.copy(camera.position);
      to.set(game.at.x, game.at.y + 1.75, game.at.z);
    } else {
      if (game) game.root.visible = false;
      from.lerp(goal.set(...VIEWS[state.place].from), ease);
      to.lerp(goal.set(...VIEWS[state.place].to), ease);
      frame(camera, view);
      const drift = Math.min(1, view.scroll / 1600);
      camera.position.set(from.x + Math.sin(time * 0.13) * 0.9, from.y + Math.sin(time * 0.21) * 0.25 + drift * 2.4, from.z - drift * 2);
      camera.lookAt(to);
    }
    wind.value = time;
    fort.update(time, power, p.lights);
    for (const prop of props) prop.update(time, p.lights);
    for (const being of living) being.update(time, dt);
  };
  return { scene, camera, update, lighten: (share) => thin(field, share) };
}
