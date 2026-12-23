/** Le héros sur son socle, en 3D, dans une petite vue à part : pour le créer, et au camp. Arrive avant la ville. */
import { ACESFilmicToneMapping, CylinderGeometry, DirectionalLight, Group, HemisphereLight, Mesh, PCFShadowMap, PerspectiveCamera, Scene, WebGPURenderer } from "three/webgpu";
import { loadBodies, openPaint, type Paint } from "../assets";
import { type Backend, compileAside } from "../engine";
import { type Matter, matterOf } from "../matter";
import { castKid, type Kid } from "./body";
import { BODIES, type Look } from "./look";

/** Cadrages : le corps entier, le visage de près, ou tout le camp vu d'un peu plus haut. */
const FRAMES = { body: { y: 0.68, far: 3.9, up: 0.1 }, face: { y: 1.17, far: 1.6, up: 0.1 }, camp: { y: 0.62, far: 6.1, up: 1.75 } } as const;
export type Frame = keyof typeof FRAMES;
/** Ce qui entoure le héros. `step` avance avec les images. */
export interface Setting { root: Group; step(dt: number): void; /** Sa place dans un vrai décor ; on tourne alors autour de lui. Sans elle, c'est lui qui tourne sur son socle. */ stance?: { x: number; z: number; heading: number } }
export type Scenery = (matter: Matter, paint: Paint) => Promise<Setting>;
export interface Stand {
  wear(look: Look, cloth?: number): void;
  frame(next: Frame): void;
  /** Fait tourner le héros. */
  turn(by: number): void;
  play(name: string): void;
  once(name: string, speed?: number): void;
  readonly kid: Kid;
  stop(): void;
}

/** Un simple socle de pierre. */
export const pedestal: Scenery = async (matter) => {
  const root = new Group(), stone = new Mesh(new CylinderGeometry(0.52, 0.58, 0.14, 48), matter("MI_Plaster"));
  stone.position.y = -0.07;
  stone.receiveShadow = true;
  root.add(stone);
  return { root, step: () => undefined };
};
function lights(scene: Scene, reach: number): void {
  const sun = new DirectionalLight(0xffe2b8, 3.6), back = new DirectionalLight(0x8fc4ff, 1.6);
  sun.position.set(1.6, 3, 2.6).multiplyScalar(reach / 2.4);
  back.position.set(-2, 2, -2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 9 + reach });
  sun.shadow.normalBias = 0.02;
  scene.add(sun, back, new HemisphereLight(0xdfe9ff, 0xb08a60, 1.9));
}
async function openRenderer(canvas: HTMLCanvasElement): Promise<{ renderer: WebGPURenderer; programs: { left: number } }> {
  const renderer = new WebGPURenderer({ canvas, antialias: true, alpha: true, forceWebGL: true });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  await renderer.init();
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  return { renderer, programs: compileAside(renderer.backend as Backend) };
}

/** `shown` est appelé quand le héros se voit vraiment. */
export async function openStand(canvas: HTMLCanvasElement, look: Look, { scenery = pedestal, shown }: { scenery?: Scenery; shown(): void }): Promise<Stand> {
  const paint = openPaint(), matter = matterOf(paint.texture), scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.1, 40);
  const bodies = await loadBodies(BODIES), kids = { girl: castKid({ ...bodies, matter }, { ...look, body: "girl" }), boy: castKid({ ...bodies, matter }, { ...look, body: "boy" }) }, [setting, { renderer, programs }] = await Promise.all([scenery(matter, paint), openRenderer(canvas)]);
  await paint.settled();
  const { stance } = setting;
  lights(scene, stance ? 4 : 2.4);
  scene.add(setting.root, kids.girl.root, kids.boy.root);
  let kid = kids[look.body], move = "Idle_Loop", last = 0, frame = 0, heading = 0.18, want: Frame = stance ? "camp" : "body", size = "", calm = 0;
  const view: { y: number; far: number; up: number } = { ...FRAMES[want] };
  const wear = (next: Look, cloth?: number): void => {
    kid = kids[next.body];
    kids.girl.root.visible = kid === kids.girl;
    kids.boy.root.visible = kid === kids.boy;
    kid.wear(next, cloth);
  };
  const fit = (): void => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h || size === `${w}x${h}`) return;
    size = `${w}x${h}`;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Sur un écran étroit, on recule pour garder tout le héros.
    camera.fov = w < h * 0.7 ? 38 : 30;
    camera.updateProjectionMatrix();
  };
  const tick = (now: number): void => {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000), t = 1 - Math.exp(-6 * dt);
    last = now;
    fit();
    view.y += (FRAMES[want].y - view.y) * t;
    view.far += (FRAMES[want].far - view.far) * t;
    view.up += (FRAMES[want].up - view.up) * t;
    const around = stance ? heading : 0, away = Math.sqrt(view.far ** 2 - view.up ** 2);
    camera.position.set(-Math.sin(around) * away, view.y + view.up, Math.cos(around) * away);
    camera.lookAt(0, view.y, 0);
    kid.play(move);
    kid.place(stance?.x ?? 0, 0, stance?.z ?? 0, stance?.heading ?? heading);
    kid.update(dt);
    setting.step(dt);
    renderer.render(scene, camera);
    if (calm < 3 && (calm = programs.left ? 0 : calm + 1) === 3) shown();
  };
  wear(look);
  frame = requestAnimationFrame(tick);
  return {
    wear,
    frame: (next) => { want = next; },
    turn: (by) => { heading += by; },
    play: (name) => { move = name; },
    once: (name, speed) => kid.once(name, speed),
    get kid() { return kid; },
    stop: () => { cancelAnimationFrame(frame); renderer.dispose(); },
  };
}
